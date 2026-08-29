import {
  VocabularyReviewDifficulty,
  VocabularySentenceRequirement,
  VocabularySentenceReviewStatus,
} from './vocabulary.enums.js';

export const VOCABULARY_REPOSITORY = Symbol('VOCABULARY_REPOSITORY');

export type VocabularyClassRecord = {
  id: string;
  name: string;
};

export type VocabularyTeacherRecord = {
  id: string;
  fullName: string;
  email: string;
};

export type VocabularyUserRecord = {
  id: string;
  role: string;
};

export type VocabularyStudentRecord = {
  id: string;
  fullName: string;
  email: string;
  avatar?: string | null;
};

export type VocabularyProgressRecord = {
  id: string;
  lastDifficulty: VocabularyReviewDifficulty | null;
  intervalMinutes: number;
  reviewCount: number;
  masteryScore: number;
  lastReviewedAt: Date | null;
  nextReviewAt: Date | null;
};

export type VocabularyWordRecord = {
  id: string;
  orderIndex: number;
  term: string;
  wordType: string;
  phoneticUs?: string | null;
  phoneticUk?: string | null;
  audioUsUrl?: string | null;
  audioUkUrl?: string | null;
  meaning: string;
  example?: string | null;
  exampleMeaning?: string | null;
  synonyms?: string | null;
  antonyms?: string | null;
  sentenceRequirement: VocabularySentenceRequirement;
  sentenceSubmissionCount?: number;
  latestSentenceSubmission?: VocabularySentenceSubmissionRecord | null;
  progress?: VocabularyProgressRecord | null;
};

export type VocabularyCategoryRecord = {
  id: string;
  name: string;
  description?: string | null;
  teacher?: VocabularyTeacherRecord;
  classes: VocabularyClassRecord[];
  words?: VocabularyWordRecord[];
  wordCount: number;
  dueCount?: number;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateVocabularyCategoryInput = {
  name: string;
  description?: string;
  teacherId: string;
};

export type UpdateVocabularyCategoryInput = {
  name?: string;
  description?: string;
};

export type CreateVocabularyWordInput = {
  orderIndex: number;
  term: string;
  wordType: string;
  phoneticUs?: string | null;
  phoneticUk?: string | null;
  audioUsUrl?: string | null;
  audioUkUrl?: string | null;
  meaning: string;
  example?: string | null;
  exampleMeaning?: string | null;
  synonyms?: string | null;
  antonyms?: string | null;
  sentenceRequirement: VocabularySentenceRequirement;
};

export type UpdateVocabularyWordInput = Partial<CreateVocabularyWordInput>;

export type ImportVocabularyDuplicateMode = 'append' | 'overwrite';

export type SaveVocabularyProgressInput = {
  studentId: string;
  wordId: string;
  difficulty: VocabularyReviewDifficulty;
  intervalMinutes: number;
  reviewCount: number;
  masteryScore: number;
  lastReviewedAt: Date;
  nextReviewAt: Date;
};

export type SaveVocabularySentenceInput = {
  studentId: string;
  wordId: string;
  sentence: string;
};

export type SaveVocabularyReviewResult = {
  progress: VocabularyProgressRecord;
  sentenceSubmission?: VocabularySentenceSubmissionRecord;
};

export type VocabularySentenceSubmissionRecord = {
  id: string;
  sentence: string;
  status: VocabularySentenceReviewStatus;
  feedback?: string | null;
  createdAt: Date;
  updatedAt: Date;
  reviewedAt?: Date | null;
  reviewer?: VocabularyTeacherRecord | null;
  word?: {
    id: string;
    orderIndex: number;
    term: string;
    meaning: string;
  };
  student?: VocabularyStudentRecord;
};

export type VocabularySentenceInteractionRecord = {
  student: VocabularyStudentRecord;
  studyTotal: number;
  studiedCount: number;
  sentenceTotal: number;
  sentenceSubmittedCount: number;
  isCompleted: boolean;
  totalSentences: number;
  pendingCount: number;
  reviewedCount: number;
  sentences: VocabularySentenceSubmissionRecord[];
};

export type VocabularySentenceClassInteractionRecord = {
  classInfo: VocabularyClassRecord;
  totalStudents: number;
  totalSentences: number;
  pendingCount: number;
  reviewedCount: number;
  students: VocabularySentenceInteractionRecord[];
};

export interface VocabularyRepositoryPort {
  findUserById(userId: string): Promise<VocabularyUserRecord | null>;
  createCategory(
    input: CreateVocabularyCategoryInput,
  ): Promise<VocabularyCategoryRecord>;
  updateCategory(
    teacherId: string,
    categoryId: string,
    input: UpdateVocabularyCategoryInput,
  ): Promise<VocabularyCategoryRecord>;
  deleteCategory(teacherId: string, categoryId: string): Promise<void>;
  findCategoryForTeacher(
    teacherId: string,
    categoryId: string,
  ): Promise<VocabularyCategoryRecord | null>;
  listCategoriesByTeacher(
    teacherId: string,
  ): Promise<VocabularyCategoryRecord[]>;
  findOwnedClassIds(teacherId: string, classIds: string[]): Promise<string[]>;
  setCategoryClasses(
    categoryId: string,
    classIds: string[],
  ): Promise<VocabularyCategoryRecord>;
  createWord(
    teacherId: string,
    categoryId: string,
    input: CreateVocabularyWordInput,
  ): Promise<VocabularyWordRecord | null>;
  importWords(
    categoryId: string,
    words: CreateVocabularyWordInput[],
    duplicateMode: ImportVocabularyDuplicateMode,
  ): Promise<VocabularyWordRecord[]>;
  updateWord(
    teacherId: string,
    wordId: string,
    input: UpdateVocabularyWordInput,
  ): Promise<VocabularyWordRecord | null>;
  listStudentCategories(
    studentId: string,
    classId?: string,
  ): Promise<VocabularyCategoryRecord[]>;
  findCategoryForStudent(
    studentId: string,
    categoryId: string,
  ): Promise<VocabularyCategoryRecord | null>;
  findAssignedWordForStudent(
    studentId: string,
    wordId: string,
  ): Promise<VocabularyWordRecord | null>;
  findProgress(
    studentId: string,
    wordId: string,
  ): Promise<VocabularyProgressRecord | null>;
  saveReview(
    input: SaveVocabularyProgressInput,
    sentence?: SaveVocabularySentenceInput,
  ): Promise<SaveVocabularyReviewResult>;
  saveSentenceSubmission(
    input: SaveVocabularySentenceInput,
  ): Promise<VocabularySentenceSubmissionRecord>;
  listStudentSentenceSubmissions(
    studentId: string,
    categoryId: string,
  ): Promise<VocabularySentenceSubmissionRecord[]>;
  listTeacherSentenceInteractions(
    teacherId: string,
    categoryId: string,
  ): Promise<VocabularySentenceClassInteractionRecord[]>;
  reviewSentenceSubmission(
    teacherId: string,
    submissionId: string,
    feedback?: string | null,
  ): Promise<VocabularySentenceSubmissionRecord | null>;
}
