import { Injectable } from '@nestjs/common';
import { eq, and, isNull, or } from 'drizzle-orm';
import { DatabaseService } from '@app/database';
import { tenants, tenantUsers, environments, auditLogs } from '@app/database';

@Injectable()
export class TenantService {
  constructor(private readonly db: DatabaseService) {}

  async createTenant(data: any) {
    const [tenant] = await this.db.db.insert(tenants).values({
      name: data.name,
      subdomain: data.subdomain,
      email: data.email,
      logoUrl: data.logo_url,
      settings: data.settings ? JSON.parse(data.settings) : null,
      adminKeycloakUserId: data.admin_keycloak_user_id,
      active: true,
      createdBy: data.created_by,
    }).returning();

    return this.formatTenant(tenant);
  }

  async getTenant(data: any) {
    const condition = data.id
      ? eq(tenants.id, data.id)
      : data.uuid
      ? eq(tenants.uuid, data.uuid)
      : eq(tenants.subdomain, data.subdomain);

    const [tenant] = await this.db.db
      .select()
      .from(tenants)
      .where(and(condition, isNull(tenants.deletedAt)))
      .limit(1);

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    return this.formatTenant(tenant);
  }

  async listTenants(data: any) {
    const page = data.page || 1;
    const limit = data.limit || 10;
    const offset = (page - 1) * limit;

    const conditions = [isNull(tenants.deletedAt)];
    if (data.active_only) {
      conditions.push(eq(tenants.active, true));
    }

    const tenantList = await this.db.db
      .select()
      .from(tenants)
      .where(and(...conditions))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await this.db.db
      .select({ count: tenants.id })
      .from(tenants)
      .where(and(...conditions));

    return {
      tenants: tenantList.map(t => this.formatTenant(t)),
      total: count || 0,
      page,
      limit,
    };
  }

  async updateTenant(data: any) {
    const updateData: any = {
      updatedBy: data.updated_by,
      updatedAt: new Date(),
    };

    if (data.name) updateData.name = data.name;
    if (data.email) updateData.email = data.email;
    if (data.logo_url !== undefined) updateData.logoUrl = data.logo_url;
    if (data.settings) updateData.settings = JSON.parse(data.settings);
    if (data.active !== undefined) updateData.active = data.active;

    const [tenant] = await this.db.db
      .update(tenants)
      .set(updateData)
      .where(and(eq(tenants.id, data.id), isNull(tenants.deletedAt)))
      .returning();

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    return this.formatTenant(tenant);
  }

  async deleteTenant(data: any) {
    const [tenant] = await this.db.db
      .update(tenants)
      .set({
        deletedAt: new Date(),
        deletedBy: data.deleted_by,
      })
      .where(eq(tenants.id, data.id))
      .returning();

    return {
      success: !!tenant,
      message: tenant ? 'Tenant deleted successfully' : 'Tenant not found',
    };
  }

  async addUserToTenant(data: any) {
    const [tenantUser] = await this.db.db.insert(tenantUsers).values({
      tenantId: data.tenant_id,
      keycloakUserId: data.keycloak_user_id,
      userType: data.user_type,
      userMetadata: data.user_metadata ? JSON.parse(data.user_metadata) : null,
      active: true,
      createdBy: data.created_by,
    }).returning();

    return this.formatTenantUser(tenantUser);
  }

  async validateUserAccess(data: any) {
    const [tenantUser] = await this.db.db
      .select()
      .from(tenantUsers)
      .where(
        and(
          eq(tenantUsers.tenantId, data.tenant_id),
          eq(tenantUsers.keycloakUserId, data.keycloak_user_id),
          eq(tenantUsers.active, true),
          isNull(tenantUsers.deletedAt)
        )
      )
      .limit(1);

    return {
      has_access: !!tenantUser,
      user_type: tenantUser?.userType || '',
      roles: [],
    };
  }

  async createEnvironment(data: any) {
    const [environment] = await this.db.db.insert(environments).values({
      name: data.name,
      key: data.key,
      description: data.description,
      createdBy: data.created_by,
    }).returning();

    return this.formatEnvironment(environment);
  }

  async getEnvironment(data: any) {
    const condition = data.id
      ? eq(environments.id, data.id)
      : eq(environments.key, data.key);

    const [environment] = await this.db.db
      .select()
      .from(environments)
      .where(and(condition, isNull(environments.deletedAt)))
      .limit(1);

    if (!environment) {
      throw new Error('Environment not found');
    }

    return this.formatEnvironment(environment);
  }

  async listEnvironments(data: any) {
    const conditions = [isNull(environments.deletedAt)];

    const environmentList = await this.db.db
      .select()
      .from(environments)
      .where(and(...conditions));

    return {
      environments: environmentList.map(e => this.formatEnvironment(e)),
    };
  }

  private formatTenant(tenant: any) {
    return {
      id: tenant.id,
      uuid: tenant.uuid,
      name: tenant.name,
      subdomain: tenant.subdomain,
      email: tenant.email,
      logo_url: tenant.logoUrl || '',
      settings: JSON.stringify(tenant.settings || {}),
      active: tenant.active,
      admin_keycloak_user_id: tenant.adminKeycloakUserId,
      created_at: tenant.createdAt?.toISOString() || '',
      updated_at: tenant.updatedAt?.toISOString() || '',
    };
  }

  private formatTenantUser(tenantUser: any) {
    return {
      id: tenantUser.id,
      uuid: tenantUser.uuid,
      tenant_id: tenantUser.tenantId,
      keycloak_user_id: tenantUser.keycloakUserId,
      user_type: tenantUser.userType,
      user_metadata: JSON.stringify(tenantUser.userMetadata || {}),
      active: tenantUser.active,
      created_at: tenantUser.createdAt?.toISOString() || '',
    };
  }

  private formatEnvironment(environment: any) {
    return {
      id: environment.id,
      uuid: environment.uuid,
      name: environment.name,
      key: environment.key,
      description: environment.description || '',
      created_at: environment.createdAt?.toISOString() || '',
    };
  }
}
