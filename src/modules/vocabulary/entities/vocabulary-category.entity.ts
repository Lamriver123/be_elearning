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
import { User } from '../../users/entities/user.entity.js';
import { VocabularyCategoryClass } from './vocabulary-category-class.entity.js';
import { VocabularyWord } from './vocabulary-word.entity.js';

@Entity('vocabulary_categories')
export class VocabularyCategory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'teacher_id' })
  teacher: User;

  @OneToMany(() => VocabularyWord, (word) => word.category)
  words: VocabularyWord[];

  @OneToMany(() => VocabularyCategoryClass, (assignment) => assignment.category)
  assignments: VocabularyCategoryClass[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
