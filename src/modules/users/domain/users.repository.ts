import { Gender, Role } from './user.enums.js';

export const USERS_REPOSITORY = Symbol('USERS_REPOSITORY');

export type UserRecord = {
  id: string;
  userName: string;
  fullName: string;
  password?: string;
  email: string;
  phone?: string | null;
  isActive: boolean;
  dateOfBirth?: Date | null;
  gender?: Gender | null;
  address?: string | null;
  avatar: string;
  role: Role;
  createdAt?: Date;
};

export type UpdateUserProfileInput = {
  fullName?: string;
  phone?: string;
  dateOfBirth?: Date;
  gender?: Gender;
  address?: string;
  avatar?: string;
};

export interface UsersRepositoryPort {
  findById(userId: string): Promise<UserRecord | null>;
  findByIdWithPassword(
    userId: string,
  ): Promise<Pick<UserRecord, 'id' | 'password'> | null>;
  updateProfile(userId: string, input: UpdateUserProfileInput): Promise<void>;
  updatePassword(userId: string, passwordHash: string): Promise<void>;
  updateAvatar(userId: string, avatarUrl: string): Promise<void>;
}
