import { Injectable, OnModuleInit } from '@nestjs/common';
import { ClientGrpc, Client, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { firstValueFrom } from 'rxjs';

interface PaymentService {
  processPayment(data: any): Promise<any>;
  refundPayment(data: any): Promise<any>;
  getTransaction(data: any): Promise<any>;
  listTransactions(data: any): Promise<any>;
  createPaymentMethod(data: any): Promise<any>;
  listPaymentMethods(data: any): Promise<any>;
}

@Injectable()
export class PaymentGrpcClient implements OnModuleInit {
  @Client({
    transport: Transport.GRPC,
    options: {
      package: 'payment',
      protoPath: join(__dirname, '../../../libs/proto/src/payment.proto'),
      url: process.env.PAYMENT_SERVICE_GRPC_URL || 'localhost:5003',
    },
  })
  private client: ClientGrpc;

  private paymentService: PaymentService;

  onModuleInit() {
    this.paymentService = this.client.getService<PaymentService>('PaymentService');
  }

  async processPayment(data: any): Promise<any> {
    return firstValueFrom(this.paymentService.processPayment(data) as any);
  }

  async refundPayment(data: any): Promise<any> {
    return firstValueFrom(this.paymentService.refundPayment(data) as any);
  }

  async getTransaction(data: any): Promise<any> {
    return firstValueFrom(this.paymentService.getTransaction(data) as any);
  }

  async listTransactions(data: any): Promise<any> {
    return firstValueFrom(this.paymentService.listTransactions(data) as any);
  }

  async createPaymentMethod(data: any): Promise<any> {
    return firstValueFrom(this.paymentService.createPaymentMethod(data) as any);
  }

  async listPaymentMethods(data: any): Promise<any> {
    return firstValueFrom(this.paymentService.listPaymentMethods(data) as any);
  }
}
