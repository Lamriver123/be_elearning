import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { ExamClass } from './exam-class.entity.js';

@Entity('student_exam_attempts')
export class StudentExamAttempt {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student: User;

  @ManyToOne(() => ExamClass, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'exam_class_id' })
  examClass: ExamClass;

  @Column({ type: 'timestamp' })
  startTime: Date;

  @Column({ type: 'boolean', default: false })
  isSubmitted: boolean;

  @Column({ type: 'jsonb', nullable: true })
  autoSavedAnswers: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
