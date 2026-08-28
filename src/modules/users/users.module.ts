import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersUseCases } from './application/users.use-cases.js';
import { UsersController } from './users.controller.js';
import { User } from './entities/user.entity.js';
import { CloudinaryModule } from '../../common/cloudinary/cloudinary.module.js';
import { USERS_REPOSITORY } from './domain/users.repository.js';
import { PASSWORD_HASHER } from './domain/password-hasher.port.js';
import { USER_AVATAR_STORAGE } from './domain/user-avatar-storage.port.js';
import { TypeOrmUsersRepository } from './infrastructure/typeorm-users.repository.js';
import { BcryptPasswordHasher } from './infrastructure/bcrypt-password-hasher.js';
import { CloudinaryUserAvatarStorage } from './infrastructure/cloudinary-user-avatar-storage.js';

@Module({
  imports: [TypeOrmModule.forFeature([User]), CloudinaryModule],
  controllers: [UsersController],
  providers: [
    UsersUseCases,
    {
      provide: USERS_REPOSITORY,
      useClass: TypeOrmUsersRepository,
    },
    {
      provide: PASSWORD_HASHER,
      useClass: BcryptPasswordHasher,
    },
    {
      provide: USER_AVATAR_STORAGE,
      useClass: CloudinaryUserAvatarStorage,
    },
  ],
  exports: [UsersUseCases],
})
export class UsersModule {}
