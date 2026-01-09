import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { CustomerModule } from './customer.module';
import { AppConfigService } from '@app/config';

async function bootstrap() {
  const app = await NestFactory.create(CustomerModule);
  const configService = app.get(AppConfigService);
  
  const grpcPort = configService.getServiceConfig('CUSTOMER_SERVICE').grpcPort || 5006;
  
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'customer',
      protoPath: join(__dirname, '../../../libs/proto/src/customer.proto'),
      url: `0.0.0.0:${grpcPort}`,
    },
  });

  await app.startAllMicroservices();
  console.log(`Customer Service is running on gRPC port ${grpcPort}`);
}

bootstrap();
