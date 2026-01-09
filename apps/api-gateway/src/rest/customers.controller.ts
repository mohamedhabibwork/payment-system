import { Controller, Get, Post, Put, Delete, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CustomerGrpcClient } from '../grpc/customer.client';

@ApiTags('Customers')
@ApiBearerAuth()
@Controller('customers')
@UseGuards(JwtAuthGuard)
export class CustomersController {
  constructor(private readonly customerClient: CustomerGrpcClient) {}

  @Post()
  @ApiOperation({ summary: 'Create a new customer' })
  @ApiResponse({ status: 201, description: 'Customer created successfully' })
  async createCustomer(@Body() body: any, @Req() req: any) {
    return this.customerClient.createCustomer({
      ...body,
      tenant_id: req.tenantContext.tenantId,
      created_by: req.user.keycloakUserId,
    });
  }

  @Get()
  @ApiOperation({ summary: 'List customers' })
  @ApiResponse({ status: 200, description: 'Customers retrieved successfully' })
  async listCustomers(@Query() query: any, @Req() req: any) {
    return this.customerClient.listCustomers({
      tenant_id: req.tenantContext.tenantId,
      search: query.search,
      page: query.page || 1,
      limit: query.limit || 10,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get customer by ID' })
  @ApiResponse({ status: 200, description: 'Customer retrieved successfully' })
  async getCustomer(@Param('id') id: string, @Req() req: any) {
    return this.customerClient.getCustomer({
      id: parseInt(id),
      tenant_id: req.tenantContext.tenantId,
    });
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update customer' })
  @ApiResponse({ status: 200, description: 'Customer updated successfully' })
  async updateCustomer(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    return this.customerClient.updateCustomer({
      id: parseInt(id),
      ...body,
      tenant_id: req.tenantContext.tenantId,
      updated_by: req.user.keycloakUserId,
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete customer' })
  @ApiResponse({ status: 200, description: 'Customer deleted successfully' })
  async deleteCustomer(@Param('id') id: string, @Req() req: any) {
    return this.customerClient.deleteCustomer({
      id: parseInt(id),
      tenant_id: req.tenantContext.tenantId,
      deleted_by: req.user.keycloakUserId,
    });
  }
}
