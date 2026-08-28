import { Request } from 'express';
import { Role } from '../../modules/users/domain/user.enums.js';

export type AuthenticatedUser = {
  id: string;
  email: string;
  role: Role;
  isActive: boolean;
};

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}
