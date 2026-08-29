import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { VocabularyReviewDifficulty } from '../domain/vocabulary.enums.js';
import { VocabularyWord } from './vocabulary-word.entity.js';

@Entity('student_vocabulary_progress')
@Unique(['student', 'word'])
export class StudentVocabularyProgress {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student: User;

  @ManyToOne(() => VocabularyWord, (word) => word.progress, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'word_id' })
  word: VocabularyWord;

  @Column({
    type: 'enum',
    enum: VocabularyReviewDifficulty,
    nullable: true,
  })
  lastDifficulty: VocabularyReviewDifficulty | null;

  @Column({ type: 'int', default: 0 })
  intervalMinutes: number;

  @Column({ type: 'int', default: 0 })
  reviewCount: number;

  @Column({ type: 'int', default: 0 })
  masteryScore: number;

  @Column({ type: 'timestamp', nullable: true })
  lastReviewedAt: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  nextReviewAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
