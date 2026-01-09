import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { WalletModule } from './wallet.module';
import { AppConfigService } from '@app/config';

async function bootstrap() {
  const app = await NestFactory.create(WalletModule);
  const configService = app.get(AppConfigService);
  
  const grpcPort = configService.getServiceConfig('WALLET_SERVICE').grpcPort || 5004;
  
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'wallet',
      protoPath: join(__dirname, '../../../libs/proto/src/wallet.proto'),
      url: `0.0.0.0:${grpcPort}`,
    },
  });

  await app.startAllMicroservices();
  console.log(`Wallet Service is running on gRPC port ${grpcPort}`);
}

bootstrap();
