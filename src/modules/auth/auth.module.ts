import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthUseCases } from './application/auth.use-cases.js';
import { AuthController } from './auth.controller.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { User } from '../users/entities/user.entity.js';
import { EmailModule } from '../../common/email/email.module.js';
import { AUTH_USERS_REPOSITORY } from './domain/auth-users.repository.js';
import { AUTH_PASSWORD_HASHER } from './domain/auth-password-hasher.port.js';
import { AUTH_TOKEN_SERVICE } from './domain/auth-token.port.js';
import { OTP_MAILER } from './domain/otp-mailer.port.js';
import { TypeOrmAuthUsersRepository } from './infrastructure/typeorm-auth-users.repository.js';
import { BcryptAuthPasswordHasher } from './infrastructure/bcrypt-auth-password-hasher.js';
import { JwtAuthTokenService } from './infrastructure/jwt-auth-token.service.js';
import { EmailOtpMailer } from './infrastructure/email-otp-mailer.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([User]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: configService.get<string>(
            'JWT_EXPIRATION',
            '24h',
          ) as never,
        },
      }),
    }),
    EmailModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthUseCases,
    JwtStrategy,
    JwtAuthGuard,
    {
      provide: AUTH_USERS_REPOSITORY,
      useClass: TypeOrmAuthUsersRepository,
    },
    {
      provide: AUTH_PASSWORD_HASHER,
      useClass: BcryptAuthPasswordHasher,
    },
    {
      provide: AUTH_TOKEN_SERVICE,
      useClass: JwtAuthTokenService,
    },
    {
      provide: OTP_MAILER,
      useClass: EmailOtpMailer,
    },
  ],
  exports: [JwtAuthGuard, JwtStrategy],
})
export class AuthModule {}
