import { Injectable } from '@nestjs/common';
import { CloudinaryService } from '../../../common/cloudinary/cloudinary.service.js';
import type { UserAvatarStoragePort } from '../domain/user-avatar-storage.port.js';

@Injectable()
export class CloudinaryUserAvatarStorage implements UserAvatarStoragePort {
  constructor(private readonly cloudinaryService: CloudinaryService) {}

  async uploadAvatar(file: Express.Multer.File): Promise<string> {
    const uploadResult = await this.cloudinaryService.uploadImage(file);
    if (typeof uploadResult.secure_url !== 'string') {
      throw new Error('Cloudinary upload did not return a secure URL');
    }

    return uploadResult.secure_url;
  }
}
