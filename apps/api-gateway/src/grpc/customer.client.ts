import { Injectable, OnModuleInit } from '@nestjs/common';
import { ClientGrpc, Client, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { firstValueFrom } from 'rxjs';

interface CustomerService {
  createCustomer(data: any): Promise<any>;
  getCustomer(data: any): Promise<any>;
  listCustomers(data: any): Promise<any>;
  updateCustomer(data: any): Promise<any>;
  deleteCustomer(data: any): Promise<any>;
}

@Injectable()
export class CustomerGrpcClient implements OnModuleInit {
  @Client({
    transport: Transport.GRPC,
    options: {
      package: 'customer',
      protoPath: join(__dirname, '../../../libs/proto/src/customer.proto'),
      url: process.env.CUSTOMER_SERVICE_GRPC_URL || 'localhost:5006',
    },
  })
  private client: ClientGrpc;

  private customerService: CustomerService;

  onModuleInit() {
    this.customerService = this.client.getService<CustomerService>('CustomerService');
  }

  async createCustomer(data: any): Promise<any> {
    return firstValueFrom(this.customerService.createCustomer(data) as any);
  }

  async getCustomer(data: any): Promise<any> {
    return firstValueFrom(this.customerService.getCustomer(data) as any);
  }

  async listCustomers(data: any): Promise<any> {
    return firstValueFrom(this.customerService.listCustomers(data) as any);
  }

  async updateCustomer(data: any): Promise<any> {
    return firstValueFrom(this.customerService.updateCustomer(data) as any);
  }

  async deleteCustomer(data: any): Promise<any> {
    return firstValueFrom(this.customerService.deleteCustomer(data) as any);
  }
}
