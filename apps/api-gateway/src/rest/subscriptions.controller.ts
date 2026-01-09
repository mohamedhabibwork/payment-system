import { Controller, Get, Post, Put, Delete, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SubscriptionGrpcClient } from '../grpc/subscription.client';

@ApiTags('Subscriptions')
@ApiBearerAuth()
@Controller('subscriptions')
@UseGuards(JwtAuthGuard)
export class SubscriptionsController {
  constructor(private readonly subscriptionClient: SubscriptionGrpcClient) {}

  @Post('plans')
  @ApiOperation({ summary: 'Create a new plan' })
  @ApiResponse({ status: 201, description: 'Plan created successfully' })
  async createPlan(@Body() body: any, @Req() req: any) {
    return this.subscriptionClient.createPlan({
      ...body,
      tenant_id: req.tenantContext.tenantId,
      environment_id: req.tenantContext.environmentId,
      created_by: req.user.keycloakUserId,
    });
  }

  @Get('plans')
  @ApiOperation({ summary: 'List all plans' })
  @ApiResponse({ status: 200, description: 'Plans retrieved successfully' })
  async listPlans(@Query() query: any, @Req() req: any) {
    return this.subscriptionClient.listPlans({
      tenant_id: req.tenantContext.tenantId,
      environment_id: req.tenantContext.environmentId,
      page: query.page || 1,
      limit: query.limit || 10,
      active_only: query.active_only === 'true',
    });
  }

  @Get('plans/:id')
  @ApiOperation({ summary: 'Get plan by ID' })
  @ApiResponse({ status: 200, description: 'Plan retrieved successfully' })
  async getPlan(@Param('id') id: string, @Req() req: any) {
    return this.subscriptionClient.getPlan({
      id: parseInt(id),
      tenant_id: req.tenantContext.tenantId,
      environment_id: req.tenantContext.environmentId,
    });
  }

  @Post()
  @ApiOperation({ summary: 'Create a new subscription' })
  @ApiResponse({ status: 201, description: 'Subscription created successfully' })
  async createSubscription(@Body() body: any, @Req() req: any) {
    return this.subscriptionClient.createSubscription({
      ...body,
      tenant_id: req.tenantContext.tenantId,
      environment_id: req.tenantContext.environmentId,
      created_by: req.user.keycloakUserId,
    });
  }

  @Get()
  @ApiOperation({ summary: 'List subscriptions' })
  @ApiResponse({ status: 200, description: 'Subscriptions retrieved successfully' })
  async listSubscriptions(@Query() query: any, @Req() req: any) {
    return this.subscriptionClient.listSubscriptions({
      tenant_id: req.tenantContext.tenantId,
      environment_id: req.tenantContext.environmentId,
      customer_id: query.customer_id ? parseInt(query.customer_id) : undefined,
      page: query.page || 1,
      limit: query.limit || 10,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get subscription by ID' })
  @ApiResponse({ status: 200, description: 'Subscription retrieved successfully' })
  async getSubscription(@Param('id') id: string, @Req() req: any) {
    return this.subscriptionClient.getSubscription({
      id: parseInt(id),
      tenant_id: req.tenantContext.tenantId,
    });
  }

  @Put(':id/upgrade')
  @ApiOperation({ summary: 'Upgrade subscription' })
  @ApiResponse({ status: 200, description: 'Subscription upgraded successfully' })
  async upgradeSubscription(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    return this.subscriptionClient.upgradeSubscription({
      id: parseInt(id),
      new_plan_id: body.new_plan_id,
      immediate: body.immediate || false,
      tenant_id: req.tenantContext.tenantId,
      updated_by: req.user.keycloakUserId,
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Cancel subscription' })
  @ApiResponse({ status: 200, description: 'Subscription cancelled successfully' })
  async cancelSubscription(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    return this.subscriptionClient.cancelSubscription({
      id: parseInt(id),
      immediate: body.immediate || false,
      reason: body.reason,
      tenant_id: req.tenantContext.tenantId,
      updated_by: req.user.keycloakUserId,
    });
  }
}
