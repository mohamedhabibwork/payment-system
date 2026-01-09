import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  ForbiddenException,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { TenantGrpcClient } from '../grpc/tenant.client';

@Injectable()
export class TenantContextInterceptor implements NestInterceptor {
  constructor(private readonly tenantClient: TenantGrpcClient) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
    const request = context.switchToHttp().getRequest();
    
    // Skip for public routes
    if (!request.user) {
      return next.handle();
    }

    const tenantId = parseInt(request.headers['x-tenant-id']);
    const environmentId = parseInt(request.headers['x-environment-id'] || '1');

    if (!tenantId) {
      throw new ForbiddenException('Tenant ID is required in X-Tenant-Id header');
    }

    try {
      // Validate user access to tenant
      const accessResponse = await this.tenantClient.validateUserAccess({
        tenant_id: tenantId,
        environment_id: environmentId,
        keycloak_user_id: request.user.keycloakUserId,
      });

      if (!accessResponse.has_access) {
        throw new ForbiddenException('No access to this tenant');
      }

      // Attach tenant context to request
      request.tenantContext = {
        tenantId,
        environmentId,
        keycloakUserId: request.user.keycloakUserId,
        userType: accessResponse.user_type,
        roles: request.user.roles,
      };

      return next.handle();
    } catch (error: any) {
      throw new ForbiddenException(`Tenant validation failed: ${error.message}`);
    }
  }
}
