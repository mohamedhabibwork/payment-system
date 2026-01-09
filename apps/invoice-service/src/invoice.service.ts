import { Injectable } from '@nestjs/common';
import { eq, and, isNull } from 'drizzle-orm';
import { DatabaseService } from '@app/database';
import { invoices, invoiceLineItems, invoiceTemplates } from '@app/database';
import { generateInvoiceNumber } from '@app/common';
import { PdfService } from './pdf.service';
import { S3Service } from './s3.service';

@Injectable()
export class InvoiceService {
  constructor(
    private readonly db: DatabaseService,
    private readonly pdfService: PdfService,
    private readonly s3Service: S3Service,
  ) {}

  async generateInvoice(data: any) {
    try {
      // Generate invoice number - need to get sequence from database
      // For now, using timestamp as sequence
      const sequence = Date.now() % 100000000; // Use last 8 digits of timestamp
      const invoiceNumber = generateInvoiceNumber(data.tenant_id, data.environment_id || 1, sequence);

      // Calculate totals
      const lineItems = JSON.parse(data.line_items);
      let subtotal = 0;
      let taxAmount = 0;

      for (const item of lineItems) {
        const itemTotal = parseFloat(item.quantity) * parseFloat(item.unit_price);
        subtotal += itemTotal;
        taxAmount += parseFloat(item.tax_amount || '0');
      }

      const discountAmount = data.discount_amount ? parseFloat(data.discount_amount) : 0;
      const totalAmount = subtotal - discountAmount + taxAmount;

      // Create invoice record
      const [invoice] = await this.db.db.insert(invoices).values({
        tenantId: data.tenant_id,
        customerId: data.customer_id,
        subscriptionId: data.subscription_id,
        invoiceTemplateId: data.template_id,
        invoiceNumber,
        statusId: 1, // draft
        currencyId: data.currency_id,
        subtotal: subtotal.toFixed(2),
        taxAmount: taxAmount.toFixed(2),
        total: totalAmount.toFixed(2),
        dueDate: data.due_date ? (typeof data.due_date === 'string' ? data.due_date : data.due_date.toISOString().split('T')[0]) : new Date().toISOString().split('T')[0],
        metadata: {
          ...(data.metadata ? JSON.parse(data.metadata) : {}),
          discountAmount: discountAmount.toFixed(2),
          notes: data.notes,
          paymentTerms: data.payment_terms,
        },
        createdBy: data.created_by,
      }).returning();

      // Create line items
      for (const item of lineItems) {
        const itemAmount = (parseFloat(item.quantity) * parseFloat(item.unit_price)).toFixed(2);
        await this.db.db.insert(invoiceLineItems).values({
          invoiceId: invoice.id,
          description: item.description,
          quantity: parseInt(item.quantity),
          unitPrice: item.unit_price,
          amount: itemAmount,
          metadata: {
            ...(item.metadata ? JSON.parse(item.metadata) : {}),
            taxAmount: item.tax_amount || '0',
          },
        });
      }

      // Generate PDF
      const invoiceData = await this.prepareInvoiceData(invoice.id);
      const pdfBuffer = await this.pdfService.generatePdf(invoiceData);

      // Upload to S3
      const pdfUrl = await this.s3Service.uploadPdf(pdfBuffer, invoiceNumber);

      // Update invoice with PDF URL
      await this.db.db
        .update(invoices)
        .set({
          pdfUrl,
          updatedAt: new Date(),
        })
        .where(eq(invoices.id, invoice.id));

      return {
        ...this.formatInvoice(invoice),
        pdf_url: pdfUrl,
        generated_at: new Date().toISOString(),
      };
    } catch (error: any) {
      throw new Error(`Invoice generation failed: ${error.message}`);
    }
  }

  async getInvoice(data: any) {
    let condition;
    
    if (data.id) {
      condition = eq(invoices.id, data.id);
    } else if (data.uuid) {
      condition = eq(invoices.uuid, data.uuid);
    } else if (data.invoice_number) {
      condition = eq(invoices.invoiceNumber, data.invoice_number);
    }

    const [invoice] = await this.db.db
      .select()
      .from(invoices)
      .where(
        and(
          condition,
          eq(invoices.tenantId, data.tenant_id),
          isNull(invoices.deletedAt)
        )
      )
      .limit(1);

    if (!invoice) {
      throw new Error('Invoice not found');
    }

    // Get line items
    const lineItems = await this.db.db
      .select()
      .from(invoiceLineItems)
      .where(
        and(
          eq(invoiceLineItems.invoiceId, invoice.id),
          isNull(invoiceLineItems.deletedAt)
        )
      );

    return {
      ...this.formatInvoice(invoice),
      line_items: lineItems.map(item => ({
        id: item.id,
        description: item.description,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        amount: item.amount,
        tax_amount: (item.metadata as any)?.taxAmount || '0',
      })),
    };
  }

  async listInvoices(data: any) {
    const page = data.page || 1;
    const limit = data.limit || 10;
    const offset = (page - 1) * limit;

    const conditions = [
      eq(invoices.tenantId, data.tenant_id),
      isNull(invoices.deletedAt),
    ];

    if (data.customer_id) {
      conditions.push(eq(invoices.customerId, data.customer_id));
    }

    if (data.status_id) {
      conditions.push(eq(invoices.statusId, data.status_id));
    }

    const invoiceList = await this.db.db
      .select()
      .from(invoices)
      .where(and(...conditions))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await this.db.db
      .select({ count: invoices.id })
      .from(invoices)
      .where(and(...conditions));

    return {
      invoices: invoiceList.map(inv => this.formatInvoice(inv)),
      total: count || 0,
      page,
      limit,
    };
  }

  async updateInvoiceStatus(data: any) {
    const [invoice] = await this.db.db
      .update(invoices)
      .set({
        statusId: data.status_id,
        paidAt: data.status_id === 2 ? new Date().toISOString().split('T')[0] : null, // Paid status - date field
        updatedBy: data.updated_by,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(invoices.id, data.id),
          eq(invoices.tenantId, data.tenant_id),
          isNull(invoices.deletedAt)
        )
      )
      .returning();

    if (!invoice) {
      throw new Error('Invoice not found');
    }

    return this.formatInvoice(invoice);
  }

  async getInvoicePdfUrl(data: any) {
    const [invoice] = await this.db.db
      .select()
      .from(invoices)
      .where(
        and(
          eq(invoices.id, data.id),
          eq(invoices.tenantId, data.tenant_id),
          isNull(invoices.deletedAt)
        )
      )
      .limit(1);

    if (!invoice) {
      throw new Error('Invoice not found');
    }

    // Generate fresh signed URL
    const pdfUrl = await this.s3Service.getInvoicePdf(invoice.invoiceNumber);

    return {
      invoice_number: invoice.invoiceNumber,
      pdf_url: pdfUrl,
    };
  }

  async createInvoiceTemplate(data: any) {
    const [template] = await this.db.db.insert(invoiceTemplates).values({
      tenantId: data.tenant_id,
      name: data.name,
      htmlTemplate: data.html_template,
      cssStyles: data.css_styles,
      isDefault: data.is_default || false,
      active: true,
      metadata: {
        ...(data.metadata ? JSON.parse(data.metadata) : {}),
        description: data.description,
      },
      createdBy: data.created_by,
    }).returning();

    return this.formatTemplate(template);
  }

  async getInvoiceTemplate(data: any) {
    const [template] = await this.db.db
      .select()
      .from(invoiceTemplates)
      .where(
        and(
          eq(invoiceTemplates.id, data.id),
          eq(invoiceTemplates.tenantId, data.tenant_id),
          isNull(invoiceTemplates.deletedAt)
        )
      )
      .limit(1);

    if (!template) {
      throw new Error('Template not found');
    }

    return this.formatTemplate(template);
  }

  private async prepareInvoiceData(invoiceId: number): Promise<any> {
    // Fetch invoice with all related data
    const [invoice] = await this.db.db
      .select()
      .from(invoices)
      .where(eq(invoices.id, invoiceId))
      .limit(1);

    const lineItems = await this.db.db
      .select()
      .from(invoiceLineItems)
      .where(eq(invoiceLineItems.invoiceId, invoiceId));

    // In production, fetch customer, tenant, currency details from DB
    return {
      invoice_number: invoice.invoiceNumber,
      invoice_date: invoice.createdAt?.toISOString().split('T')[0] || '',
      due_date: invoice.dueDate || '',
      status: 'Pending',
      status_class: 'pending',
      company_name: 'Your Company',
      company_address: '123 Business St',
      company_city: 'Business City',
      company_country: 'Country',
      company_tax_id: 'TAX-123',
      company_email: 'billing@company.com',
      company_phone: '+1234567890',
      customer_name: 'Customer Name',
      customer_email: 'customer@example.com',
      customer_phone: '+0987654321',
      customer_address: '456 Client Ave',
      customer_city: 'Client City',
      customer_country: 'Country',
      currency_code: 'USD',
      currency_symbol: '$',
      payment_method: 'Credit Card',
      line_items: lineItems.map(item => ({
        description: item.description,
        details: '',
        quantity: item.quantity,
        unit_price: item.unitPrice,
        tax_amount: (item.metadata as any)?.taxAmount || '0',
        total: item.amount,
      })),
      subtotal: invoice.subtotal,
      discount_amount: (invoice.metadata as any)?.discountAmount || '0',
      discount_percentage: '0',
      tax_amount: invoice.taxAmount,
      tax_percentage: '0',
      total_amount: invoice.total,
      notes: (invoice.metadata as any)?.notes || '',
      payment_terms: (invoice.metadata as any)?.paymentTerms || 'Payment due within 30 days',
      generated_at: new Date().toISOString(),
    };
  }

  private formatInvoice(invoice: any) {
    return {
      id: invoice.id,
      uuid: invoice.uuid,
      tenant_id: invoice.tenantId,
      environment_id: invoice.environmentId,
      customer_id: invoice.customerId,
      subscription_id: invoice.subscriptionId || 0,
      invoice_number: invoice.invoiceNumber,
      status_id: invoice.statusId,
      currency_id: invoice.currencyId,
      subtotal: invoice.subtotal,
      tax_amount: invoice.taxAmount,
      discount_amount: invoice.discountAmount,
      total_amount: invoice.totalAmount,
      due_date: invoice.dueDate || '',
      paid_at: invoice.paidAt?.toISOString() || '',
      pdf_url: invoice.pdfUrl || '',
      notes: invoice.notes || '',
      payment_terms: invoice.paymentTerms || '',
      generated_at: invoice.generatedAt?.toISOString() || '',
      created_at: invoice.createdAt?.toISOString() || '',
    };
  }

  private formatTemplate(template: any) {
    return {
      id: template.id,
      uuid: template.uuid,
      tenant_id: template.tenantId,
      name: template.name,
      description: template.description || '',
      html_template: template.htmlTemplate,
      css_styles: template.cssStyles || '',
      is_default: template.isDefault,
      active: template.active,
      created_at: template.createdAt?.toISOString() || '',
    };
  }
}
