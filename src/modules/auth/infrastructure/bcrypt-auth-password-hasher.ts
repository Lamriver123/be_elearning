import { Injectable } from '@nestjs/common';
import { compare, hash } from 'bcrypt';
import { AUTH_CONSTANTS } from '../../../common/constants/auth.constants.js';
import type { AuthPasswordHasherPort } from '../domain/auth-password-hasher.port.js';

@Injectable()
export class BcryptAuthPasswordHasher implements AuthPasswordHasherPort {
  compare(plainText: string, hash: string): Promise<boolean> {
    return compare(plainText, hash);
  }

  hash(plainText: string): Promise<string> {
    return hash(plainText, AUTH_CONSTANTS.BCRYPT_SALT_ROUNDS);
  }
}
