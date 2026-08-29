export const VOCABULARY_AUDIO_STORAGE = Symbol('VOCABULARY_AUDIO_STORAGE');

export interface VocabularyAudioStoragePort {
  uploadAudio(file: Express.Multer.File): Promise<string>;
}
