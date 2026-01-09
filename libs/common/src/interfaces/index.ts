export interface TenantContext {
  tenantId: number;
  environmentId: number;
  keycloakUserId: string;
  userType: string;
  roles: string[];
}

export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface GrpcMetadata {
  tenantId: string;
  environmentId: string;
  keycloakUserId: string;
  userType: string;
}
