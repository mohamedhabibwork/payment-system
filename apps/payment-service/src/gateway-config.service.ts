import { Injectable } from '@nestjs/common';
import { eq, and, isNull } from 'drizzle-orm';
import { DatabaseService } from '@app/database';
import { paymentGateways } from '@app/database';

export interface GatewayConfigData {
  id: number;
  code: string;
  credentials: Record<string, any>;
}

@Injectable()
export class GatewayConfigService {
  private configCache: Map<string, GatewayConfigData> = new Map();

  constructor(private readonly db: DatabaseService) {}

  async getGatewayConfig(
    tenantId: number,
    environmentId: number,
    gatewayCode: string,
  ): Promise<GatewayConfigData | null> {
    const cacheKey = `${tenantId}-${environmentId}-${gatewayCode}`;

    // Check cache first
    if (this.configCache.has(cacheKey)) {
      return this.configCache.get(cacheKey)!;
    }

    // Query database - gateway code is stored in the 'name' field
    const [gateway] = await this.db.db
      .select()
      .from(paymentGateways)
      .where(
        and(
          eq(paymentGateways.tenantId, tenantId),
          eq(paymentGateways.environmentId, environmentId),
          eq(paymentGateways.name, gatewayCode),
          eq(paymentGateways.active, true),
          isNull(paymentGateways.deletedAt)
        )
      )
      .limit(1);

    if (!gateway) {
      return null;
    }

    const configData: GatewayConfigData = {
      id: gateway.id,
      code: gateway.name, // Use name as the code
      credentials: gateway.credentials as Record<string, any>,
    };

    // Cache the result
    this.configCache.set(cacheKey, configData);

    return configData;
  }

  async getAllGatewayConfigs(
    tenantId: number,
    environmentId: number,
  ): Promise<GatewayConfigData[]> {
    const gateways = await this.db.db
      .select()
      .from(paymentGateways)
      .where(
        and(
          eq(paymentGateways.tenantId, tenantId),
          eq(paymentGateways.environmentId, environmentId),
          eq(paymentGateways.active, true),
          isNull(paymentGateways.deletedAt)
        )
      );

    return gateways.map(gateway => ({
      id: gateway.id,
      code: gateway.name, // Use name as the code
      credentials: gateway.credentials as Record<string, any>,
    }));
  }

  clearCache(tenantId?: number, environmentId?: number, gatewayCode?: string): void {
    if (tenantId && environmentId && gatewayCode) {
      const cacheKey = `${tenantId}-${environmentId}-${gatewayCode}`;
      this.configCache.delete(cacheKey);
    } else {
      // Clear entire cache
      this.configCache.clear();
    }
  }
}
