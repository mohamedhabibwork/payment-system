import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { TenantModule } from './tenant.module';
import { AppConfigService } from '@app/config';

async function bootstrap() {
  const app = await NestFactory.create(TenantModule);
  const configService = app.get(AppConfigService);
  
  const grpcPort = configService.getServiceConfig('TENANT_SERVICE').grpcPort || 5001;
  
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'tenant',
      protoPath: join(__dirname, '../../../libs/proto/src/tenant.proto'),
      url: `0.0.0.0:${grpcPort}`,
    },
  });

  await app.startAllMicroservices();
  console.log(`Tenant Service is running on gRPC port ${grpcPort}`);
}

bootstrap();
