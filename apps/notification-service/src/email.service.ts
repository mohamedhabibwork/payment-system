import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import * as Handlebars from 'handlebars';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class EmailService {
  private transporter: nodemailer.Transporter;
  private templates: Map<string, string>;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'localhost',
      port: parseInt(process.env.SMTP_PORT || '1025'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      } : undefined,
    });

    this.templates = new Map();
    this.loadTemplates();
  }

  private loadTemplates() {
    const templatesDir = path.join(__dirname, 'templates');
    
    const templateFiles = [
      'payment-confirmation.hbs',
      'invoice-delivery.hbs',
      'subscription-renewal.hbs',
      'trial-expiration.hbs',
      'wallet-transaction.hbs',
    ];

    for (const file of templateFiles) {
      try {
        const templatePath = path.join(templatesDir, file);
        const content = fs.readFileSync(templatePath, 'utf-8');
        const templateName = file.replace('.hbs', '');
        this.templates.set(templateName, content);
      } catch (error) {
        console.warn(`Template ${file} not found, skipping...`);
      }
    }
  }

  async sendEmail(
    to: string,
    subject: string,
    templateName: string,
    data: any,
  ): Promise<boolean> {
    try {
      const template = this.templates.get(templateName);
      
      if (!template) {
        throw new Error(`Template ${templateName} not found`);
      }

      const compiledTemplate = Handlebars.compile(template);
      const html = compiledTemplate(data);

      await this.transporter.sendMail({
        from: process.env.SMTP_FROM || 'noreply@payment-saas.com',
        to,
        subject,
        html,
      });

      return true;
    } catch (error: any) {
      console.error(`Email sending failed: ${error.message}`);
      return false;
    }
  }

  async sendPaymentConfirmation(to: string, data: any): Promise<boolean> {
    return this.sendEmail(
      to,
      'Payment Confirmation',
      'payment-confirmation',
      data,
    );
  }

  async sendInvoiceDelivery(to: string, data: any): Promise<boolean> {
    return this.sendEmail(
      to,
      `Invoice ${data.invoice_number}`,
      'invoice-delivery',
      data,
    );
  }

  async sendSubscriptionRenewal(to: string, data: any): Promise<boolean> {
    return this.sendEmail(
      to,
      'Subscription Renewal',
      'subscription-renewal',
      data,
    );
  }

  async sendTrialExpiration(to: string, data: any): Promise<boolean> {
    return this.sendEmail(
      to,
      'Trial Expiration Notice',
      'trial-expiration',
      data,
    );
  }

  async sendWalletTransaction(to: string, data: any): Promise<boolean> {
    return this.sendEmail(
      to,
      'Wallet Transaction Receipt',
      'wallet-transaction',
      data,
    );
  }
}
