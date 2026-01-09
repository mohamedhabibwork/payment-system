import { Controller, Get, Post, Put, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { InvoiceGrpcClient } from '../grpc/invoice.client';

@ApiTags('Invoices')
@ApiBearerAuth()
@Controller('invoices')
@UseGuards(JwtAuthGuard)
export class InvoicesController {
  constructor(private readonly invoiceClient: InvoiceGrpcClient) {}

  @Post()
  @ApiOperation({ summary: 'Generate a new invoice' })
  @ApiResponse({ status: 201, description: 'Invoice generated successfully' })
  async generateInvoice(@Body() body: any, @Req() req: any) {
    return this.invoiceClient.generateInvoice({
      ...body,
      tenant_id: req.tenantContext.tenantId,
      environment_id: req.tenantContext.environmentId,
      created_by: req.user.keycloakUserId,
    });
  }

  @Get()
  @ApiOperation({ summary: 'List invoices' })
  @ApiResponse({ status: 200, description: 'Invoices retrieved successfully' })
  async listInvoices(@Query() query: any, @Req() req: any) {
    return this.invoiceClient.listInvoices({
      tenant_id: req.tenantContext.tenantId,
      environment_id: req.tenantContext.environmentId,
      customer_id: query.customer_id ? parseInt(query.customer_id) : undefined,
      page: query.page || 1,
      limit: query.limit || 10,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get invoice by ID' })
  @ApiResponse({ status: 200, description: 'Invoice retrieved successfully' })
  async getInvoice(@Param('id') id: string, @Req() req: any) {
    return this.invoiceClient.getInvoice({
      id: parseInt(id),
      tenant_id: req.tenantContext.tenantId,
    });
  }

  @Get(':id/pdf')
  @ApiOperation({ summary: 'Get invoice PDF URL' })
  @ApiResponse({ status: 200, description: 'PDF URL retrieved successfully' })
  async getInvoicePdf(@Param('id') id: string, @Req() req: any) {
    return this.invoiceClient.getInvoicePdfUrl({
      id: parseInt(id),
      tenant_id: req.tenantContext.tenantId,
    });
  }

  @Put(':id/status')
  @ApiOperation({ summary: 'Update invoice status' })
  @ApiResponse({ status: 200, description: 'Invoice status updated successfully' })
  async updateInvoiceStatus(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    return this.invoiceClient.updateInvoiceStatus({
      id: parseInt(id),
      status_id: body.status_id,
      tenant_id: req.tenantContext.tenantId,
      updated_by: req.user.keycloakUserId,
    });
  }
}
