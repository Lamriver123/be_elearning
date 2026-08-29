import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { Role } from '../../users/domain/user.enums.js';
import { CreateVocabularyCategoryDto } from '../dto/create-vocabulary-category.dto.js';
import { CreateVocabularyWordDto } from '../dto/create-vocabulary-word.dto.js';
import { UpdateVocabularyCategoryDto } from '../dto/update-vocabulary-category.dto.js';
import { UpdateVocabularyWordDto } from '../dto/update-vocabulary-word.dto.js';
import {
  VocabularyReviewDifficulty,
  VocabularySentenceRequirement,
} from '../domain/vocabulary.enums.js';
import { VOCABULARY_AUDIO_STORAGE } from '../domain/vocabulary-audio-storage.port.js';
import type { VocabularyAudioStoragePort } from '../domain/vocabulary-audio-storage.port.js';
import { VOCABULARY_REPOSITORY } from '../domain/vocabulary.repository.js';
import type {
  CreateVocabularyWordInput,
  ImportVocabularyDuplicateMode,
  UpdateVocabularyWordInput,
  VocabularyProgressRecord,
  VocabularyRepositoryPort,
} from '../domain/vocabulary.repository.js';

type ParsedVocabularyImport = {
  words: CreateVocabularyWordInput[];
  skippedRows: Array<{ rowNumber: number; reason: string }>;
};

type HeaderKey = keyof CreateVocabularyWordInput;

type TemplateHeader = {
  title: string;
  key: HeaderKey;
  width: number;
  required?: boolean;
};

const AUDIO_EXTENSIONS = ['.mp3', '.mpeg', '.wav', '.webm', '.ogg', '.m4a'];
const BASE_INTERVAL_MINUTES = {
  [VocabularyReviewDifficulty.EASY]: 3 * 24 * 60,
  [VocabularyReviewDifficulty.GOOD]: 24 * 60,
  [VocabularyReviewDifficulty.HARD]: 6 * 60,
  [VocabularyReviewDifficulty.RELEARN]: 1,
};
const REVIEW_GROWTH_FACTOR = {
  [VocabularyReviewDifficulty.EASY]: 2.5,
  [VocabularyReviewDifficulty.GOOD]: 2,
  [VocabularyReviewDifficulty.HARD]: 1.5,
};
const MASTERY_DELTA = {
  [VocabularyReviewDifficulty.EASY]: 24,
  [VocabularyReviewDifficulty.GOOD]: 18,
  [VocabularyReviewDifficulty.HARD]: 10,
  [VocabularyReviewDifficulty.RELEARN]: -25,
};

const HEADER_ALIASES: Record<HeaderKey, string[]> = {
  orderIndex: ['thutu', 'stt', 'order', 'index'],
  term: ['tuvung', 'tu', 'word', 'vocabulary'],
  wordType: ['loaitu', 'tuloai', 'type', 'partofspeech', 'pos'],
  phoneticUs: ['phienamus', 'phienamusipa', 'usphonetic', 'ipaus'],
  phoneticUk: ['phienamuk', 'phienamukipa', 'ukphonetic', 'ipauk'],
  audioUsUrl: ['urlus', 'audious', 'audiofileus', 'usurl'],
  audioUkUrl: ['urluk', 'audiouk', 'audiofileuk', 'ukurl'],
  meaning: ['nghia', 'meaning', 'definition'],
  example: ['vidu', 'example', 'sentence'],
  exampleMeaning: ['nghiavidu', 'examplemeaning', 'sentencemeaning'],
  synonyms: ['tudongnghia', 'dongnghia', 'synonyms', 'synonym'],
  antonyms: ['tutrainghia', 'trainghia', 'antonyms', 'antonym'],
  sentenceRequirement: [
    'yeucaudatcau',
    'datcau',
    'sentencerequirement',
    'sentence',
  ],
};

const FALLBACK_COLUMN_INDEX: Record<HeaderKey, number> = {
  orderIndex: 1,
  term: 2,
  wordType: 3,
  phoneticUs: 4,
  phoneticUk: 5,
  audioUsUrl: 6,
  audioUkUrl: 7,
  meaning: 8,
  example: 9,
  exampleMeaning: 10,
  synonyms: 11,
  antonyms: 12,
  sentenceRequirement: 13,
};

const TEMPLATE_HEADERS: TemplateHeader[] = [
  { title: 'Thứ tự', key: 'orderIndex', width: 10, required: true },
  { title: 'Từ vựng', key: 'term', width: 22, required: true },
  { title: 'Loại từ', key: 'wordType', width: 16, required: true },
  { title: 'Phiên âm US', key: 'phoneticUs', width: 22 },
  { title: 'Phiên âm UK', key: 'phoneticUk', width: 22 },
  { title: 'Audio US URL', key: 'audioUsUrl', width: 38 },
  { title: 'Audio UK URL', key: 'audioUkUrl', width: 38 },
  { title: 'Nghĩa', key: 'meaning', width: 26, required: true },
  { title: 'Ví dụ', key: 'example', width: 46 },
  { title: 'Nghĩa ví dụ', key: 'exampleMeaning', width: 42 },
  { title: 'Từ đồng nghĩa', key: 'synonyms', width: 28 },
  { title: 'Trái nghĩa', key: 'antonyms', width: 28 },
  { title: 'Yêu cầu đặt câu', key: 'sentenceRequirement', width: 20 },
];

@Injectable()
export class VocabularyUseCases {
  constructor(
    @Inject(VOCABULARY_REPOSITORY)
    private readonly vocabularyRepository: VocabularyRepositoryPort,
    @Inject(VOCABULARY_AUDIO_STORAGE)
    private readonly audioStorage: VocabularyAudioStoragePort,
  ) {}

  async uploadAudio(teacherId: string, file: Express.Multer.File) {
    await this.ensureRole(teacherId, Role.TEACHER);

    if (!file) {
      throw new BadRequestException('Vui lòng chọn file audio');
    }

    if (!this.isAudioFile(file)) {
      throw new BadRequestException(
        'Chỉ hỗ trợ file audio mp3, wav, webm, ogg hoặc m4a',
      );
    }

    const url = await this.audioStorage.uploadAudio(file);
    return { url, message: 'Upload audio thành công' };
  }

  async buildImportTemplate(teacherId: string): Promise<Buffer> {
    await this.ensureRole(teacherId, Role.TEACHER);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'E-Learning';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet('Mau import tu vung');
    worksheet.columns = TEMPLATE_HEADERS.map((column) => ({
      header: column.title,
      key: column.key,
      width: column.width,
    }));
    worksheet.views = [{ state: 'frozen', ySplit: 1 }];
    worksheet.autoFilter = 'A1:M1';

    const headerRow = worksheet.getRow(1);
    headerRow.height = 26;
    headerRow.eachCell((cell, columnNumber) => {
      const templateHeader = TEMPLATE_HEADERS[columnNumber - 1];
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: {
          argb: templateHeader?.required ? 'FF0B78A8' : 'FF587083',
        },
      };
      cell.alignment = {
        horizontal: 'center',
        vertical: 'middle',
        wrapText: true,
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFD8E2EA' } },
        left: { style: 'thin', color: { argb: 'FFD8E2EA' } },
        bottom: { style: 'thin', color: { argb: 'FFD8E2EA' } },
        right: { style: 'thin', color: { argb: 'FFD8E2EA' } },
      };
      cell.note = templateHeader?.required ? 'Bắt buộc nhập' : 'Không bắt buộc';
    });

    worksheet.addRow({
      orderIndex: 1,
      term: 'characteristic',
      wordType: 'adjective',
      phoneticUs: '/ˌkerəktəˈrɪstɪk/',
      phoneticUk: '/ˌkærəktəˈrɪstɪk/',
      audioUsUrl: 'https://res.cloudinary.com/.../us-characteristic.mp3',
      audioUkUrl: 'https://res.cloudinary.com/.../uk-characteristic.mp3',
      meaning: 'đặc trưng, tiêu biểu',
      example:
        'Accurate labeling and documentation are critical for international shipments.',
      exampleMeaning:
        'Ghi nhãn và tài liệu chính xác rất quan trọng với lô hàng quốc tế.',
      synonyms: 'typical, distinctive',
      antonyms: 'uncharacteristic',
      sentenceRequirement: VocabularySentenceRequirement.ONCE,
    });

    worksheet.addRow({
      orderIndex: 2,
      term: 'shipment',
      wordType: 'noun',
      phoneticUs: '/ˈʃɪpmənt/',
      phoneticUk: '/ˈʃɪpmənt/',
      meaning: 'lô hàng',
      example: 'The shipment arrived on schedule.',
      exampleMeaning: 'Lô hàng đã đến đúng lịch.',
      synonyms: 'delivery, cargo',
      antonyms: '',
      sentenceRequirement: VocabularySentenceRequirement.ONCE,
    });

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      row.height = 34;
      row.eachCell((cell) => {
        cell.alignment = { vertical: 'middle', wrapText: true };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE5ECF1' } },
          left: { style: 'thin', color: { argb: 'FFE5ECF1' } },
          bottom: { style: 'thin', color: { argb: 'FFE5ECF1' } },
          right: { style: 'thin', color: { argb: 'FFE5ECF1' } },
        };
      });
    });

    const guideSheet = workbook.addWorksheet('Huong dan');
    guideSheet.columns = [
      { header: 'Mục', key: 'title', width: 26 },
      { header: 'Hướng dẫn', key: 'content', width: 72 },
    ];
    guideSheet.addRows([
      {
        title: 'Cột bắt buộc',
        content: 'Thứ tự, Từ vựng, Loại từ, Nghĩa.',
      },
      {
        title: 'Audio URL',
        content:
          'Upload audio ở menu Upload audio, copy URL Cloudinary và dán vào Audio US URL hoặc Audio UK URL.',
      },
      {
        title: 'Từ đồng nghĩa / trái nghĩa',
        content:
          'Có thể nhập nhiều từ, phân tách bằng dấu phẩy hoặc chấm phẩy.',
      },
      {
        title: 'Yêu cầu đặt câu',
        content:
          'Nhập ONCE để yêu cầu một lần, ALWAYS để yêu cầu mỗi lần học thuộc, OFF để tắt yêu cầu. Nếu bỏ trống hệ thống dùng ONCE.',
      },
    ]);
    guideSheet.getRow(1).font = { bold: true };
    guideSheet.eachRow((row) => {
      row.eachCell((cell) => {
        cell.alignment = { vertical: 'top', wrapText: true };
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  async createCategory(
    teacherId: string,
    createCategoryDto: CreateVocabularyCategoryDto,
  ) {
    await this.ensureRole(teacherId, Role.TEACHER);

    const category = await this.vocabularyRepository.createCategory({
      teacherId,
      name: createCategoryDto.name.trim(),
      description: createCategoryDto.description?.trim(),
    });

    return { message: 'Tạo danh mục từ vựng thành công', category };
  }

  async updateCategory(
    teacherId: string,
    categoryId: string,
    updateCategoryDto: UpdateVocabularyCategoryDto,
  ) {
    await this.getTeacherCategoryOrThrow(teacherId, categoryId);

    const category = await this.vocabularyRepository.updateCategory(
      teacherId,
      categoryId,
      {
        name: updateCategoryDto.name?.trim(),
        description: updateCategoryDto.description?.trim(),
      },
    );

    return { message: 'Cập nhật danh mục thành công', category };
  }

  async deleteCategory(teacherId: string, categoryId: string) {
    await this.getTeacherCategoryOrThrow(teacherId, categoryId);
    await this.vocabularyRepository.deleteCategory(teacherId, categoryId);

    return { message: 'Xóa danh mục từ vựng thành công' };
  }

  async listTeacherCategories(teacherId: string) {
    await this.ensureRole(teacherId, Role.TEACHER);
    return this.vocabularyRepository.listCategoriesByTeacher(teacherId);
  }

  async getCategoryDetail(userId: string, role: Role, categoryId: string) {
    if (role === Role.TEACHER) {
      return this.getTeacherCategoryOrThrow(userId, categoryId);
    }

    if (role === Role.STUDENT) {
      const category = await this.vocabularyRepository.findCategoryForStudent(
        userId,
        categoryId,
      );

      if (!category) {
        throw new ForbiddenException('Bạn chưa được học danh mục từ vựng này');
      }

      return category;
    }

    throw new ForbiddenException('Bạn không có quyền truy cập danh mục này');
  }

  async assignClasses(
    teacherId: string,
    categoryId: string,
    classIds: string[],
  ) {
    await this.getTeacherCategoryOrThrow(teacherId, categoryId);

    const uniqueClassIds = Array.from(new Set(classIds));
    const ownedClassIds = await this.vocabularyRepository.findOwnedClassIds(
      teacherId,
      uniqueClassIds,
    );

    if (ownedClassIds.length !== uniqueClassIds.length) {
      throw new ForbiddenException('Bạn chỉ có thể gán lớp do mình phụ trách');
    }

    const category = await this.vocabularyRepository.setCategoryClasses(
      categoryId,
      uniqueClassIds,
    );

    return {
      message: 'Cập nhật lớp học được học danh mục thành công',
      category,
    };
  }

  async importWords(
    teacherId: string,
    categoryId: string,
    file: Express.Multer.File,
    duplicateMode?: string,
  ) {
    const category = await this.getTeacherCategoryOrThrow(
      teacherId,
      categoryId,
    );

    if (!file) {
      throw new BadRequestException('Vui lòng chọn file Excel');
    }

    const parsed = await this.parseExcel(file);
    if (parsed.words.length === 0) {
      throw new BadRequestException('File Excel không có dòng từ vựng hợp lệ');
    }

    const normalizedDuplicateMode: ImportVocabularyDuplicateMode | null =
      duplicateMode === 'append' || duplicateMode === 'overwrite'
        ? duplicateMode
        : null;
    const duplicateTerms = this.findDuplicateTerms(
      category.words ?? [],
      parsed.words,
    );

    if (!normalizedDuplicateMode && duplicateTerms.length > 0) {
      throw new ConflictException({
        message: 'File import có từ đã tồn tại trong danh mục',
        duplicateTerms,
      });
    }

    const words = await this.vocabularyRepository.importWords(
      categoryId,
      parsed.words,
      normalizedDuplicateMode ?? 'append',
    );

    return {
      message: 'Import từ vựng thành công',
      importedCount: words.length,
      duplicateTerms,
      skippedRows: parsed.skippedRows,
      words,
    };
  }

  async createWord(
    teacherId: string,
    categoryId: string,
    createWordDto: CreateVocabularyWordDto,
  ) {
    await this.getTeacherCategoryOrThrow(teacherId, categoryId);

    const input = this.normalizeCreateWordInput(createWordDto);
    const word = await this.vocabularyRepository.createWord(
      teacherId,
      categoryId,
      input,
    );

    if (!word) {
      throw new NotFoundException('Không tìm thấy danh mục từ vựng');
    }

    return { message: 'Tạo từ vựng thành công', word };
  }

  async updateWord(
    teacherId: string,
    wordId: string,
    updateWordDto: UpdateVocabularyWordDto,
  ) {
    await this.ensureRole(teacherId, Role.TEACHER);

    const input = this.normalizeUpdateWordInput(updateWordDto);
    const word = await this.vocabularyRepository.updateWord(
      teacherId,
      wordId,
      input,
    );

    if (!word) {
      throw new NotFoundException('Không tìm thấy từ vựng cần sửa');
    }

    return { message: 'Cập nhật từ vựng thành công', word };
  }

  async listStudentCategories(studentId: string, classId?: string) {
    await this.ensureRole(studentId, Role.STUDENT);
    return this.vocabularyRepository.listStudentCategories(studentId, classId);
  }

  async reviewWord(
    studentId: string,
    wordId: string,
    difficulty: VocabularyReviewDifficulty,
    sentence?: string,
  ) {
    await this.ensureRole(studentId, Role.STUDENT);

    const word = await this.vocabularyRepository.findAssignedWordForStudent(
      studentId,
      wordId,
    );

    if (!word) {
      throw new ForbiddenException('Bạn chưa được học từ vựng này');
    }

    const currentProgress = await this.vocabularyRepository.findProgress(
      studentId,
      wordId,
    );
    const normalizedSentence = this.normalizeNullableText(sentence);

    if (
      normalizedSentence &&
      !this.sentenceContainsTerm(normalizedSentence, word.term)
    ) {
      throw new BadRequestException(`Câu đặt cần có từ "${word.term}"`);
    }

    const nextProgress = this.calculateProgress(currentProgress, difficulty);

    const reviewResult = await this.vocabularyRepository.saveReview(
      {
        studentId,
        wordId,
        difficulty,
        ...nextProgress,
      },
      normalizedSentence
        ? {
            studentId,
            wordId,
            sentence: normalizedSentence,
          }
        : undefined,
    );

    return {
      message:
        difficulty === VocabularyReviewDifficulty.RELEARN
          ? 'Đã đưa từ này vào lịch học lại'
          : 'Đã lưu mức độ ghi nhớ',
      progress: reviewResult.progress,
      sentenceSubmission: reviewResult.sentenceSubmission,
    };
  }

  async submitSentence(studentId: string, wordId: string, sentence: string) {
    await this.ensureRole(studentId, Role.STUDENT);

    const word = await this.vocabularyRepository.findAssignedWordForStudent(
      studentId,
      wordId,
    );

    if (!word) {
      throw new ForbiddenException('Bạn chưa được học từ vựng này');
    }

    if (word.sentenceRequirement === VocabularySentenceRequirement.OFF) {
      throw new BadRequestException('Từ này chưa được bật yêu cầu đặt câu');
    }

    const normalizedSentence = this.normalizeNullableText(sentence);
    if (!normalizedSentence) {
      throw new BadRequestException('Vui lòng nhập câu của bạn');
    }

    if (!this.sentenceContainsTerm(normalizedSentence, word.term)) {
      throw new BadRequestException(`Câu đặt cần có từ "${word.term}"`);
    }

    const submission = await this.vocabularyRepository.saveSentenceSubmission({
      studentId,
      wordId,
      sentence: normalizedSentence,
    });

    return {
      message: 'Đã gửi câu đặt cho giáo viên review',
      submission,
    };
  }

  async listStudentSentenceSubmissions(studentId: string, categoryId: string) {
    await this.ensureRole(studentId, Role.STUDENT);
    const category = await this.vocabularyRepository.findCategoryForStudent(
      studentId,
      categoryId,
    );

    if (!category) {
      throw new ForbiddenException('Bạn chưa được học danh mục từ vựng này');
    }

    return this.vocabularyRepository.listStudentSentenceSubmissions(
      studentId,
      categoryId,
    );
  }

  async listTeacherSentenceInteractions(teacherId: string, categoryId: string) {
    await this.getTeacherCategoryOrThrow(teacherId, categoryId);
    return this.vocabularyRepository.listTeacherSentenceInteractions(
      teacherId,
      categoryId,
    );
  }

  async reviewSentenceSubmission(
    teacherId: string,
    submissionId: string,
    feedback?: string | null,
  ) {
    await this.ensureRole(teacherId, Role.TEACHER);

    const submission = await this.vocabularyRepository.reviewSentenceSubmission(
      teacherId,
      submissionId,
      this.normalizeNullableText(feedback),
    );

    if (!submission) {
      throw new NotFoundException('Không tìm thấy câu đặt cần review');
    }

    return {
      message: 'Đã lưu nhận xét cho câu đặt',
      submission,
    };
  }

  private async ensureRole(userId: string, role: Role) {
    const user = await this.vocabularyRepository.findUserById(userId);
    if (!user || user.role !== String(role)) {
      throw new ForbiddenException(
        'Bạn không có quyền thực hiện hành động này',
      );
    }
  }

  private async getTeacherCategoryOrThrow(
    teacherId: string,
    categoryId: string,
  ) {
    const category = await this.vocabularyRepository.findCategoryForTeacher(
      teacherId,
      categoryId,
    );

    if (!category) {
      throw new NotFoundException('Không tìm thấy danh mục từ vựng');
    }

    return category;
  }

  private calculateProgress(
    currentProgress: VocabularyProgressRecord | null,
    difficulty: VocabularyReviewDifficulty,
  ) {
    const now = new Date();

    if (difficulty === VocabularyReviewDifficulty.RELEARN) {
      return {
        intervalMinutes: BASE_INTERVAL_MINUTES[difficulty],
        reviewCount: 0,
        masteryScore: Math.max(
          0,
          (currentProgress?.masteryScore ?? 0) + MASTERY_DELTA[difficulty],
        ),
        lastReviewedAt: now,
        nextReviewAt: this.addMinutes(now, BASE_INTERVAL_MINUTES[difficulty]),
      };
    }

    const baseInterval = BASE_INTERVAL_MINUTES[difficulty];
    const previousInterval = currentProgress?.intervalMinutes ?? 0;
    const intervalMinutes =
      previousInterval > 0
        ? Math.max(
            baseInterval,
            Math.round(previousInterval * REVIEW_GROWTH_FACTOR[difficulty]),
          )
        : baseInterval;

    return {
      intervalMinutes,
      reviewCount: (currentProgress?.reviewCount ?? 0) + 1,
      masteryScore: Math.min(
        100,
        (currentProgress?.masteryScore ?? 0) + MASTERY_DELTA[difficulty],
      ),
      lastReviewedAt: now,
      nextReviewAt: this.addMinutes(now, intervalMinutes),
    };
  }

  private sentenceContainsTerm(sentence: string, term: string): boolean {
    return this.normalizeTerm(sentence).includes(this.normalizeTerm(term));
  }

  private addMinutes(date: Date, minutes: number): Date {
    return new Date(date.getTime() + minutes * 60 * 1000);
  }

  private isAudioFile(file: Express.Multer.File): boolean {
    const mimetype = file.mimetype.toLowerCase();
    const filename = file.originalname.toLowerCase();
    return (
      mimetype.startsWith('audio/') ||
      AUDIO_EXTENSIONS.some((extension) => filename.endsWith(extension))
    );
  }

  private async parseExcel(
    file: Express.Multer.File,
  ): Promise<ParsedVocabularyImport> {
    const workbook = new ExcelJS.Workbook();

    try {
      await workbook.xlsx.load(file.buffer as unknown as ExcelJS.Buffer);
    } catch {
      throw new BadRequestException('Không đọc được file Excel');
    }

    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      throw new BadRequestException('File Excel không có sheet dữ liệu');
    }

    const headerMap = this.getHeaderMap(worksheet);
    const words: CreateVocabularyWordInput[] = [];
    const skippedRows: ParsedVocabularyImport['skippedRows'] = [];

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      const word = this.rowToWord(row, headerMap);
      if (
        Number.isNaN(word.orderIndex) ||
        !word.term ||
        !word.wordType ||
        !word.meaning
      ) {
        skippedRows.push({
          rowNumber,
          reason: 'Thiếu trường bắt buộc: Thứ tự, Từ vựng, loại từ hoặc nghĩa',
        });
        return;
      }

      words.push(word);
    });

    return { words, skippedRows };
  }

  private getHeaderMap(worksheet: ExcelJS.Worksheet): Map<HeaderKey, number> {
    const map = new Map<HeaderKey, number>();
    const headerRow = worksheet.getRow(1);

    headerRow.eachCell((cell, columnNumber) => {
      const normalizedHeader = this.normalizeHeader(
        this.cellValueToString(cell.value),
      );

      Object.entries(HEADER_ALIASES).forEach(([key, aliases]) => {
        if (!map.has(key as HeaderKey) && aliases.includes(normalizedHeader)) {
          map.set(key as HeaderKey, columnNumber);
        }
      });
    });

    return map;
  }

  private rowToWord(
    row: ExcelJS.Row,
    headerMap: Map<HeaderKey, number>,
  ): CreateVocabularyWordInput {
    const read = (key: HeaderKey) => {
      const columnIndex = headerMap.get(key) ?? FALLBACK_COLUMN_INDEX[key];
      return this.cellValueToString(row.getCell(columnIndex).value).trim();
    };

    const orderText = read('orderIndex');
    const parsedOrder = Number.parseInt(orderText, 10);

    return {
      orderIndex: parsedOrder,
      term: read('term'),
      wordType: read('wordType'),
      phoneticUs: read('phoneticUs') || null,
      phoneticUk: read('phoneticUk') || null,
      audioUsUrl: read('audioUsUrl') || null,
      audioUkUrl: read('audioUkUrl') || null,
      meaning: read('meaning'),
      example: read('example') || null,
      exampleMeaning: read('exampleMeaning') || null,
      synonyms: read('synonyms') || null,
      antonyms: read('antonyms') || null,
      sentenceRequirement: this.normalizeSentenceRequirement(
        read('sentenceRequirement'),
      ),
    };
  }

  private normalizeCreateWordInput(
    createWordDto: CreateVocabularyWordDto,
  ): CreateVocabularyWordInput {
    const term = createWordDto.term.trim();
    const wordType = createWordDto.wordType.trim();
    const meaning = createWordDto.meaning.trim();

    if (!term || !wordType || !meaning) {
      throw new BadRequestException(
        'Vui lòng nhập đủ Từ vựng, Loại từ và Nghĩa',
      );
    }

    return {
      orderIndex: createWordDto.orderIndex,
      term,
      wordType,
      phoneticUs: this.normalizeNullableText(createWordDto.phoneticUs),
      phoneticUk: this.normalizeNullableText(createWordDto.phoneticUk),
      audioUsUrl: this.normalizeNullableText(createWordDto.audioUsUrl),
      audioUkUrl: this.normalizeNullableText(createWordDto.audioUkUrl),
      meaning,
      example: this.normalizeNullableText(createWordDto.example),
      exampleMeaning: this.normalizeNullableText(createWordDto.exampleMeaning),
      synonyms: this.normalizeNullableText(createWordDto.synonyms),
      antonyms: this.normalizeNullableText(createWordDto.antonyms),
      sentenceRequirement:
        createWordDto.sentenceRequirement ?? VocabularySentenceRequirement.ONCE,
    };
  }

  private normalizeUpdateWordInput(
    updateWordDto: UpdateVocabularyWordDto,
  ): UpdateVocabularyWordInput {
    const input: UpdateVocabularyWordInput = {};

    if (updateWordDto.orderIndex !== undefined) {
      input.orderIndex = updateWordDto.orderIndex;
    }

    this.assignRequiredText(input, 'term', updateWordDto.term, 'Từ vựng');
    this.assignRequiredText(
      input,
      'wordType',
      updateWordDto.wordType,
      'Loại từ',
    );
    this.assignRequiredText(input, 'meaning', updateWordDto.meaning, 'Nghĩa');
    this.assignNullableText(input, 'phoneticUs', updateWordDto.phoneticUs);
    this.assignNullableText(input, 'phoneticUk', updateWordDto.phoneticUk);
    this.assignNullableText(input, 'audioUsUrl', updateWordDto.audioUsUrl);
    this.assignNullableText(input, 'audioUkUrl', updateWordDto.audioUkUrl);
    this.assignNullableText(input, 'example', updateWordDto.example);
    this.assignNullableText(
      input,
      'exampleMeaning',
      updateWordDto.exampleMeaning,
    );
    this.assignNullableText(input, 'synonyms', updateWordDto.synonyms);
    this.assignNullableText(input, 'antonyms', updateWordDto.antonyms);
    if (updateWordDto.sentenceRequirement !== undefined) {
      input.sentenceRequirement = updateWordDto.sentenceRequirement;
    }

    return input;
  }

  private assignRequiredText<K extends keyof UpdateVocabularyWordInput>(
    input: UpdateVocabularyWordInput,
    key: K,
    value: string | undefined,
    label: string,
  ) {
    if (value === undefined) return;
    const trimmedValue = value.trim();
    if (!trimmedValue) {
      throw new BadRequestException(`${label} không được để trống`);
    }

    input[key] = trimmedValue as UpdateVocabularyWordInput[K];
  }

  private assignNullableText<K extends keyof UpdateVocabularyWordInput>(
    input: UpdateVocabularyWordInput,
    key: K,
    value: string | null | undefined,
  ) {
    if (value === undefined) return;
    const trimmedValue = value?.trim() ?? '';
    input[key] = (trimmedValue || null) as UpdateVocabularyWordInput[K];
  }

  private normalizeNullableText(value: string | null | undefined) {
    const trimmedValue = value?.trim() ?? '';
    return trimmedValue || null;
  }

  private normalizeSentenceRequirement(
    value: string | null | undefined,
  ): VocabularySentenceRequirement {
    const normalizedValue = (value ?? '').trim().toUpperCase();
    const allowedValues = Object.values(VocabularySentenceRequirement);
    if (
      allowedValues.includes(normalizedValue as VocabularySentenceRequirement)
    ) {
      return normalizedValue as VocabularySentenceRequirement;
    }

    return VocabularySentenceRequirement.ONCE;
  }

  private findDuplicateTerms(
    existingWords: Array<{ term: string }>,
    importedWords: Array<{ term: string }>,
  ): string[] {
    const existingTerms = new Set(
      existingWords.map((word) => this.normalizeTerm(word.term)),
    );
    const duplicateTerms = importedWords
      .filter((word) => existingTerms.has(this.normalizeTerm(word.term)))
      .map((word) => word.term.trim())
      .filter(Boolean);

    return Array.from(new Set(duplicateTerms));
  }

  private normalizeTerm(value: string): string {
    return value.trim().toLocaleLowerCase('vi-VN');
  }

  private normalizeHeader(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  }

  private cellValueToString(value: ExcelJS.CellValue): string {
    if (value === null || value === undefined) return '';
    if (value instanceof Date) return value.toISOString();
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }
    if (typeof value === 'object') {
      if ('text' in value && typeof value.text === 'string') {
        return value.text;
      }
      if ('result' in value) {
        return this.cellValueToString(value.result);
      }
      if ('richText' in value && Array.isArray(value.richText)) {
        return value.richText.map((part) => part.text).join('');
      }
      if ('hyperlink' in value && typeof value.hyperlink === 'string') {
        return value.hyperlink;
      }
    }

    return '';
  }
}
