import { Controller, Get, Post, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { WalletGrpcClient } from '../grpc/wallet.client';

@ApiTags('Wallets')
@ApiBearerAuth()
@Controller('wallets')
@UseGuards(JwtAuthGuard)
export class WalletsController {
  constructor(private readonly walletClient: WalletGrpcClient) {}

  @Post()
  @ApiOperation({ summary: 'Create a new wallet' })
  @ApiResponse({ status: 201, description: 'Wallet created successfully' })
  async createWallet(@Body() body: any, @Req() req: any) {
    return this.walletClient.createWallet({
      ...body,
      tenant_id: req.tenantContext.tenantId,
      created_by: req.user.keycloakUserId,
    });
  }

  @Get()
  @ApiOperation({ summary: 'List wallets' })
  @ApiResponse({ status: 200, description: 'Wallets retrieved successfully' })
  async listWallets(@Query() query: any, @Req() req: any) {
    return this.walletClient.listWallets({
      tenant_id: req.tenantContext.tenantId,
      customer_id: query.customer_id ? parseInt(query.customer_id) : undefined,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get wallet by ID' })
  @ApiResponse({ status: 200, description: 'Wallet retrieved successfully' })
  async getWallet(@Param('id') id: string, @Req() req: any) {
    return this.walletClient.getWallet({
      id: parseInt(id),
      tenant_id: req.tenantContext.tenantId,
    });
  }

  @Get(':id/balance')
  @ApiOperation({ summary: 'Get wallet balance' })
  @ApiResponse({ status: 200, description: 'Balance retrieved successfully' })
  async getBalance(@Param('id') id: string, @Req() req: any) {
    return this.walletClient.getBalance({
      wallet_id: parseInt(id),
      tenant_id: req.tenantContext.tenantId,
    });
  }

  @Post(':id/deposit')
  @ApiOperation({ summary: 'Deposit to wallet' })
  @ApiResponse({ status: 201, description: 'Deposit successful' })
  async deposit(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    return this.walletClient.deposit({
      wallet_id: parseInt(id),
      ...body,
      tenant_id: req.tenantContext.tenantId,
      created_by: req.user.keycloakUserId,
    });
  }

  @Post(':id/withdraw')
  @ApiOperation({ summary: 'Withdraw from wallet' })
  @ApiResponse({ status: 201, description: 'Withdrawal successful' })
  async withdraw(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    return this.walletClient.withdraw({
      wallet_id: parseInt(id),
      ...body,
      tenant_id: req.tenantContext.tenantId,
      created_by: req.user.keycloakUserId,
    });
  }

  @Post('transfer')
  @ApiOperation({ summary: 'Transfer between wallets' })
  @ApiResponse({ status: 201, description: 'Transfer successful' })
  async transfer(@Body() body: any, @Req() req: any) {
    return this.walletClient.transfer({
      ...body,
      tenant_id: req.tenantContext.tenantId,
      created_by: req.user.keycloakUserId,
    });
  }

  @Get(':id/transactions')
  @ApiOperation({ summary: 'List wallet transactions' })
  @ApiResponse({ status: 200, description: 'Transactions retrieved successfully' })
  async listTransactions(@Param('id') id: string, @Query() query: any, @Req() req: any) {
    return this.walletClient.listTransactions({
      tenant_id: req.tenantContext.tenantId,
      wallet_id: parseInt(id),
      page: query.page || 1,
      limit: query.limit || 10,
    });
  }
}
