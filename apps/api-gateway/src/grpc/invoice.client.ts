import { Injectable, OnModuleInit } from '@nestjs/common';
import { ClientGrpc, Client, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { firstValueFrom } from 'rxjs';

interface InvoiceService {
  generateInvoice(data: any): Promise<any>;
  getInvoice(data: any): Promise<any>;
  listInvoices(data: any): Promise<any>;
  updateInvoiceStatus(data: any): Promise<any>;
  getInvoicePdfUrl(data: any): Promise<any>;
}

@Injectable()
export class InvoiceGrpcClient implements OnModuleInit {
  @Client({
    transport: Transport.GRPC,
    options: {
      package: 'invoice',
      protoPath: join(__dirname, '../../../libs/proto/src/invoice.proto'),
      url: process.env.INVOICE_SERVICE_GRPC_URL || 'localhost:5005',
    },
  })
  private client: ClientGrpc;

  private invoiceService: InvoiceService;

  onModuleInit() {
    this.invoiceService = this.client.getService<InvoiceService>('InvoiceService');
  }

  async generateInvoice(data: any): Promise<any> {
    return firstValueFrom(this.invoiceService.generateInvoice(data) as any);
  }

  async getInvoice(data: any): Promise<any> {
    return firstValueFrom(this.invoiceService.getInvoice(data) as any);
  }

  async listInvoices(data: any): Promise<any> {
    return firstValueFrom(this.invoiceService.listInvoices(data) as any);
  }

  async updateInvoiceStatus(data: any): Promise<any> {
    return firstValueFrom(this.invoiceService.updateInvoiceStatus(data) as any);
  }

  async getInvoicePdfUrl(data: any): Promise<any> {
    return firstValueFrom(this.invoiceService.getInvoicePdfUrl(data) as any);
  }
}
