import { Injectable, OnModuleInit } from '@nestjs/common';
import { ClientGrpc, Client, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { firstValueFrom } from 'rxjs';

interface TenantService {
  validateUserAccess(data: any): Promise<any>;
  getTenant(data: any): Promise<any>;
  listTenants(data: any): Promise<any>;
}

@Injectable()
export class TenantGrpcClient implements OnModuleInit {
  @Client({
    transport: Transport.GRPC,
    options: {
      package: 'tenant',
      protoPath: join(__dirname, '../../../libs/proto/src/tenant.proto'),
      url: process.env.TENANT_SERVICE_GRPC_URL || 'localhost:5001',
    },
  })
  private client: ClientGrpc;

  private tenantService: TenantService;

  onModuleInit() {
    this.tenantService = this.client.getService<TenantService>('TenantService');
  }

  async validateUserAccess(data: any): Promise<any> {
    return firstValueFrom(this.tenantService.validateUserAccess(data) as any);
  }

  async getTenant(data: any): Promise<any> {
    return firstValueFrom(this.tenantService.getTenant(data) as any);
  }

  async listTenants(data: any): Promise<any> {
    return firstValueFrom(this.tenantService.listTenants(data) as any);
  }
}
