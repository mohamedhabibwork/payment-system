import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { InvoiceService } from './invoice.service';

@Controller()
export class InvoiceController {
  constructor(private readonly invoiceService: InvoiceService) {}

  @GrpcMethod('InvoiceService', 'GenerateInvoice')
  async generateInvoice(data: any) {
    return this.invoiceService.generateInvoice(data);
  }

  @GrpcMethod('InvoiceService', 'GetInvoice')
  async getInvoice(data: any) {
    return this.invoiceService.getInvoice(data);
  }

  @GrpcMethod('InvoiceService', 'ListInvoices')
  async listInvoices(data: any) {
    return this.invoiceService.listInvoices(data);
  }

  @GrpcMethod('InvoiceService', 'UpdateInvoiceStatus')
  async updateInvoiceStatus(data: any) {
    return this.invoiceService.updateInvoiceStatus(data);
  }

  @GrpcMethod('InvoiceService', 'GetInvoicePdfUrl')
  async getInvoicePdfUrl(data: any) {
    return this.invoiceService.getInvoicePdfUrl(data);
  }

  @GrpcMethod('InvoiceService', 'CreateInvoiceTemplate')
  async createInvoiceTemplate(data: any) {
    return this.invoiceService.createInvoiceTemplate(data);
  }

  @GrpcMethod('InvoiceService', 'GetInvoiceTemplate')
  async getInvoiceTemplate(data: any) {
    return this.invoiceService.getInvoiceTemplate(data);
  }
}
