import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { WalletService } from './wallet.service';

@Controller()
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @GrpcMethod('WalletService', 'CreateWallet')
  async createWallet(data: any) {
    return this.walletService.createWallet(data);
  }

  @GrpcMethod('WalletService', 'GetWallet')
  async getWallet(data: any) {
    return this.walletService.getWallet(data);
  }

  @GrpcMethod('WalletService', 'ListWallets')
  async listWallets(data: any) {
    return this.walletService.listWallets(data);
  }

  @GrpcMethod('WalletService', 'GetBalance')
  async getBalance(data: any) {
    return this.walletService.getBalance(data);
  }

  @GrpcMethod('WalletService', 'Deposit')
  async deposit(data: any) {
    return this.walletService.deposit(data);
  }

  @GrpcMethod('WalletService', 'Withdraw')
  async withdraw(data: any) {
    return this.walletService.withdraw(data);
  }

  @GrpcMethod('WalletService', 'Transfer')
  async transfer(data: any) {
    return this.walletService.transfer(data);
  }

  @GrpcMethod('WalletService', 'ProcessPaymentFromWallet')
  async processPaymentFromWallet(data: any) {
    return this.walletService.processPaymentFromWallet(data);
  }

  @GrpcMethod('WalletService', 'GetTransaction')
  async getTransaction(data: any) {
    return this.walletService.getTransaction(data);
  }

  @GrpcMethod('WalletService', 'ListTransactions')
  async listTransactions(data: any) {
    return this.walletService.listTransactions(data);
  }
}
