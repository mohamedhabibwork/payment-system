import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { TenantService } from './tenant.service';

@Controller()
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  @GrpcMethod('TenantService', 'CreateTenant')
  async createTenant(data: any) {
    return this.tenantService.createTenant(data);
  }

  @GrpcMethod('TenantService', 'GetTenant')
  async getTenant(data: any) {
    return this.tenantService.getTenant(data);
  }

  @GrpcMethod('TenantService', 'ListTenants')
  async listTenants(data: any) {
    return this.tenantService.listTenants(data);
  }

  @GrpcMethod('TenantService', 'UpdateTenant')
  async updateTenant(data: any) {
    return this.tenantService.updateTenant(data);
  }

  @GrpcMethod('TenantService', 'DeleteTenant')
  async deleteTenant(data: any) {
    return this.tenantService.deleteTenant(data);
  }

  @GrpcMethod('TenantService', 'AddUserToTenant')
  async addUserToTenant(data: any) {
    return this.tenantService.addUserToTenant(data);
  }

  @GrpcMethod('TenantService', 'ValidateUserAccess')
  async validateUserAccess(data: any) {
    return this.tenantService.validateUserAccess(data);
  }

  @GrpcMethod('TenantService', 'CreateEnvironment')
  async createEnvironment(data: any) {
    return this.tenantService.createEnvironment(data);
  }

  @GrpcMethod('TenantService', 'GetEnvironment')
  async getEnvironment(data: any) {
    return this.tenantService.getEnvironment(data);
  }

  @GrpcMethod('TenantService', 'ListEnvironments')
  async listEnvironments(data: any) {
    return this.tenantService.listEnvironments(data);
  }
}
