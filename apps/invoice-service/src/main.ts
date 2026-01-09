import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { InvoiceModule } from './invoice.module';
import { AppConfigService } from '@app/config';

async function bootstrap() {
  const app = await NestFactory.create(InvoiceModule);
  const configService = app.get(AppConfigService);
  
  const grpcPort = configService.getServiceConfig('INVOICE_SERVICE').grpcPort || 5005;
  
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'invoice',
      protoPath: join(__dirname, '../../../libs/proto/src/invoice.proto'),
      url: `0.0.0.0:${grpcPort}`,
    },
  });

  await app.startAllMicroservices();
  console.log(`Invoice Service is running on gRPC port ${grpcPort}`);
}

bootstrap();
