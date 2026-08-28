export const USER_AVATAR_STORAGE = Symbol('USER_AVATAR_STORAGE');

export interface UserAvatarStoragePort {
  uploadAvatar(file: Express.Multer.File): Promise<string>;
}
