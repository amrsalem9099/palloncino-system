import { IsString, IsUrl } from 'class-validator';

export class UploadResponseDto {
  @IsString()
  fileName: string;

  @IsUrl()
  url: string;

  @IsString()
  mimeType: string;

  @IsString()
  bucket: string;
}
