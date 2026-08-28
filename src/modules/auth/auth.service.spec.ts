import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { AUTH_PASSWORD_HASHER } from './domain/auth-password-hasher.port.js';
import { AUTH_TOKEN_SERVICE } from './domain/auth-token.port.js';
import { AUTH_USERS_REPOSITORY } from './domain/auth-users.repository.js';
import { OTP_MAILER } from './domain/otp-mailer.port.js';

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: AUTH_USERS_REPOSITORY,
          useValue: {},
        },
        {
          provide: AUTH_PASSWORD_HASHER,
          useValue: {},
        },
        {
          provide: AUTH_TOKEN_SERVICE,
          useValue: {},
        },
        {
          provide: OTP_MAILER,
          useValue: {},
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
