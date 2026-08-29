import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { VocabularySentenceReviewStatus } from '../domain/vocabulary.enums.js';
import { VocabularyWord } from './vocabulary-word.entity.js';

@Entity('student_vocabulary_sentences')
export class StudentVocabularySentence {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student: User;

  @ManyToOne(() => VocabularyWord, (word) => word.sentences, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'word_id' })
  word: VocabularyWord;

  @Column({ type: 'text' })
  sentence: string;

  @Column({
    type: 'enum',
    enum: VocabularySentenceReviewStatus,
    default: VocabularySentenceReviewStatus.PENDING,
  })
  status: VocabularySentenceReviewStatus;

  @Column({ type: 'text', nullable: true })
  feedback: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'reviewer_id' })
  reviewer: User | null;

  @Column({ type: 'timestamp', name: 'reviewed_at', nullable: true })
  reviewedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
