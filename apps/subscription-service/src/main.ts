import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { SubscriptionModule } from './subscription.module';
import { AppConfigService } from '@app/config';

async function bootstrap() {
  const app = await NestFactory.create(SubscriptionModule);
  const configService = app.get(AppConfigService);
  
  const grpcPort = configService.getServiceConfig('SUBSCRIPTION_SERVICE').grpcPort || 5002;
  
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'subscription',
      protoPath: join(__dirname, '../../../libs/proto/src/subscription.proto'),
      url: `0.0.0.0:${grpcPort}`,
    },
  });

  await app.startAllMicroservices();
  console.log(`Subscription Service is running on gRPC port ${grpcPort}`);
}

bootstrap();
