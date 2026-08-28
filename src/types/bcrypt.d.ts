declare module 'bcrypt' {
  export function compare(plainText: string, hash: string): Promise<boolean>;
  export function hash(
    plainText: string,
    saltOrRounds: string | number,
  ): Promise<string>;
  export function genSalt(rounds?: number): Promise<string>;
}
