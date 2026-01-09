import { Module } from '@nestjs/common';
import { AppConfigModule } from '@app/config';
import { DatabaseModule } from '@app/database';
import { WalletController } from './wallet.controller';
import { WalletService } from './wallet.service';

@Module({
  imports: [AppConfigModule, DatabaseModule],
  controllers: [WalletController],
  providers: [WalletService],
})
export class WalletModule {}
