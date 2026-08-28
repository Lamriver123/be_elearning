export const CLASS_POSTER_STORAGE = Symbol('CLASS_POSTER_STORAGE');

export interface ClassPosterStoragePort {
  uploadPoster(file: Express.Multer.File): Promise<string>;
}
