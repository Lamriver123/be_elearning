import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { VocabularyCategory } from './vocabulary-category.entity.js';
import { StudentVocabularyProgress } from './student-vocabulary-progress.entity.js';
import { VocabularySentenceRequirement } from '../domain/vocabulary.enums.js';
import { StudentVocabularySentence } from './student-vocabulary-sentence.entity.js';

@Entity('vocabulary_words')
export class VocabularyWord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => VocabularyCategory, (category) => category.words, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'category_id' })
  category: VocabularyCategory;

  @Column({ type: 'int' })
  orderIndex: number;

  @Column()
  term: string;

  @Column()
  wordType: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  phoneticUs: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  phoneticUk: string | null;

  @Column({ type: 'text', nullable: true })
  audioUsUrl: string | null;

  @Column({ type: 'text', nullable: true })
  audioUkUrl: string | null;

  @Column({ type: 'text' })
  meaning: string;

  @Column({ type: 'text', nullable: true })
  example: string | null;

  @Column({ type: 'text', nullable: true })
  exampleMeaning: string | null;

  @Column({ type: 'text', nullable: true })
  synonyms: string | null;

  @Column({ type: 'text', nullable: true })
  antonyms: string | null;

  @Column({
    type: 'enum',
    enum: VocabularySentenceRequirement,
    name: 'sentence_requirement',
    default: VocabularySentenceRequirement.ONCE,
  })
  sentenceRequirement: VocabularySentenceRequirement;

  @OneToMany(() => StudentVocabularyProgress, (progress) => progress.word)
  progress: StudentVocabularyProgress[];

  @OneToMany(() => StudentVocabularySentence, (sentence) => sentence.word)
  sentences: StudentVocabularySentence[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
