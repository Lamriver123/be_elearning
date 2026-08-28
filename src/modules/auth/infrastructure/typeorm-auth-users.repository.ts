import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import {
  AuthUserRecord,
  AuthUsersRepositoryPort,
  CreatePendingUserInput,
} from '../domain/auth-users.repository.js';

@Injectable()
export class TypeOrmAuthUsersRepository implements AuthUsersRepositoryPort {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async findByUserName(userName: string): Promise<AuthUserRecord | null> {
    const user = await this.usersRepository.findOne({ where: { userName } });
    return user ? this.toAuthUserRecord(user) : null;
  }

  async findByEmail(email: string): Promise<AuthUserRecord | null> {
    const user = await this.usersRepository.findOne({ where: { email } });
    return user ? this.toAuthUserRecord(user) : null;
  }

  async findByEmailForOtp(email: string): Promise<AuthUserRecord | null> {
    const user = await this.usersRepository.findOne({
      where: { email },
      select: {
        id: true,
        email: true,
        otp: true,
        otpExpiry: true,
        isActive: true,
        fullName: true,
        userName: true,
        role: true,
      },
    });

    return user ? this.toAuthUserRecord(user) : null;
  }

  async findByEmailForLogin(email: string): Promise<AuthUserRecord | null> {
    const user = await this.usersRepository.findOne({
      where: { email },
      select: {
        id: true,
        userName: true,
        fullName: true,
        email: true,
        phone: true,
        password: true,
        isActive: true,
        dateOfBirth: true,
        gender: true,
        address: true,
        avatar: true,
        role: true,
        createdAt: true,
      },
    });

    return user ? this.toAuthUserRecord(user) : null;
  }

  async findByEmailForPasswordReset(
    email: string,
  ): Promise<AuthUserRecord | null> {
    const user = await this.usersRepository.findOne({
      where: { email },
      select: {
        id: true,
        email: true,
        fullName: true,
        otp: true,
        otpExpiry: true,
        isActive: true,
      },
    });

    return user ? this.toAuthUserRecord(user) : null;
  }

  async findById(userId: string): Promise<AuthUserRecord | null> {
    const user = await this.usersRepository.findOne({ where: { id: userId } });
    return user ? this.toAuthUserRecord(user) : null;
  }

  async findByIdForRefresh(userId: string): Promise<AuthUserRecord | null> {
    const user = await this.usersRepository.findOne({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        hashedRefreshToken: true,
        isActive: true,
      },
    });

    return user ? this.toAuthUserRecord(user) : null;
  }

  async createPendingUser(
    input: CreatePendingUserInput,
  ): Promise<AuthUserRecord> {
    const user = this.usersRepository.create(input);
    const savedUser = await this.usersRepository.save(user);
    return this.toAuthUserRecord(savedUser);
  }

  async activateUserAndClearOtp(userId: string): Promise<void> {
    await this.usersRepository.update(userId, {
      isActive: true,
      otp: undefined,
      otpExpiry: undefined,
    });
  }

  async updateOtp(userId: string, otp: string, otpExpiry: Date): Promise<void> {
    await this.usersRepository.update(userId, { otp, otpExpiry });
  }

  async updateHashedRefreshToken(
    userId: string,
    hashedRefreshToken: string,
  ): Promise<void> {
    await this.usersRepository.update(userId, { hashedRefreshToken });
  }

  async clearRefreshToken(userId: string): Promise<void> {
    await this.usersRepository.update(userId, {
      hashedRefreshToken: undefined,
    });
  }

  async updatePasswordAndClearOtp(
    userId: string,
    hashedPassword: string,
  ): Promise<void> {
    await this.usersRepository.update(userId, {
      password: hashedPassword,
      otp: undefined,
      otpExpiry: undefined,
    });
  }

  private toAuthUserRecord(user: User): AuthUserRecord {
    return {
      id: user.id,
      userName: user.userName,
      fullName: user.fullName,
      password: user.password,
      email: user.email,
      phone: user.phone,
      otp: user.otp,
      otpExpiry: user.otpExpiry,
      isActive: user.isActive,
      dateOfBirth: user.dateOfBirth,
      gender: user.gender,
      address: user.address,
      avatar: user.avatar,
      role: user.role,
      hashedRefreshToken: user.hashedRefreshToken,
      createdAt: user.createdAt,
    };
  }
}
