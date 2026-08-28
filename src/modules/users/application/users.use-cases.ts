import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PASSWORD_HASHER } from '../domain/password-hasher.port.js';
import type { PasswordHasherPort } from '../domain/password-hasher.port.js';
import { USER_AVATAR_STORAGE } from '../domain/user-avatar-storage.port.js';
import type { UserAvatarStoragePort } from '../domain/user-avatar-storage.port.js';
import { USERS_REPOSITORY } from '../domain/users.repository.js';
import type {
  UpdateUserProfileInput,
  UsersRepositoryPort,
} from '../domain/users.repository.js';

type ChangePasswordInput = {
  oldPassword: string;
  newPassword: string;
};

@Injectable()
export class UsersUseCases {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly usersRepository: UsersRepositoryPort,
    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: PasswordHasherPort,
    @Inject(USER_AVATAR_STORAGE)
    private readonly avatarStorage: UserAvatarStoragePort,
  ) {}

  async getProfile(userId: string) {
    const user = await this.usersRepository.findById(userId);

    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    return user;
  }

  async updateProfile(
    userId: string,
    updateProfileInput: UpdateUserProfileInput,
  ) {
    const user = await this.usersRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    await this.usersRepository.updateProfile(userId, updateProfileInput);
    return this.getProfile(userId);
  }

  async changePassword(
    userId: string,
    changePasswordInput: ChangePasswordInput,
  ) {
    const user = await this.usersRepository.findByIdWithPassword(userId);
    if (!user?.password) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    const isPasswordValid = await this.passwordHasher.compare(
      changePasswordInput.oldPassword,
      user.password,
    );

    if (!isPasswordValid) {
      throw new BadRequestException('Mật khẩu hiện tại không chính xác');
    }

    const hashedPassword = await this.passwordHasher.hash(
      changePasswordInput.newPassword,
    );

    await this.usersRepository.updatePassword(userId, hashedPassword);
    return { message: 'Đổi mật khẩu thành công' };
  }

  async uploadAvatar(userId: string, file: Express.Multer.File) {
    const user = await this.usersRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    if (!file) {
      throw new BadRequestException('Vui lòng chọn ảnh');
    }

    const avatarUrl = await this.avatarStorage.uploadAvatar(file);
    await this.usersRepository.updateAvatar(userId, avatarUrl);

    return {
      avatar: avatarUrl,
      message: 'Cập nhật ảnh đại diện thành công',
    };
  }
}
