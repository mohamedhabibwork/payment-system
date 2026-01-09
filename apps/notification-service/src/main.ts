import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { NotificationModule } from './notification.module';
import { AppConfigService } from '@app/config';

async function bootstrap() {
  const app = await NestFactory.create(NotificationModule);
  const configService = app.get(AppConfigService);
  
  const grpcPort = configService.getServiceConfig('NOTIFICATION_SERVICE').grpcPort || 5007;
  
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'notification',
      protoPath: join(__dirname, '../../../libs/proto/src/notification.proto'),
      url: `0.0.0.0:${grpcPort}`,
    },
  });

  await app.startAllMicroservices();
  console.log(`Notification Service is running on gRPC port ${grpcPort}`);
}

bootstrap();
