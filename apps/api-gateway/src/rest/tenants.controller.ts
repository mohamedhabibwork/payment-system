import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGrpcClient } from '../grpc/tenant.client';

@ApiTags('Tenants')
@ApiBearerAuth()
@Controller('tenants')
@UseGuards(JwtAuthGuard)
export class TenantsController {
  constructor(private readonly tenantClient: TenantGrpcClient) {}

  @Get()
  @ApiOperation({ summary: 'List tenants for current user' })
  @ApiResponse({ status: 200, description: 'Tenants retrieved successfully' })
  async listTenants(@Query() query: any, @Req() req: any) {
    return this.tenantClient.listTenants({
      keycloak_user_id: req.user.keycloakUserId,
      page: query.page || 1,
      limit: query.limit || 10,
    });
  }

  @Get('current')
  @ApiOperation({ summary: 'Get current tenant' })
  @ApiResponse({ status: 200, description: 'Tenant retrieved successfully' })
  async getCurrentTenant(@Req() req: any) {
    return this.tenantClient.getTenant({
      id: req.tenantContext.tenantId,
    });
  }
}
