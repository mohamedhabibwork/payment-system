import { Injectable } from '@nestjs/common';
import { eq, and, isNull, or, like } from 'drizzle-orm';
import { DatabaseService } from '@app/database';
import { customers } from '@app/database';

@Injectable()
export class CustomerService {
  constructor(private readonly db: DatabaseService) {}

  async createCustomer(data: any) {
    const [customer] = await this.db.db.insert(customers).values({
      tenantId: data.tenant_id,
      externalId: data.external_id,
      email: data.email,
      firstName: data.first_name,
      lastName: data.last_name,
      companyName: data.company_name,
      phone: data.phone,
      addressLine1: data.address_line1,
      addressLine2: data.address_line2,
      city: data.city,
      state: data.state,
      postalCode: data.postal_code,
      countryId: data.country_id,
      taxId: data.tax_id,
      taxExempt: data.tax_exempt || false,
      metadata: data.metadata ? JSON.parse(data.metadata) : null,
      createdBy: data.created_by,
    }).returning();

    return this.formatCustomer(customer);
  }

  async getCustomer(data: any) {
    let condition;
    
    if (data.id) {
      condition = eq(customers.id, data.id);
    } else if (data.uuid) {
      condition = eq(customers.uuid, data.uuid);
    } else if (data.external_id) {
      condition = eq(customers.externalId, data.external_id);
    } else if (data.email) {
      condition = eq(customers.email, data.email);
    }

    const [customer] = await this.db.db
      .select()
      .from(customers)
      .where(and(condition, eq(customers.tenantId, data.tenant_id), isNull(customers.deletedAt)))
      .limit(1);

    if (!customer) {
      throw new Error('Customer not found');
    }

    return this.formatCustomer(customer);
  }

  async updateCustomer(data: any) {
    const updateData: any = {
      updatedBy: data.updated_by,
      updatedAt: new Date(),
    };

    if (data.email) updateData.email = data.email;
    if (data.first_name) updateData.firstName = data.first_name;
    if (data.last_name) updateData.lastName = data.last_name;
    if (data.company_name !== undefined) updateData.companyName = data.company_name;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.address_line1 !== undefined) updateData.addressLine1 = data.address_line1;
    if (data.address_line2 !== undefined) updateData.addressLine2 = data.address_line2;
    if (data.city !== undefined) updateData.city = data.city;
    if (data.state !== undefined) updateData.state = data.state;
    if (data.postal_code !== undefined) updateData.postalCode = data.postal_code;
    if (data.country_id) updateData.countryId = data.country_id;
    if (data.tax_id !== undefined) updateData.taxId = data.tax_id;
    if (data.tax_exempt !== undefined) updateData.taxExempt = data.tax_exempt;
    if (data.metadata) updateData.metadata = JSON.parse(data.metadata);

    const [customer] = await this.db.db
      .update(customers)
      .set(updateData)
      .where(
        and(
          eq(customers.id, data.id),
          eq(customers.tenantId, data.tenant_id),
          isNull(customers.deletedAt)
        )
      )
      .returning();

    if (!customer) {
      throw new Error('Customer not found');
    }

    return this.formatCustomer(customer);
  }

  async listCustomers(data: any) {
    const page = data.page || 1;
    const limit = data.limit || 10;
    const offset = (page - 1) * limit;

    const conditions = [
      eq(customers.tenantId, data.tenant_id),
      isNull(customers.deletedAt),
    ];

    if (data.search) {
      conditions.push(
        or(
          like(customers.email, `%${data.search}%`),
          like(customers.firstName, `%${data.search}%`),
          like(customers.lastName, `%${data.search}%`),
          like(customers.companyName, `%${data.search}%`)
        )
      );
    }

    const customerList = await this.db.db
      .select()
      .from(customers)
      .where(and(...conditions))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await this.db.db
      .select({ count: customers.id })
      .from(customers)
      .where(and(...conditions));

    return {
      customers: customerList.map(c => this.formatCustomer(c)),
      total: count || 0,
      page,
      limit,
    };
  }

  async deleteCustomer(data: any) {
    const [customer] = await this.db.db
      .update(customers)
      .set({
        deletedAt: new Date(),
        deletedBy: data.deleted_by,
      })
      .where(
        and(
          eq(customers.id, data.id),
          eq(customers.tenantId, data.tenant_id)
        )
      )
      .returning();

    return {
      success: !!customer,
      message: customer ? 'Customer deleted successfully' : 'Customer not found',
    };
  }

  private formatCustomer(customer: any) {
    return {
      id: customer.id,
      uuid: customer.uuid,
      tenant_id: customer.tenantId,
      external_id: customer.externalId || '',
      email: customer.email,
      first_name: customer.firstName || '',
      last_name: customer.lastName || '',
      company_name: customer.companyName || '',
      phone: customer.phone || '',
      address_line1: customer.addressLine1 || '',
      address_line2: customer.addressLine2 || '',
      city: customer.city || '',
      state: customer.state || '',
      postal_code: customer.postalCode || '',
      country_id: customer.countryId || 0,
      tax_id: customer.taxId || '',
      tax_exempt: customer.taxExempt || false,
      metadata: JSON.stringify(customer.metadata || {}),
      created_at: customer.createdAt?.toISOString() || '',
      updated_at: customer.updatedAt?.toISOString() || '',
    };
  }
}
