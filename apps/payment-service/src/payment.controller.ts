import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { PaymentService } from './payment.service';

@Controller()
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @GrpcMethod('PaymentService', 'ProcessPayment')
  async processPayment(data: any) {
    return this.paymentService.processPayment(data);
  }

  @GrpcMethod('PaymentService', 'RefundPayment')
  async refundPayment(data: any) {
    return this.paymentService.refundPayment(data);
  }

  @GrpcMethod('PaymentService', 'GetTransaction')
  async getTransaction(data: any) {
    return this.paymentService.getTransaction(data);
  }

  @GrpcMethod('PaymentService', 'ListTransactions')
  async listTransactions(data: any) {
    return this.paymentService.listTransactions(data);
  }

  @GrpcMethod('PaymentService', 'CreatePaymentMethod')
  async createPaymentMethod(data: any) {
    return this.paymentService.createPaymentMethod(data);
  }

  @GrpcMethod('PaymentService', 'ListPaymentMethods')
  async listPaymentMethods(data: any) {
    return this.paymentService.listPaymentMethods(data);
  }

  @GrpcMethod('PaymentService', 'HandleWebhook')
  async handleWebhook(data: any) {
    return this.paymentService.handleWebhook(data);
  }
}
