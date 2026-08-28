export const AUTH_PASSWORD_HASHER = Symbol('AUTH_PASSWORD_HASHER');

export interface AuthPasswordHasherPort {
  compare(plainText: string, hash: string): Promise<boolean>;
  hash(plainText: string): Promise<string>;
}
