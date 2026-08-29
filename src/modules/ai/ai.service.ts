import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';
import * as ExcelJS from 'exceljs';

type VocabularyEntry = {
  orderIndex: number;
  term: string;
  wordType: string;
  phoneticUs: string;
  phoneticUk: string;
  meaning: string;
  example: string;
  exampleMeaning: string;
  synonyms: string;
  antonyms: string;
};

const TEMPLATE_HEADERS = [
  { title: 'Thứ tự', key: 'orderIndex', width: 10 },
  { title: 'Từ vựng', key: 'term', width: 22 },
  { title: 'Loại từ', key: 'wordType', width: 16 },
  { title: 'Phiên âm US', key: 'phoneticUs', width: 22 },
  { title: 'Phiên âm UK', key: 'phoneticUk', width: 22 },
  { title: 'Audio US URL', key: 'audioUsUrl', width: 38 },
  { title: 'Audio UK URL', key: 'audioUkUrl', width: 38 },
  { title: 'Nghĩa', key: 'meaning', width: 26 },
  { title: 'Ví dụ', key: 'example', width: 46 },
  { title: 'Nghĩa ví dụ', key: 'exampleMeaning', width: 42 },
  { title: 'Từ đồng nghĩa', key: 'synonyms', width: 28 },
  { title: 'Trái nghĩa', key: 'antonyms', width: 28 },
  { title: 'Yêu cầu đặt câu', key: 'sentenceRequirement', width: 20 },
];

const REQUIRED_KEYS = new Set(['orderIndex', 'term', 'wordType', 'meaning']);

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly genAI: GoogleGenerativeAI | null;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    this.genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;
  }

  async generateVocabularyExcel(words: string[]): Promise<Buffer> {
    if (!this.genAI) {
      throw new InternalServerErrorException(
        'GEMINI_API_KEY chưa được cấu hình',
      );
    }

    const trimmedWords = words
      .map((w) => w.trim())
      .filter((w) => w.length > 0);

    if (trimmedWords.length === 0) {
      throw new BadRequestException('Không có từ vựng hợp lệ để xử lý');
    }

    const vocabularyEntries = await this.callGemini(trimmedWords);
    return this.buildExcel(vocabularyEntries);
  }

  private async callGemini(words: string[]): Promise<VocabularyEntry[]> {
    const model = this.genAI!.getGenerativeModel({
      model: 'gemini-3.5-flash-lite',
    });

    const prompt = `Bạn là từ điển Anh-Việt chuyên nghiệp. Tôi cung cấp danh sách từ vựng tiếng Anh, hãy tra cứu và trả về thông tin đầy đủ cho mỗi từ.

Danh sách từ: ${words.join(', ')}

Yêu cầu: Trả về CHÍNH XÁC một JSON array, mỗi phần tử là object với các trường sau:
- "term": từ vựng gốc (string)
- "wordType": loại từ tiếng Anh viết thường, ví dụ "noun", "verb", "adjective", "adverb", "preposition" (string)
- "phoneticUs": phiên âm US IPA, bao gồm dấu // (string)
- "phoneticUk": phiên âm UK IPA, bao gồm dấu // (string)  
- "meaning": nghĩa tiếng Việt, ngắn gọn nhưng đầy đủ (string)
- "example": một câu ví dụ tiếng Anh tự nhiên sử dụng từ đó (string)
- "exampleMeaning": dịch nghĩa tiếng Việt của câu ví dụ (string)
- "synonyms": từ đồng nghĩa tiếng Anh, phân cách bằng dấu phẩy, tối đa 3 từ (string, trả "" nếu không có)
- "antonyms": từ trái nghĩa tiếng Anh, phân cách bằng dấu phẩy, tối đa 3 từ (string, trả "" nếu không có)

Nếu một từ có nhiều nghĩa/loại từ, chọn nghĩa phổ biến nhất.

CHỈ trả về JSON array, KHÔNG có markdown code block, KHÔNG có text giải thích trước sau.
Ví dụ output:
[{"term":"apple","wordType":"noun","phoneticUs":"/ˈæp.əl/","phoneticUk":"/ˈæp.əl/","meaning":"quả táo","example":"I eat an apple every morning.","exampleMeaning":"Tôi ăn một quả táo mỗi sáng.","synonyms":"","antonyms":""}]`;

    try {
      const result = await model.generateContent(prompt);
      const response = result.response;
      let text = response.text().trim();

      // Remove markdown code block if present
      if (text.startsWith('```')) {
        text = text.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
      }

      const parsed = JSON.parse(text) as VocabularyEntry[];

      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('AI trả về dữ liệu không hợp lệ');
      }

      // Add orderIndex
      return parsed.map((entry, index) => ({
        ...entry,
        orderIndex: index + 1,
      }));
    } catch (error) {
      this.logger.error('Gemini API error', error);

      if (error instanceof SyntaxError) {
        throw new InternalServerErrorException(
          'AI trả về dữ liệu không đúng format. Vui lòng thử lại.',
        );
      }

      throw new InternalServerErrorException(
        error instanceof Error
          ? `Lỗi khi gọi AI: ${error.message}`
          : 'Không thể xử lý yêu cầu. Vui lòng thử lại.',
      );
    }
  }

  private async buildExcel(entries: VocabularyEntry[]): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'E-Learning AI';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet('Tu vung AI');
    worksheet.columns = TEMPLATE_HEADERS.map((col) => ({
      header: col.title,
      key: col.key,
      width: col.width,
    }));
    worksheet.views = [{ state: 'frozen', ySplit: 1 }];
    worksheet.autoFilter = 'A1:M1';

    // Style header row
    const headerRow = worksheet.getRow(1);
    headerRow.height = 26;
    headerRow.eachCell((cell, columnNumber) => {
      const isRequired = REQUIRED_KEYS.has(
        TEMPLATE_HEADERS[columnNumber - 1]?.key ?? '',
      );
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isRequired ? 'FF0B78A8' : 'FF587083' },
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
    });

    // Add data rows
    for (const entry of entries) {
      worksheet.addRow({
        orderIndex: entry.orderIndex,
        term: entry.term,
        wordType: entry.wordType,
        phoneticUs: entry.phoneticUs || '',
        phoneticUk: entry.phoneticUk || '',
        audioUsUrl: '',
        audioUkUrl: '',
        meaning: entry.meaning,
        example: entry.example || '',
        exampleMeaning: entry.exampleMeaning || '',
        synonyms: entry.synonyms || '',
        antonyms: entry.antonyms || '',
        sentenceRequirement: 'ONCE',
      });
    }

    // Style data rows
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

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }
}
