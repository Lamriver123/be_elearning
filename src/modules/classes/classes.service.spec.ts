import { Test, TestingModule } from '@nestjs/testing';
import { ClassesService } from './classes.service';
import { CLASS_POSTER_STORAGE } from './domain/class-poster-storage.port.js';
import { CLASSES_REPOSITORY } from './domain/classes.repository.js';

describe('ClassesService', () => {
  let service: ClassesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClassesService,
        {
          provide: CLASSES_REPOSITORY,
          useValue: {},
        },
        {
          provide: CLASS_POSTER_STORAGE,
          useValue: {},
        },
      ],
    }).compile();

    service = module.get<ClassesService>(ClassesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
