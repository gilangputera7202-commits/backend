import { AdminRole } from '@prisma/client';
import { Request } from 'express';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  cookies: Record<string, string | undefined>;
}
