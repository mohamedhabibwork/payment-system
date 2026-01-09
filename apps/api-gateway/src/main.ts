import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ApiGatewayModule } from './api-gateway.module';

async function bootstrap() {
  const app = await NestFactory.create(ApiGatewayModule);

  // Global validation pipe
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));

  // CORS
  app.enableCors({
    origin: process.env.CORS_ORIGIN || '*',
    credentials: true,
  });

  // Swagger documentation
  const config = new DocumentBuilder()
    .setTitle('Payment SaaS Platform API')
    .setDescription('Comprehensive Payment SaaS Platform API with multi-tenancy, subscriptions, payments, wallets, and invoices')
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('Tenants', 'Tenant management')
    .addTag('Customers', 'Customer management')
    .addTag('Subscriptions', 'Plans and subscriptions')
    .addTag('Payments', 'Payment processing and transactions')
    .addTag('Wallets', 'Multi-currency wallet management')
    .addTag('Invoices', 'Invoice generation and management')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.API_GATEWAY_PORT || 3000;
  await app.listen(port);
  
  console.log(`🚀 API Gateway is running on: http://localhost:${port}`);
  console.log(`📚 Swagger Documentation: http://localhost:${port}/api/docs`);
  console.log(`📊 Metrics: http://localhost:${port}/metrics`);
}

bootstrap();
