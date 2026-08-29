import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ClassMember } from '../../classes/entities/class-member.entity.js';
import { Class } from '../../classes/entities/class.entity.js';
import { MemberStatus } from '../../classes/domain/member-status.js';
import { User } from '../../users/entities/user.entity.js';
import { VocabularyCategoryClass } from '../entities/vocabulary-category-class.entity.js';
import { VocabularyCategory } from '../entities/vocabulary-category.entity.js';
import { VocabularyWord } from '../entities/vocabulary-word.entity.js';
import { StudentVocabularyProgress } from '../entities/student-vocabulary-progress.entity.js';
import { StudentVocabularySentence } from '../entities/student-vocabulary-sentence.entity.js';
import {
  VocabularyReviewDifficulty,
  VocabularySentenceRequirement,
  VocabularySentenceReviewStatus,
} from '../domain/vocabulary.enums.js';
import {
  CreateVocabularyCategoryInput,
  CreateVocabularyWordInput,
  ImportVocabularyDuplicateMode,
  SaveVocabularyReviewResult,
  SaveVocabularySentenceInput,
  SaveVocabularyProgressInput,
  UpdateVocabularyCategoryInput,
  UpdateVocabularyWordInput,
  VocabularyCategoryRecord,
  VocabularyProgressRecord,
  VocabularyRepositoryPort,
  VocabularySentenceClassInteractionRecord,
  VocabularySentenceInteractionRecord,
  VocabularySentenceSubmissionRecord,
  VocabularyUserRecord,
  VocabularyWordRecord,
} from '../domain/vocabulary.repository.js';

type VocabularySentenceMeta = {
  count: number;
  latestSubmission: VocabularySentenceSubmissionRecord | null;
};

@Injectable()
export class TypeOrmVocabularyRepository implements VocabularyRepositoryPort {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(VocabularyCategory)
    private readonly categoriesRepository: Repository<VocabularyCategory>,
    @InjectRepository(VocabularyWord)
    private readonly wordsRepository: Repository<VocabularyWord>,
    @InjectRepository(VocabularyCategoryClass)
    private readonly categoryClassesRepository: Repository<VocabularyCategoryClass>,
    @InjectRepository(StudentVocabularyProgress)
    private readonly progressRepository: Repository<StudentVocabularyProgress>,
    @InjectRepository(StudentVocabularySentence)
    private readonly sentencesRepository: Repository<StudentVocabularySentence>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Class)
    private readonly classesRepository: Repository<Class>,
  ) {}

  async findUserById(userId: string): Promise<VocabularyUserRecord | null> {
    const user = await this.usersRepository.findOne({ where: { id: userId } });
    return user ? { id: user.id, role: user.role } : null;
  }

  async createCategory(
    input: CreateVocabularyCategoryInput,
  ): Promise<VocabularyCategoryRecord> {
    const teacher = await this.usersRepository.findOne({
      where: { id: input.teacherId },
    });

    if (!teacher) {
      throw new Error('Teacher not found while creating vocabulary category');
    }

    const category = this.categoriesRepository.create({
      name: input.name,
      description: input.description,
      teacher,
    });

    const savedCategory = await this.categoriesRepository.save(category);
    savedCategory.teacher = teacher;
    savedCategory.words = [];
    savedCategory.assignments = [];

    return this.toCategoryRecord(savedCategory);
  }

  async updateCategory(
    teacherId: string,
    categoryId: string,
    input: UpdateVocabularyCategoryInput,
  ): Promise<VocabularyCategoryRecord> {
    const category = await this.categoriesRepository.findOne({
      where: { id: categoryId, teacher: { id: teacherId } },
      relations: {
        teacher: true,
        words: true,
        assignments: { classInfo: true },
      },
    });

    if (!category) {
      throw new Error('Vocabulary category not found while updating');
    }

    if (input.name !== undefined) category.name = input.name;
    if (input.description !== undefined)
      category.description = input.description;

    const savedCategory = await this.categoriesRepository.save(category);
    return this.toCategoryRecord(savedCategory);
  }

  async deleteCategory(teacherId: string, categoryId: string): Promise<void> {
    const category = await this.categoriesRepository.findOne({
      where: { id: categoryId, teacher: { id: teacherId } },
    });

    if (category) {
      await this.categoriesRepository.remove(category);
    }
  }

  async findCategoryForTeacher(
    teacherId: string,
    categoryId: string,
  ): Promise<VocabularyCategoryRecord | null> {
    const category = await this.categoriesRepository.findOne({
      where: { id: categoryId, teacher: { id: teacherId } },
      relations: {
        teacher: true,
        words: true,
        assignments: { classInfo: true },
      },
      order: {
        words: { orderIndex: 'ASC' },
        assignments: { createdAt: 'ASC' },
      },
    });

    return category ? this.toCategoryRecord(category) : null;
  }

  async listCategoriesByTeacher(
    teacherId: string,
  ): Promise<VocabularyCategoryRecord[]> {
    const categories = await this.categoriesRepository.find({
      where: { teacher: { id: teacherId } },
      relations: {
        teacher: true,
        words: true,
        assignments: { classInfo: true },
      },
      order: {
        updatedAt: 'DESC',
        words: { orderIndex: 'ASC' },
      },
    });

    return categories.map((category) => this.toCategoryRecord(category));
  }

  async findOwnedClassIds(
    teacherId: string,
    classIds: string[],
  ): Promise<string[]> {
    if (classIds.length === 0) return [];

    const classes = await this.classesRepository
      .createQueryBuilder('classInfo')
      .innerJoin('classInfo.teacher', 'teacher')
      .where('classInfo.id IN (:...classIds)', { classIds })
      .andWhere('teacher.id = :teacherId', { teacherId })
      .select('classInfo.id', 'id')
      .getRawMany<{ id: string }>();

    return classes.map((classInfo) => classInfo.id);
  }

  async setCategoryClasses(
    categoryId: string,
    classIds: string[],
  ): Promise<VocabularyCategoryRecord> {
    const category = await this.categoriesRepository.findOne({
      where: { id: categoryId },
    });

    if (!category) {
      throw new Error('Vocabulary category not found while assigning classes');
    }

    await this.categoryClassesRepository
      .createQueryBuilder()
      .delete()
      .where('category_id = :categoryId', { categoryId })
      .execute();

    if (classIds.length > 0) {
      const classes = await this.classesRepository
        .createQueryBuilder('classInfo')
        .where('classInfo.id IN (:...classIds)', { classIds })
        .getMany();

      const assignments = classes.map((classInfo) =>
        this.categoryClassesRepository.create({
          category,
          classInfo,
        }),
      );
      await this.categoryClassesRepository.save(assignments);
    }

    const updatedCategory = await this.categoriesRepository.findOneOrFail({
      where: { id: categoryId },
      relations: {
        teacher: true,
        words: true,
        assignments: { classInfo: true },
      },
      order: {
        words: { orderIndex: 'ASC' },
        assignments: { createdAt: 'ASC' },
      },
    });

    return this.toCategoryRecord(updatedCategory);
  }

  async createWord(
    teacherId: string,
    categoryId: string,
    input: CreateVocabularyWordInput,
  ): Promise<VocabularyWordRecord | null> {
    const category = await this.categoriesRepository.findOne({
      where: { id: categoryId, teacher: { id: teacherId } },
      relations: { teacher: true },
    });

    if (!category) return null;

    const word = this.wordsRepository.create({
      ...input,
      category,
    });

    const savedWord = await this.wordsRepository.save(word);
    return this.toWordRecord(savedWord);
  }

  async importWords(
    categoryId: string,
    words: CreateVocabularyWordInput[],
    duplicateMode: ImportVocabularyDuplicateMode,
  ): Promise<VocabularyWordRecord[]> {
    const category = await this.categoriesRepository.findOne({
      where: { id: categoryId },
      relations: { words: true },
    });

    if (!category) {
      throw new Error('Vocabulary category not found while importing words');
    }

    const existingWordsByTerm = new Map(
      (category.words ?? []).map((word) => [
        this.normalizeTerm(word.term),
        word,
      ]),
    );
    const entities = words
      .slice()
      .sort((left, right) => left.orderIndex - right.orderIndex)
      .map((word) => {
        const existingWord = existingWordsByTerm.get(
          this.normalizeTerm(word.term),
        );
        if (duplicateMode === 'overwrite' && existingWord) {
          Object.assign(existingWord, word);
          return existingWord;
        }

        return this.wordsRepository.create({
          ...word,
          category,
        });
      });

    const savedWords = await this.wordsRepository.save(entities);
    return savedWords
      .slice()
      .sort((left, right) => left.orderIndex - right.orderIndex)
      .map((word) => this.toWordRecord(word));
  }

  async updateWord(
    teacherId: string,
    wordId: string,
    input: UpdateVocabularyWordInput,
  ): Promise<VocabularyWordRecord | null> {
    const word = await this.wordsRepository.findOne({
      where: { id: wordId, category: { teacher: { id: teacherId } } },
      relations: { category: { teacher: true } },
    });

    if (!word) return null;

    if (input.orderIndex !== undefined) word.orderIndex = input.orderIndex;
    if (input.term !== undefined) word.term = input.term;
    if (input.wordType !== undefined) word.wordType = input.wordType;
    if (input.phoneticUs !== undefined) word.phoneticUs = input.phoneticUs;
    if (input.phoneticUk !== undefined) word.phoneticUk = input.phoneticUk;
    if (input.audioUsUrl !== undefined) word.audioUsUrl = input.audioUsUrl;
    if (input.audioUkUrl !== undefined) word.audioUkUrl = input.audioUkUrl;
    if (input.meaning !== undefined) word.meaning = input.meaning;
    if (input.example !== undefined) word.example = input.example;
    if (input.exampleMeaning !== undefined)
      word.exampleMeaning = input.exampleMeaning;
    if (input.synonyms !== undefined) word.synonyms = input.synonyms;
    if (input.antonyms !== undefined) word.antonyms = input.antonyms;
    if (input.sentenceRequirement !== undefined) {
      word.sentenceRequirement = input.sentenceRequirement;
    }

    const savedWord = await this.wordsRepository.save(word);
    return this.toWordRecord(savedWord);
  }

  async listStudentCategories(
    studentId: string,
    classId?: string,
  ): Promise<VocabularyCategoryRecord[]> {
    const query = this.categoriesRepository
      .createQueryBuilder('category')
      .leftJoinAndSelect('category.teacher', 'teacher')
      .leftJoinAndSelect('category.words', 'word')
      .leftJoinAndSelect('category.assignments', 'assignment')
      .leftJoinAndSelect('assignment.classInfo', 'classInfo')
      .innerJoin(
        ClassMember,
        'member',
        'member.class_id = classInfo.id AND member.student_id = :studentId AND member.status = :status',
        { studentId, status: MemberStatus.APPROVED },
      )
      .orderBy('category.updatedAt', 'DESC')
      .addOrderBy('word.orderIndex', 'ASC');

    if (classId) {
      query.andWhere('classInfo.id = :classId', { classId });
    }

    const categories = await query.getMany();
    const progressMap = await this.getProgressMapForCategories(
      studentId,
      categories,
    );
    const sentenceMetaMap = await this.getSentenceMetaMapForCategories(
      studentId,
      categories,
    );

    return categories.map((category) =>
      this.toCategoryRecord(category, progressMap, sentenceMetaMap),
    );
  }

  async findCategoryForStudent(
    studentId: string,
    categoryId: string,
  ): Promise<VocabularyCategoryRecord | null> {
    const category = await this.categoriesRepository
      .createQueryBuilder('category')
      .leftJoinAndSelect('category.teacher', 'teacher')
      .leftJoinAndSelect('category.words', 'word')
      .leftJoinAndSelect('category.assignments', 'assignment')
      .leftJoinAndSelect('assignment.classInfo', 'classInfo')
      .innerJoin(
        ClassMember,
        'member',
        'member.class_id = classInfo.id AND member.student_id = :studentId AND member.status = :status',
        { studentId, status: MemberStatus.APPROVED },
      )
      .where('category.id = :categoryId', { categoryId })
      .orderBy('word.orderIndex', 'ASC')
      .getOne();

    if (!category) return null;

    const progressMap = await this.getProgressMapForCategories(studentId, [
      category,
    ]);
    const sentenceMetaMap = await this.getSentenceMetaMapForCategories(
      studentId,
      [category],
    );

    return this.toCategoryRecord(category, progressMap, sentenceMetaMap);
  }

  async findAssignedWordForStudent(
    studentId: string,
    wordId: string,
  ): Promise<VocabularyWordRecord | null> {
    const word = await this.wordsRepository
      .createQueryBuilder('word')
      .innerJoin('word.category', 'category')
      .innerJoin('category.assignments', 'assignment')
      .innerJoin('assignment.classInfo', 'classInfo')
      .innerJoin(
        ClassMember,
        'member',
        'member.class_id = classInfo.id AND member.student_id = :studentId AND member.status = :status',
        { studentId, status: MemberStatus.APPROVED },
      )
      .where('word.id = :wordId', { wordId })
      .getOne();

    return word ? this.toWordRecord(word) : null;
  }

  async findProgress(
    studentId: string,
    wordId: string,
  ): Promise<VocabularyProgressRecord | null> {
    const progress = await this.progressRepository.findOne({
      where: { student: { id: studentId }, word: { id: wordId } },
    });

    return progress ? this.toProgressRecord(progress) : null;
  }

  async saveReview(
    input: SaveVocabularyProgressInput,
    sentence?: SaveVocabularySentenceInput,
  ): Promise<SaveVocabularyReviewResult> {
    return this.dataSource.transaction(async (manager) => {
      const progressRepository = manager.getRepository(
        StudentVocabularyProgress,
      );
      const sentencesRepository = manager.getRepository(
        StudentVocabularySentence,
      );
      const usersRepository = manager.getRepository(User);
      const wordsRepository = manager.getRepository(VocabularyWord);

      const existingProgress = await progressRepository.findOne({
        where: {
          student: { id: input.studentId },
          word: { id: input.wordId },
        },
      });

      const [student, word] = await Promise.all([
        usersRepository.findOneOrFail({ where: { id: input.studentId } }),
        wordsRepository.findOneOrFail({ where: { id: input.wordId } }),
      ]);

      let savedSentence: StudentVocabularySentence | undefined;
      if (sentence) {
        savedSentence = await sentencesRepository.save(
          sentencesRepository.create({
            student,
            word,
            sentence: sentence.sentence,
            status: VocabularySentenceReviewStatus.PENDING,
            feedback: null,
            reviewer: null,
            reviewedAt: null,
          }),
        );
      }

      const progress =
        existingProgress ??
        progressRepository.create({
          student,
          word,
        });

      progress.lastDifficulty = input.difficulty;
      progress.intervalMinutes = input.intervalMinutes;
      progress.reviewCount = input.reviewCount;
      progress.masteryScore = input.masteryScore;
      progress.lastReviewedAt = input.lastReviewedAt;
      progress.nextReviewAt = input.nextReviewAt;

      const savedProgress = await progressRepository.save(progress);

      return {
        progress: this.toProgressRecord(savedProgress),
        sentenceSubmission: savedSentence
          ? this.toSentenceSubmissionRecord(savedSentence)
          : undefined,
      };
    });
  }

  async saveSentenceSubmission(
    input: SaveVocabularySentenceInput,
  ): Promise<VocabularySentenceSubmissionRecord> {
    const [student, word] = await Promise.all([
      this.usersRepository.findOneOrFail({ where: { id: input.studentId } }),
      this.wordsRepository.findOneOrFail({ where: { id: input.wordId } }),
    ]);

    const submission = this.sentencesRepository.create({
      student,
      word,
      sentence: input.sentence,
      status: VocabularySentenceReviewStatus.PENDING,
      feedback: null,
      reviewer: null,
      reviewedAt: null,
    });

    const savedSubmission = await this.sentencesRepository.save(submission);
    savedSubmission.student = student;
    savedSubmission.word = word;

    return this.toSentenceSubmissionRecord(savedSubmission);
  }

  async listStudentSentenceSubmissions(
    studentId: string,
    categoryId: string,
  ): Promise<VocabularySentenceSubmissionRecord[]> {
    const submissions = await this.sentencesRepository
      .createQueryBuilder('submission')
      .innerJoinAndSelect('submission.word', 'word')
      .innerJoin('word.category', 'category')
      .innerJoin('submission.student', 'student')
      .leftJoinAndSelect('submission.reviewer', 'reviewer')
      .where('student.id = :studentId', { studentId })
      .andWhere('category.id = :categoryId', { categoryId })
      .orderBy('word.orderIndex', 'ASC')
      .addOrderBy('submission.createdAt', 'DESC')
      .getMany();

    return submissions.map((submission) =>
      this.toSentenceSubmissionRecord(submission),
    );
  }

  async listTeacherSentenceInteractions(
    teacherId: string,
    categoryId: string,
  ): Promise<VocabularySentenceClassInteractionRecord[]> {
    const assignments = await this.categoryClassesRepository
      .createQueryBuilder('assignment')
      .innerJoinAndSelect('assignment.classInfo', 'classInfo')
      .innerJoin('assignment.category', 'category')
      .innerJoin('category.teacher', 'teacher')
      .where('category.id = :categoryId', { categoryId })
      .andWhere('teacher.id = :teacherId', { teacherId })
      .orderBy('classInfo.name', 'ASC')
      .getMany();

    const members = await this.dataSource
      .getRepository(ClassMember)
      .createQueryBuilder('member')
      .innerJoinAndSelect('member.classInfo', 'classInfo')
      .innerJoinAndSelect('member.student', 'student')
      .innerJoin(
        VocabularyCategoryClass,
        'assignment',
        'assignment.class_id = classInfo.id',
      )
      .innerJoin(
        VocabularyCategory,
        'category',
        'category.id = assignment.category_id',
      )
      .innerJoin('category.teacher', 'teacher')
      .where('category.id = :categoryId', { categoryId })
      .andWhere('teacher.id = :teacherId', { teacherId })
      .andWhere('member.status = :status', { status: MemberStatus.APPROVED })
      .orderBy('classInfo.name', 'ASC')
      .addOrderBy('student.fullName', 'ASC')
      .getMany();

    const words = await this.wordsRepository
      .createQueryBuilder('word')
      .innerJoin('word.category', 'category')
      .innerJoin('category.teacher', 'teacher')
      .where('category.id = :categoryId', { categoryId })
      .andWhere('teacher.id = :teacherId', { teacherId })
      .orderBy('word.orderIndex', 'ASC')
      .getMany();
    const wordIds = words.map((word) => word.id);
    const sentenceRequiredWordIds = new Set(
      words
        .filter(
          (word) =>
            (word.sentenceRequirement ?? VocabularySentenceRequirement.ONCE) !==
            VocabularySentenceRequirement.OFF,
        )
        .map((word) => word.id),
    );

    const progressRows =
      wordIds.length > 0
        ? await this.progressRepository
            .createQueryBuilder('progress')
            .innerJoinAndSelect('progress.student', 'student')
            .innerJoinAndSelect('progress.word', 'word')
            .where('word.id IN (:...wordIds)', { wordIds })
            .getMany()
        : [];

    const submissions = await this.sentencesRepository
      .createQueryBuilder('submission')
      .innerJoinAndSelect('submission.student', 'student')
      .innerJoinAndSelect('submission.word', 'word')
      .innerJoin('word.category', 'category')
      .innerJoin('category.teacher', 'teacher')
      .leftJoinAndSelect('submission.reviewer', 'reviewer')
      .where('category.id = :categoryId', { categoryId })
      .andWhere('teacher.id = :teacherId', { teacherId })
      .orderBy('student.fullName', 'ASC')
      .addOrderBy('word.orderIndex', 'ASC')
      .addOrderBy('submission.createdAt', 'DESC')
      .getMany();

    const learnedWordIdsByStudent = new Map<string, Set<string>>();
    progressRows.forEach((progress) => {
      if (
        progress.lastDifficulty === VocabularyReviewDifficulty.RELEARN ||
        progress.masteryScore <= 0
      ) {
        return;
      }

      const studentId = progress.student.id;
      const learnedWordIds =
        learnedWordIdsByStudent.get(studentId) ?? new Set();
      learnedWordIds.add(progress.word.id);
      learnedWordIdsByStudent.set(studentId, learnedWordIds);
    });

    const submissionsByStudent = new Map<
      string,
      VocabularySentenceSubmissionRecord[]
    >();
    submissions.forEach((submission) => {
      const studentId = submission.student.id;
      const studentSubmissions = submissionsByStudent.get(studentId) ?? [];
      studentSubmissions.push(this.toSentenceSubmissionRecord(submission));
      submissionsByStudent.set(studentId, studentSubmissions);
    });

    const classInteractions = new Map<
      string,
      VocabularySentenceClassInteractionRecord
    >();

    assignments.forEach((assignment) => {
      classInteractions.set(assignment.classInfo.id, {
        classInfo: this.toClassRecord(assignment.classInfo),
        totalStudents: 0,
        totalSentences: 0,
        pendingCount: 0,
        reviewedCount: 0,
        students: [],
      });
    });

    const memberKeys = new Set<string>();
    members.forEach((member) => {
      const classId = member.classInfo.id;
      const memberKey = `${classId}:${member.student.id}`;
      if (memberKeys.has(memberKey)) return;
      memberKeys.add(memberKey);

      const classInteraction =
        classInteractions.get(classId) ??
        ({
          classInfo: this.toClassRecord(member.classInfo),
          totalStudents: 0,
          totalSentences: 0,
          pendingCount: 0,
          reviewedCount: 0,
          students: [],
        } satisfies VocabularySentenceClassInteractionRecord);
      const sentences = submissionsByStudent.get(member.student.id) ?? [];
      const learnedWordIds =
        learnedWordIdsByStudent.get(member.student.id) ?? new Set<string>();
      const submittedSentenceWordIds = new Set(
        sentences
          .map((sentence) => sentence.word?.id)
          .filter(
            (wordId): wordId is string =>
              typeof wordId === 'string' && sentenceRequiredWordIds.has(wordId),
          ),
      );
      const reviewedCount = sentences.filter(
        (submission) =>
          submission.status === VocabularySentenceReviewStatus.REVIEWED,
      ).length;
      const pendingCount = sentences.length - reviewedCount;
      const studiedCount = wordIds.filter((wordId) =>
        learnedWordIds.has(wordId),
      ).length;
      const sentenceSubmittedCount = Array.from(sentenceRequiredWordIds).filter(
        (wordId) => submittedSentenceWordIds.has(wordId),
      ).length;
      const interaction: VocabularySentenceInteractionRecord = {
        student: this.toStudentRecord(member.student),
        studyTotal: wordIds.length,
        studiedCount,
        sentenceTotal: sentenceRequiredWordIds.size,
        sentenceSubmittedCount,
        isCompleted:
          wordIds.length > 0 &&
          studiedCount >= wordIds.length &&
          sentenceSubmittedCount >= sentenceRequiredWordIds.size,
        totalSentences: sentences.length,
        pendingCount,
        reviewedCount,
        sentences,
      };

      classInteraction.totalStudents += 1;
      classInteraction.totalSentences += interaction.totalSentences;
      classInteraction.pendingCount += interaction.pendingCount;
      classInteraction.reviewedCount += interaction.reviewedCount;
      classInteraction.students.push(interaction);
      classInteractions.set(classId, classInteraction);
    });

    return Array.from(classInteractions.values());
  }

  async reviewSentenceSubmission(
    teacherId: string,
    submissionId: string,
    feedback?: string | null,
  ): Promise<VocabularySentenceSubmissionRecord | null> {
    const submission = await this.sentencesRepository
      .createQueryBuilder('submission')
      .innerJoinAndSelect('submission.student', 'student')
      .innerJoinAndSelect('submission.word', 'word')
      .innerJoin('word.category', 'category')
      .innerJoin('category.teacher', 'teacher')
      .where('submission.id = :submissionId', { submissionId })
      .andWhere('teacher.id = :teacherId', { teacherId })
      .getOne();

    if (!submission) return null;

    const reviewer = await this.usersRepository.findOneOrFail({
      where: { id: teacherId },
    });
    submission.status = VocabularySentenceReviewStatus.REVIEWED;
    submission.feedback = feedback ?? null;
    submission.reviewer = reviewer;
    submission.reviewedAt = new Date();

    const savedSubmission = await this.sentencesRepository.save(submission);
    savedSubmission.reviewer = reviewer;

    return this.toSentenceSubmissionRecord(savedSubmission);
  }

  private async getProgressMapForCategories(
    studentId: string,
    categories: VocabularyCategory[],
  ): Promise<Map<string, VocabularyProgressRecord>> {
    const wordIds = categories
      .flatMap((category) => category.words ?? [])
      .map((word) => word.id);

    if (wordIds.length === 0) {
      return new Map();
    }

    const progressItems = await this.progressRepository
      .createQueryBuilder('progress')
      .innerJoin('progress.student', 'student')
      .innerJoinAndSelect('progress.word', 'word')
      .where('student.id = :studentId', { studentId })
      .andWhere('word.id IN (:...wordIds)', { wordIds })
      .getMany();

    return new Map(
      progressItems.map((progress) => [
        progress.word?.id,
        this.toProgressRecord(progress),
      ]),
    );
  }

  private async getSentenceMetaMapForCategories(
    studentId: string,
    categories: VocabularyCategory[],
  ): Promise<Map<string, VocabularySentenceMeta>> {
    const wordIds = categories
      .flatMap((category) => category.words ?? [])
      .map((word) => word.id);

    if (wordIds.length === 0) {
      return new Map();
    }

    const submissions = await this.sentencesRepository
      .createQueryBuilder('submission')
      .innerJoin('submission.student', 'student')
      .innerJoinAndSelect('submission.word', 'word')
      .leftJoinAndSelect('submission.reviewer', 'reviewer')
      .where('student.id = :studentId', { studentId })
      .andWhere('word.id IN (:...wordIds)', { wordIds })
      .orderBy('submission.createdAt', 'DESC')
      .getMany();

    const sentenceMetaMap = new Map<string, VocabularySentenceMeta>();
    submissions.forEach((submission) => {
      const wordId = submission.word.id;
      const currentMeta = sentenceMetaMap.get(wordId) ?? {
        count: 0,
        latestSubmission: null,
      };
      currentMeta.count += 1;
      if (!currentMeta.latestSubmission) {
        currentMeta.latestSubmission =
          this.toSentenceSubmissionRecord(submission);
      }
      sentenceMetaMap.set(wordId, currentMeta);
    });

    return sentenceMetaMap;
  }

  private normalizeTerm(value: string): string {
    return value.trim().toLocaleLowerCase('vi-VN');
  }

  private toCategoryRecord(
    category: VocabularyCategory,
    progressMap?: Map<string, VocabularyProgressRecord>,
    sentenceMetaMap?: Map<string, VocabularySentenceMeta>,
  ): VocabularyCategoryRecord {
    const words = (category.words ?? [])
      .slice()
      .sort((left, right) => left.orderIndex - right.orderIndex)
      .map((word) =>
        this.toWordRecord(
          word,
          progressMap?.get(word.id),
          sentenceMetaMap?.get(word.id),
        ),
      );
    const now = Date.now();
    const dueCount = progressMap
      ? words.filter((word) => {
          const nextReviewAt = word.progress?.nextReviewAt;
          return !nextReviewAt || new Date(nextReviewAt).getTime() <= now;
        }).length
      : undefined;

    return {
      id: category.id,
      name: category.name,
      description: category.description,
      teacher: category.teacher
        ? {
            id: category.teacher.id,
            fullName: category.teacher.fullName,
            email: category.teacher.email,
          }
        : undefined,
      classes: (category.assignments ?? [])
        .filter((assignment) => assignment.classInfo)
        .map((assignment) => this.toClassRecord(assignment.classInfo)),
      words,
      wordCount: words.length,
      dueCount,
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
    };
  }

  private toClassRecord(classInfo: Class) {
    return {
      id: classInfo.id,
      name: classInfo.name,
    };
  }

  private toWordRecord(
    word: VocabularyWord,
    progress?: VocabularyProgressRecord | null,
    sentenceMeta?: VocabularySentenceMeta,
  ): VocabularyWordRecord {
    return {
      id: word.id,
      orderIndex: word.orderIndex,
      term: word.term,
      wordType: word.wordType,
      phoneticUs: word.phoneticUs,
      phoneticUk: word.phoneticUk,
      audioUsUrl: word.audioUsUrl,
      audioUkUrl: word.audioUkUrl,
      meaning: word.meaning,
      example: word.example,
      exampleMeaning: word.exampleMeaning,
      synonyms: word.synonyms,
      antonyms: word.antonyms,
      sentenceRequirement:
        word.sentenceRequirement ?? VocabularySentenceRequirement.ONCE,
      sentenceSubmissionCount: sentenceMeta?.count,
      latestSentenceSubmission: sentenceMeta?.latestSubmission ?? null,
      progress,
    };
  }

  private toProgressRecord(
    progress: StudentVocabularyProgress,
  ): VocabularyProgressRecord {
    return {
      id: progress.id,
      lastDifficulty: progress.lastDifficulty,
      intervalMinutes: progress.intervalMinutes,
      reviewCount: progress.reviewCount,
      masteryScore: progress.masteryScore,
      lastReviewedAt: progress.lastReviewedAt,
      nextReviewAt: progress.nextReviewAt,
    };
  }

  private toSentenceSubmissionRecord(
    submission: StudentVocabularySentence,
  ): VocabularySentenceSubmissionRecord {
    return {
      id: submission.id,
      sentence: submission.sentence,
      status: submission.status,
      feedback: submission.feedback,
      createdAt: submission.createdAt,
      updatedAt: submission.updatedAt,
      reviewedAt: submission.reviewedAt,
      reviewer: submission.reviewer
        ? {
            id: submission.reviewer.id,
            fullName: submission.reviewer.fullName,
            email: submission.reviewer.email,
          }
        : null,
      word: submission.word
        ? {
            id: submission.word.id,
            orderIndex: submission.word.orderIndex,
            term: submission.word.term,
            meaning: submission.word.meaning,
          }
        : undefined,
      student: submission.student
        ? this.toStudentRecord(submission.student)
        : undefined,
    };
  }

  private toStudentRecord(student: User) {
    return {
      id: student.id,
      fullName: student.fullName,
      email: student.email,
      avatar: student.avatar,
    };
  }
}
