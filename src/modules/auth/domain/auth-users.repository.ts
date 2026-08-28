import { Gender, Role } from '../../users/domain/user.enums.js';

export const AUTH_USERS_REPOSITORY = Symbol('AUTH_USERS_REPOSITORY');

export type AuthUserRecord = {
  id: string;
  userName: string;
  fullName: string;
  password?: string;
  email: string;
  phone?: string | null;
  otp?: string | null;
  otpExpiry?: Date | null;
  isActive: boolean;
  dateOfBirth?: Date | null;
  gender?: Gender | null;
  address?: string | null;
  avatar: string;
  role: Role;
  hashedRefreshToken?: string | null;
  createdAt?: Date;
};

export type CreatePendingUserInput = {
  userName: string;
  fullName: string;
  password: string;
  email: string;
  phone?: string;
  otp: string;
  otpExpiry: Date;
  isActive: boolean;
  dateOfBirth?: string | Date;
  gender?: Gender;
  address?: string;
  avatar?: string;
  role: Role;
};

export interface AuthUsersRepositoryPort {
  findByUserName(userName: string): Promise<AuthUserRecord | null>;
  findByEmail(email: string): Promise<AuthUserRecord | null>;
  findByEmailForOtp(email: string): Promise<AuthUserRecord | null>;
  findByEmailForLogin(email: string): Promise<AuthUserRecord | null>;
  findByEmailForPasswordReset(email: string): Promise<AuthUserRecord | null>;
  findById(userId: string): Promise<AuthUserRecord | null>;
  findByIdForRefresh(userId: string): Promise<AuthUserRecord | null>;
  createPendingUser(input: CreatePendingUserInput): Promise<AuthUserRecord>;
  activateUserAndClearOtp(userId: string): Promise<void>;
  updateOtp(userId: string, otp: string, otpExpiry: Date): Promise<void>;
  updateHashedRefreshToken(
    userId: string,
    hashedRefreshToken: string,
  ): Promise<void>;
  clearRefreshToken(userId: string): Promise<void>;
  updatePasswordAndClearOtp(
    userId: string,
    hashedPassword: string,
  ): Promise<void>;
}
