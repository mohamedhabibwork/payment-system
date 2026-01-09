import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { CustomerService } from './customer.service';

@Controller()
export class CustomerController {
  constructor(private readonly customerService: CustomerService) {}

  @GrpcMethod('CustomerService', 'CreateCustomer')
  async createCustomer(data: any) {
    return this.customerService.createCustomer(data);
  }

  @GrpcMethod('CustomerService', 'GetCustomer')
  async getCustomer(data: any) {
    return this.customerService.getCustomer(data);
  }

  @GrpcMethod('CustomerService', 'UpdateCustomer')
  async updateCustomer(data: any) {
    return this.customerService.updateCustomer(data);
  }

  @GrpcMethod('CustomerService', 'ListCustomers')
  async listCustomers(data: any) {
    return this.customerService.listCustomers(data);
  }

  @GrpcMethod('CustomerService', 'DeleteCustomer')
  async deleteCustomer(data: any) {
    return this.customerService.deleteCustomer(data);
  }
}
