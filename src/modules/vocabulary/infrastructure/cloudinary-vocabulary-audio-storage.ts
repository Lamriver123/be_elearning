import { Injectable } from '@nestjs/common';
import { CloudinaryService } from '../../../common/cloudinary/cloudinary.service.js';
import type { VocabularyAudioStoragePort } from '../domain/vocabulary-audio-storage.port.js';

@Injectable()
export class CloudinaryVocabularyAudioStorage implements VocabularyAudioStoragePort {
  constructor(private readonly cloudinaryService: CloudinaryService) {}

  async uploadAudio(file: Express.Multer.File): Promise<string> {
    const uploadResult = await this.cloudinaryService.uploadFile(
      file,
      'e-learning/vocabulary/audio',
      'video',
    );

    if (typeof uploadResult.secure_url !== 'string') {
      throw new Error('Cloudinary upload did not return a secure URL');
    }

    return uploadResult.secure_url;
  }
}
