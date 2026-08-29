import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CloudinaryModule } from '../../common/cloudinary/cloudinary.module.js';
import { ClassMember } from '../classes/entities/class-member.entity.js';
import { Class } from '../classes/entities/class.entity.js';
import { User } from '../users/entities/user.entity.js';
import { VocabularyUseCases } from './application/vocabulary.use-cases.js';
import { VOCABULARY_AUDIO_STORAGE } from './domain/vocabulary-audio-storage.port.js';
import { VOCABULARY_REPOSITORY } from './domain/vocabulary.repository.js';
import { StudentVocabularyProgress } from './entities/student-vocabulary-progress.entity.js';
import { StudentVocabularySentence } from './entities/student-vocabulary-sentence.entity.js';
import { VocabularyCategoryClass } from './entities/vocabulary-category-class.entity.js';
import { VocabularyCategory } from './entities/vocabulary-category.entity.js';
import { VocabularyWord } from './entities/vocabulary-word.entity.js';
import { CloudinaryVocabularyAudioStorage } from './infrastructure/cloudinary-vocabulary-audio-storage.js';
import { TypeOrmVocabularyRepository } from './infrastructure/typeorm-vocabulary.repository.js';
import { VocabularyController } from './vocabulary.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      VocabularyCategory,
      VocabularyWord,
      VocabularyCategoryClass,
      StudentVocabularyProgress,
      StudentVocabularySentence,
      User,
      Class,
      ClassMember,
    ]),
    CloudinaryModule,
  ],
  controllers: [VocabularyController],
  providers: [
    VocabularyUseCases,
    {
      provide: VOCABULARY_REPOSITORY,
      useClass: TypeOrmVocabularyRepository,
    },
    {
      provide: VOCABULARY_AUDIO_STORAGE,
      useClass: CloudinaryVocabularyAudioStorage,
    },
  ],
  exports: [VocabularyUseCases],
})
export class VocabularyModule {}
