import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';
import {
  DatabaseConfig,
  RedisConfig,
  KeycloakConfig,
  S3Config,
  ServiceConfig,
  PaymentGatewayConfig,
} from './interfaces';

@Injectable()
export class AppConfigService {
  constructor(private configService: NestConfigService) {}

  get nodeEnv(): string {
    return this.configService.get<string>('NODE_ENV', 'development');
  }

  get database(): DatabaseConfig {
    return {
      host: this.configService.get<string>('DATABASE_HOST', 'localhost'),
      port: this.configService.get<number>('DATABASE_PORT', 5432),
      user: this.configService.get<string>('DATABASE_USER', 'postgres'),
      password: this.configService.get<string>('DATABASE_PASSWORD', 'postgres'),
      database: this.configService.get<string>('DATABASE_NAME', 'payment_saas'),
      ssl: this.configService.get<boolean>('DATABASE_SSL', false),
    };
  }

  get redis(): RedisConfig {
    return {
      host: this.configService.get<string>('REDIS_HOST', 'localhost'),
      port: this.configService.get<number>('REDIS_PORT', 6379),
      password: this.configService.get<string>('REDIS_PASSWORD'),
      db: this.configService.get<number>('REDIS_DB', 0),
    };
  }

  get keycloak(): KeycloakConfig {
    return {
      url: this.configService.get<string>('KEYCLOAK_URL', 'http://localhost:8080'),
      realm: this.configService.get<string>('KEYCLOAK_REALM', 'payment-saas'),
      clientId: this.configService.get<string>('KEYCLOAK_CLIENT_ID', 'payment-saas-api'),
      clientSecret: this.configService.get<string>('KEYCLOAK_CLIENT_SECRET'),
      adminUser: this.configService.get<string>('KEYCLOAK_ADMIN_USER', 'admin'),
      adminPassword: this.configService.get<string>('KEYCLOAK_ADMIN_PASSWORD', 'admin'),
    };
  }

  get s3(): S3Config {
    return {
      endpoint: this.configService.get<string>('S3_ENDPOINT', 'http://localhost:9000'),
      accessKey: this.configService.get<string>('S3_ACCESS_KEY', 'minioadmin'),
      secretKey: this.configService.get<string>('S3_SECRET_KEY', 'minioadmin'),
      bucket: this.configService.get<string>('S3_BUCKET', 'invoices'),
      region: this.configService.get<string>('S3_REGION', 'us-east-1'),
      forcePathStyle: this.configService.get<boolean>('S3_FORCE_PATH_STYLE', true),
    };
  }

  get paymentGateways(): PaymentGatewayConfig {
    return {
      stripe: {
        secretKey: this.configService.get<string>('STRIPE_SECRET_KEY', ''),
        webhookSecret: this.configService.get<string>('STRIPE_WEBHOOK_SECRET', ''),
      },
      paypal: {
        clientId: this.configService.get<string>('PAYPAL_CLIENT_ID', ''),
        clientSecret: this.configService.get<string>('PAYPAL_CLIENT_SECRET', ''),
        mode: this.configService.get<string>('PAYPAL_MODE', 'sandbox'),
      },
      paymob: {
        apiKey: this.configService.get<string>('PAYMOB_API_KEY', ''),
      },
      fawry: {
        merchantCode: this.configService.get<string>('FAWRY_MERCHANT_CODE', ''),
      },
    };
  }

  getServiceConfig(serviceName: string): ServiceConfig {
    const portKey = `${serviceName.toUpperCase()}_PORT`;
    const grpcPortKey = `${serviceName.toUpperCase()}_GRPC_PORT`;
    
    return {
      port: this.configService.get<number>(portKey, 3000),
      grpcPort: this.configService.get<number>(grpcPortKey),
    };
  }
}
