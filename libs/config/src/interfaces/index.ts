export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  ssl: boolean;
}

export interface RedisConfig {
  host: string;
  port: number;
  password?: string;
  db: number;
}

export interface KeycloakConfig {
  url: string;
  realm: string;
  clientId: string;
  clientSecret?: string;
  adminUser?: string;
  adminPassword?: string;
}

export interface S3Config {
  endpoint: string;
  accessKey: string;
  secretKey: string;
  bucket: string;
  region: string;
  forcePathStyle: boolean;
}

export interface ServiceConfig {
  port: number;
  grpcPort?: number;
}

export interface PaymentGatewayConfig {
  stripe?: {
    secretKey: string;
    webhookSecret: string;
  };
  paypal?: {
    clientId: string;
    clientSecret: string;
    mode: string;
  };
  paymob?: {
    apiKey: string;
  };
  fawry?: {
    merchantCode: string;
  };
}
