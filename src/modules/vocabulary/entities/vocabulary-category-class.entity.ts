import {
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Class } from '../../classes/entities/class.entity.js';
import { VocabularyCategory } from './vocabulary-category.entity.js';

@Entity('vocabulary_category_classes')
@Unique(['category', 'classInfo'])
export class VocabularyCategoryClass {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => VocabularyCategory, (category) => category.assignments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'category_id' })
  category: VocabularyCategory;

  @ManyToOne(() => Class, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'class_id' })
  classInfo: Class;

  @CreateDateColumn()
  createdAt: Date;
}
