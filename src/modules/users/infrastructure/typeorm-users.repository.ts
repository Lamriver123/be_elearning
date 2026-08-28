import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity.js';
import {
  UpdateUserProfileInput,
  UserRecord,
  UsersRepositoryPort,
} from '../domain/users.repository.js';

@Injectable()
export class TypeOrmUsersRepository implements UsersRepositoryPort {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async findById(userId: string): Promise<UserRecord | null> {
    const user = await this.usersRepository.findOne({ where: { id: userId } });
    return user ? this.toUserRecord(user) : null;
  }

  async findByIdWithPassword(
    userId: string,
  ): Promise<Pick<UserRecord, 'id' | 'password'> | null> {
    const user = await this.usersRepository.findOne({
      where: { id: userId },
      select: { id: true, password: true },
    });

    return user ? { id: user.id, password: user.password } : null;
  }

  async updateProfile(
    userId: string,
    input: UpdateUserProfileInput,
  ): Promise<void> {
    await this.usersRepository.update(userId, input);
  }

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    await this.usersRepository.update(userId, { password: passwordHash });
  }

  async updateAvatar(userId: string, avatarUrl: string): Promise<void> {
    await this.usersRepository.update(userId, { avatar: avatarUrl });
  }

  private toUserRecord(user: User): UserRecord {
    return {
      id: user.id,
      userName: user.userName,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      isActive: user.isActive,
      dateOfBirth: user.dateOfBirth,
      gender: user.gender,
      address: user.address,
      avatar: user.avatar,
      role: user.role,
      createdAt: user.createdAt,
    };
  }
}
