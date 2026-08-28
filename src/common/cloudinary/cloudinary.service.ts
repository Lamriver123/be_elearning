import { Injectable } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import type { UploadApiErrorResponse, UploadApiResponse } from 'cloudinary';
import { Readable } from 'node:stream';

@Injectable()
export class CloudinaryService {
  private toUploadError(error: UploadApiErrorResponse): Error {
    return new Error(error.message || 'Cloudinary upload failed');
  }

  async uploadImage(
    file: Express.Multer.File,
    folder: string = 'e-learning/classes',
  ): Promise<UploadApiResponse | UploadApiErrorResponse> {
    return this.uploadFile(file, folder, 'image');
  }

  async uploadFile(
    file: Express.Multer.File,
    folder: string = 'e-learning/general',
    resourceType: 'auto' | 'image' | 'video' | 'raw' = 'auto',
  ): Promise<UploadApiResponse | UploadApiErrorResponse> {
    return new Promise((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream(
        { folder, resource_type: resourceType },
        (error, result) => {
          if (error) return reject(this.toUploadError(error));
          if (result) resolve(result);
          else reject(new Error('Upload failed without returning error'));
        },
      );

      Readable.from(file.buffer).pipe(upload);
    });
  }
}
