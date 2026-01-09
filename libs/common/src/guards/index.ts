import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export const USER_TYPES_KEY = 'user_types';
export const UserTypes = (...types: string[]) => {
  return (target: any, key?: string, descriptor?: PropertyDescriptor) => {
    if (descriptor) {
      Reflect.defineMetadata(USER_TYPES_KEY, types, descriptor.value);
      return descriptor;
    }
    Reflect.defineMetadata(USER_TYPES_KEY, types, target);
  };
};

@Injectable()
export class UserTypeGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredTypes = this.reflector.get<string[]>(
      USER_TYPES_KEY,
      context.getHandler(),
    );

    if (!requiredTypes || requiredTypes.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const tenantContext = request.tenantContext;

    if (!tenantContext) {
      throw new UnauthorizedException('Tenant context not found');
    }

    const hasType = requiredTypes.includes(tenantContext.userType);

    if (!hasType) {
      throw new ForbiddenException(
        `User type '${tenantContext.userType}' does not have access to this resource`,
      );
    }

    return true;
  }
}
