import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AUTH_CONSTANTS } from '../../../common/constants/auth.constants.js';
import { AUTH_MESSAGES } from '../../../common/constants/messages.constants.js';
import { Gender, Role } from '../../users/domain/user.enums.js';
import { AUTH_PASSWORD_HASHER } from '../domain/auth-password-hasher.port.js';
import type { AuthPasswordHasherPort } from '../domain/auth-password-hasher.port.js';
import { AUTH_TOKEN_SERVICE } from '../domain/auth-token.port.js';
import type { AuthTokenPort } from '../domain/auth-token.port.js';
import {
  AUTH_USERS_REPOSITORY,
  AuthUserRecord,
} from '../domain/auth-users.repository.js';
import type {
  AuthUsersRepositoryPort,
  CreatePendingUserInput,
} from '../domain/auth-users.repository.js';
import { OTP_MAILER } from '../domain/otp-mailer.port.js';
import type { OtpMailerPort } from '../domain/otp-mailer.port.js';

type RegisterInput = {
  userName: string;
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  dateOfBirth?: string | Date;
  gender?: Gender;
  address?: string;
  avatar?: string;
  role: Role;
};

type LoginInput = {
  email: string;
  password: string;
};

type VerifyOtpInput = {
  email: string;
  otp: string;
};

type ResendOtpInput = {
  email: string;
};

type ForgotPasswordInput = {
  email: string;
};

type ResetPasswordInput = {
  email: string;
  otp: string;
  newPassword: string;
};

@Injectable()
export class AuthUseCases {
  private readonly logger = new Logger(AuthUseCases.name);

  constructor(
    @Inject(AUTH_USERS_REPOSITORY)
    private readonly usersRepository: AuthUsersRepositoryPort,
    @Inject(AUTH_PASSWORD_HASHER)
    private readonly passwordHasher: AuthPasswordHasherPort,
    @Inject(AUTH_TOKEN_SERVICE)
    private readonly tokenService: AuthTokenPort,
    @Inject(OTP_MAILER)
    private readonly otpMailer: OtpMailerPort,
  ) {}

  async register(registerInput: RegisterInput) {
    const { userName, email, password, ...rest } = registerInput;

    const existingUserName =
      await this.usersRepository.findByUserName(userName);
    if (existingUserName) {
      throw new ConflictException(AUTH_MESSAGES.USERNAME_EXISTS);
    }

    const existingEmail = await this.usersRepository.findByEmail(email);
    if (existingEmail) {
      throw new ConflictException(AUTH_MESSAGES.EMAIL_EXISTS);
    }

    const hashedPassword = await this.passwordHasher.hash(password);
    const otp = this.generateOtp();
    const otpExpiry = this.createOtpExpiry();

    const createUserInput: CreatePendingUserInput = {
      userName,
      email,
      password: hashedPassword,
      otp,
      otpExpiry,
      isActive: false,
      ...rest,
    };

    const user = await this.usersRepository.createPendingUser(createUserInput);
    await this.otpMailer.sendOtpEmail(email, otp, user.fullName);

    this.logger.log(`User registered: ${email}`);

    return {
      message: AUTH_MESSAGES.REGISTER_SUCCESS,
      email: user.email,
    };
  }

  async verifyOtp(verifyOtpInput: VerifyOtpInput) {
    const { email, otp } = verifyOtpInput;
    const user = await this.usersRepository.findByEmailForOtp(email);

    if (!user) {
      throw new NotFoundException(AUTH_MESSAGES.EMAIL_NOT_FOUND);
    }

    if (user.isActive) {
      throw new BadRequestException(AUTH_MESSAGES.ACCOUNT_ACTIVE);
    }

    this.assertValidOtp(user, otp);

    await this.usersRepository.activateUserAndClearOtp(user.id);
    this.logger.log(`User verified: ${email}`);

    return { message: AUTH_MESSAGES.VERIFY_SUCCESS };
  }

  async resendOtp(resendOtpInput: ResendOtpInput) {
    const { email } = resendOtpInput;
    const user = await this.usersRepository.findByEmailForOtp(email);

    if (!user) {
      throw new NotFoundException(AUTH_MESSAGES.EMAIL_NOT_FOUND);
    }

    if (user.isActive) {
      throw new BadRequestException(AUTH_MESSAGES.ACCOUNT_ACTIVE);
    }

    const otp = this.generateOtp();
    const otpExpiry = this.createOtpExpiry();

    await this.usersRepository.updateOtp(user.id, otp, otpExpiry);
    await this.otpMailer.sendOtpEmail(email, otp, user.fullName);

    this.logger.log(`OTP resent to: ${email}`);

    return { message: AUTH_MESSAGES.RESEND_OTP_SUCCESS };
  }

  async login(loginInput: LoginInput) {
    const { email, password } = loginInput;
    const user = await this.usersRepository.findByEmailForLogin(email);

    if (!user?.password) {
      throw new UnauthorizedException(AUTH_MESSAGES.INVALID_CREDENTIALS);
    }

    const isPasswordValid = await this.passwordHasher.compare(
      password,
      user.password,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException(AUTH_MESSAGES.INVALID_CREDENTIALS);
    }

    if (!user.isActive) {
      throw new UnauthorizedException(AUTH_MESSAGES.ACCOUNT_INACTIVE);
    }

    const tokens = await this.tokenService.generateTokens(user);
    const hashedRefreshToken = await this.passwordHasher.hash(
      tokens.refreshToken,
    );
    await this.usersRepository.updateHashedRefreshToken(
      user.id,
      hashedRefreshToken,
    );

    this.logger.log(`User logged in: ${email}`);

    return {
      message: AUTH_MESSAGES.LOGIN_SUCCESS,
      user: this.toPublicUser(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async refreshTokens(refreshToken: string) {
    try {
      const payload = await this.tokenService.verifyRefreshToken(refreshToken);
      const user = await this.usersRepository.findByIdForRefresh(payload.sub);

      if (!user?.hashedRefreshToken) {
        throw new UnauthorizedException(AUTH_MESSAGES.INVALID_REFRESH_TOKEN);
      }

      const isRefreshTokenValid = await this.passwordHasher.compare(
        refreshToken,
        user.hashedRefreshToken,
      );

      if (!isRefreshTokenValid) {
        throw new UnauthorizedException(AUTH_MESSAGES.INVALID_REFRESH_TOKEN);
      }

      const tokens = await this.tokenService.generateTokens(user);
      const newHashedRefreshToken = await this.passwordHasher.hash(
        tokens.refreshToken,
      );
      await this.usersRepository.updateHashedRefreshToken(
        user.id,
        newHashedRefreshToken,
      );

      return {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      };
    } catch {
      throw new UnauthorizedException(AUTH_MESSAGES.REFRESH_EXPIRED);
    }
  }

  async logout(userId: string) {
    await this.usersRepository.clearRefreshToken(userId);

    return { message: AUTH_MESSAGES.LOGOUT_SUCCESS };
  }

  async forgotPassword(forgotPasswordInput: ForgotPasswordInput) {
    const { email } = forgotPasswordInput;
    const user = await this.usersRepository.findByEmailForPasswordReset(email);

    if (!user) {
      throw new NotFoundException(AUTH_MESSAGES.EMAIL_NOT_FOUND_FORGOT);
    }

    if (!user.isActive) {
      throw new BadRequestException(AUTH_MESSAGES.ACCOUNT_INACTIVE_FORGOT);
    }

    const otp = this.generateOtp();
    const otpExpiry = this.createOtpExpiry();

    await this.usersRepository.updateOtp(user.id, otp, otpExpiry);
    await this.otpMailer.sendOtpEmail(email, otp, user.fullName);

    this.logger.log(`Forgot password OTP sent to: ${email}`);

    return { message: AUTH_MESSAGES.FORGOT_PASSWORD_SUCCESS };
  }

  async resetPassword(resetPasswordInput: ResetPasswordInput) {
    const { email, otp, newPassword } = resetPasswordInput;
    const user = await this.usersRepository.findByEmailForPasswordReset(email);

    if (!user) {
      throw new NotFoundException(AUTH_MESSAGES.EMAIL_NOT_FOUND);
    }

    this.assertValidResetOtp(user, otp);

    const hashedPassword = await this.passwordHasher.hash(newPassword);
    await this.usersRepository.updatePasswordAndClearOtp(
      user.id,
      hashedPassword,
    );

    this.logger.log(`Password reset for: ${email}`);

    return { message: AUTH_MESSAGES.RESET_SUCCESS };
  }

  async getProfile(userId: string) {
    const user = await this.usersRepository.findById(userId);

    if (!user) {
      throw new NotFoundException(AUTH_MESSAGES.USER_NOT_FOUND);
    }

    return user;
  }

  private assertValidOtp(user: AuthUserRecord, otp: string) {
    if (!user.otp || !user.otpExpiry) {
      throw new BadRequestException(AUTH_MESSAGES.OTP_MISSING);
    }

    if (new Date() > user.otpExpiry) {
      throw new BadRequestException(AUTH_MESSAGES.OTP_EXPIRED);
    }

    if (user.otp !== otp) {
      throw new BadRequestException(AUTH_MESSAGES.OTP_INCORRECT);
    }
  }

  private assertValidResetOtp(user: AuthUserRecord, otp: string) {
    if (!user.otp || !user.otpExpiry) {
      throw new BadRequestException(AUTH_MESSAGES.NO_RESET_REQUEST);
    }

    if (new Date() > user.otpExpiry) {
      throw new BadRequestException(AUTH_MESSAGES.OTP_EXPIRED);
    }

    if (user.otp !== otp) {
      throw new BadRequestException(AUTH_MESSAGES.OTP_INCORRECT);
    }
  }

  private generateOtp(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  private createOtpExpiry(): Date {
    return new Date(Date.now() + AUTH_CONSTANTS.OTP_EXPIRY_MS);
  }

  private toPublicUser(user: AuthUserRecord) {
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
