import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { v4 as uuidv4 } from 'uuid';
import { extname } from 'path';

@Injectable()
export class UploadsService {
  private supabase: SupabaseClient;
  private readonly logger = new Logger(UploadsService.name);
  private readonly bucketName: string;

  constructor(private readonly config: ConfigService) {
    const supabaseUrl = this.config.get<string>('SUPABASE_URL');
    const supabaseKey = this.config.get<string>('SUPABASE_KEY');
    this.bucketName = this.config.get<string>('SUPABASE_BUCKET', 'palloncino-media');

    if (!supabaseUrl || !supabaseKey) {
      this.logger.error('❌ Supabase credentials missing (SUPABASE_URL, SUPABASE_KEY). Storage will not work.');
    } else {
      this.supabase = createClient(supabaseUrl, supabaseKey);
    }
  }

  async uploadFile(file: Express.Multer.File) {
    if (!this.supabase) {
      throw new BadRequestException('خدمة التخزين السحابي غير مهيأة (SUPABASE_KEY مفقود)');
    }

    if (!file) {
      throw new BadRequestException('لم يتم تزويد ملف للرفع');
    }

    const fileExt = extname(file.originalname);
    const fileName = `${uuidv4()}${fileExt}`;
    const filePath = `uploads/${fileName}`;

    const { data, error } = await this.supabase.storage
      .from(this.bucketName)
      .upload(filePath, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      });

    if (error) {
      this.logger.error(`Supabase Upload Error: ${error.message}`);
      throw new BadRequestException(`فشل رفع الملف: ${error.message}`);
    }

    // استخراج Public URL
    const { data: { publicUrl } } = this.supabase.storage
      .from(this.bucketName)
      .getPublicUrl(filePath);

    return {
      fileName: fileName,
      url: publicUrl,
      mimeType: file.mimetype,
      bucket: this.bucketName,
    };
  }
}
