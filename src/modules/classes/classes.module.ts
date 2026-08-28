import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClassesUseCases } from './application/classes.use-cases.js';
import { ClassesController } from './classes.controller.js';
import { Class } from './entities/class.entity.js';
import { ClassMember } from './entities/class-member.entity.js';
import { User } from '../users/entities/user.entity.js';
import { CloudinaryModule } from '../../common/cloudinary/cloudinary.module.js';
import { CLASSES_REPOSITORY } from './domain/classes.repository.js';
import { CLASS_POSTER_STORAGE } from './domain/class-poster-storage.port.js';
import { TypeOrmClassesRepository } from './infrastructure/typeorm-classes.repository.js';
import { CloudinaryClassPosterStorage } from './infrastructure/cloudinary-class-poster-storage.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Class, ClassMember, User]),
    CloudinaryModule,
  ],
  controllers: [ClassesController],
  providers: [
    ClassesUseCases,
    {
      provide: CLASSES_REPOSITORY,
      useClass: TypeOrmClassesRepository,
    },
    {
      provide: CLASS_POSTER_STORAGE,
      useClass: CloudinaryClassPosterStorage,
    },
  ],
})
export class ClassesModule {}
