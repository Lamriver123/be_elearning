import { Test, TestingModule } from '@nestjs/testing';
import { EXAMS_REPOSITORY } from './domain/exams.repository.js';
import { ExamsService } from './exams.service';

describe('ExamsService', () => {
  let service: ExamsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExamsService,
        {
          provide: EXAMS_REPOSITORY,
          useValue: {},
        },
      ],
    }).compile();

    service = module.get<ExamsService>(ExamsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
