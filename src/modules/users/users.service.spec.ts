import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { PASSWORD_HASHER } from './domain/password-hasher.port.js';
import { USER_AVATAR_STORAGE } from './domain/user-avatar-storage.port.js';
import { USERS_REPOSITORY } from './domain/users.repository.js';

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: USERS_REPOSITORY,
          useValue: {},
        },
        {
          provide: PASSWORD_HASHER,
          useValue: {},
        },
        {
          provide: USER_AVATAR_STORAGE,
          useValue: {},
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
