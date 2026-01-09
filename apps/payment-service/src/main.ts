import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { PaymentModule } from './payment.module';
import { AppConfigService } from '@app/config';

async function bootstrap() {
  const app = await NestFactory.create(PaymentModule);
  const configService = app.get(AppConfigService);
  
  const grpcPort = configService.getServiceConfig('PAYMENT_SERVICE').grpcPort || 5003;
  
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'payment',
      protoPath: join(__dirname, '../../../libs/proto/src/payment.proto'),
      url: `0.0.0.0:${grpcPort}`,
    },
  });

  await app.startAllMicroservices();
  console.log(`Payment Service is running on gRPC port ${grpcPort}`);
}

bootstrap();
