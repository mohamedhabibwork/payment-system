import { Controller, Get, Post, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PaymentGrpcClient } from '../grpc/payment.client';

@ApiTags('Payments')
@ApiBearerAuth()
@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(private readonly paymentClient: PaymentGrpcClient) {}

  @Post('process')
  @ApiOperation({ summary: 'Process a payment' })
  @ApiResponse({ status: 201, description: 'Payment processed successfully' })
  async processPayment(@Body() body: any, @Req() req: any) {
    return this.paymentClient.processPayment({
      ...body,
      tenant_id: req.tenantContext.tenantId,
      created_by: req.user.keycloakUserId,
    });
  }

  @Post('refund')
  @ApiOperation({ summary: 'Refund a payment' })
  @ApiResponse({ status: 201, description: 'Refund processed successfully' })
  async refundPayment(@Body() body: any, @Req() req: any) {
    return this.paymentClient.refundPayment({
      ...body,
      tenant_id: req.tenantContext.tenantId,
      created_by: req.user.keycloakUserId,
    });
  }

  @Get('transactions')
  @ApiOperation({ summary: 'List transactions' })
  @ApiResponse({ status: 200, description: 'Transactions retrieved successfully' })
  async listTransactions(@Query() query: any, @Req() req: any) {
    return this.paymentClient.listTransactions({
      tenant_id: req.tenantContext.tenantId,
      customer_id: query.customer_id ? parseInt(query.customer_id) : undefined,
      page: query.page || 1,
      limit: query.limit || 10,
    });
  }

  @Get('transactions/:id')
  @ApiOperation({ summary: 'Get transaction by ID' })
  @ApiResponse({ status: 200, description: 'Transaction retrieved successfully' })
  async getTransaction(@Param('id') id: string, @Req() req: any) {
    return this.paymentClient.getTransaction({
      id: parseInt(id),
      tenant_id: req.tenantContext.tenantId,
    });
  }

  @Post('methods')
  @ApiOperation({ summary: 'Create payment method' })
  @ApiResponse({ status: 201, description: 'Payment method created successfully' })
  async createPaymentMethod(@Body() body: any, @Req() req: any) {
    return this.paymentClient.createPaymentMethod({
      ...body,
      tenant_id: req.tenantContext.tenantId,
      created_by: req.user.keycloakUserId,
    });
  }

  @Get('methods')
  @ApiOperation({ summary: 'List payment methods' })
  @ApiResponse({ status: 200, description: 'Payment methods retrieved successfully' })
  async listPaymentMethods(@Query() query: any, @Req() req: any) {
    return this.paymentClient.listPaymentMethods({
      tenant_id: req.tenantContext.tenantId,
      customer_id: parseInt(query.customer_id),
      active_only: query.active_only === 'true',
    });
  }
}
