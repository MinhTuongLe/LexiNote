import type { Role } from '@prisma/client';

export interface AuthenticatedUser {
  id: number;
  userId: number;
  email: string;
  fullName: string;
  avatar?: string | null;
  isEmailVerified?: boolean;
  settings?: unknown;
  role: Role;
  isActive?: boolean;
  createdAt?: number;
}

export interface AuthenticatedRequest {
  user: AuthenticatedUser;
  headers?: Record<string, string | string[] | undefined>;
  ip?: string;
}

export interface HttpMetadataRequest {
  headers?: Record<string, string | string[] | undefined>;
  ip?: string;
}
