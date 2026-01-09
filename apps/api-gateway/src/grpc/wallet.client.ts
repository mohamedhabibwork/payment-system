import { Injectable, OnModuleInit } from '@nestjs/common';
import { ClientGrpc, Client, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { firstValueFrom } from 'rxjs';

interface WalletService {
  createWallet(data: any): Promise<any>;
  getWallet(data: any): Promise<any>;
  listWallets(data: any): Promise<any>;
  getBalance(data: any): Promise<any>;
  deposit(data: any): Promise<any>;
  withdraw(data: any): Promise<any>;
  transfer(data: any): Promise<any>;
  processPaymentFromWallet(data: any): Promise<any>;
  getTransaction(data: any): Promise<any>;
  listTransactions(data: any): Promise<any>;
}

@Injectable()
export class WalletGrpcClient implements OnModuleInit {
  @Client({
    transport: Transport.GRPC,
    options: {
      package: 'wallet',
      protoPath: join(__dirname, '../../../libs/proto/src/wallet.proto'),
      url: process.env.WALLET_SERVICE_GRPC_URL || 'localhost:5004',
    },
  })
  private client: ClientGrpc;

  private walletService: WalletService;

  onModuleInit() {
    this.walletService = this.client.getService<WalletService>('WalletService');
  }

  async createWallet(data: any): Promise<any> {
    return firstValueFrom(this.walletService.createWallet(data) as any);
  }

  async getWallet(data: any): Promise<any> {
    return firstValueFrom(this.walletService.getWallet(data) as any);
  }

  async listWallets(data: any): Promise<any> {
    return firstValueFrom(this.walletService.listWallets(data) as any);
  }

  async getBalance(data: any): Promise<any> {
    return firstValueFrom(this.walletService.getBalance(data) as any);
  }

  async deposit(data: any): Promise<any> {
    return firstValueFrom(this.walletService.deposit(data) as any);
  }

  async withdraw(data: any): Promise<any> {
    return firstValueFrom(this.walletService.withdraw(data) as any);
  }

  async transfer(data: any): Promise<any> {
    return firstValueFrom(this.walletService.transfer(data) as any);
  }

  async processPaymentFromWallet(data: any): Promise<any> {
    return firstValueFrom(this.walletService.processPaymentFromWallet(data) as any);
  }

  async getTransaction(data: any): Promise<any> {
    return firstValueFrom(this.walletService.getTransaction(data) as any);
  }

  async listTransactions(data: any): Promise<any> {
    return firstValueFrom(this.walletService.listTransactions(data) as any);
  }
}
