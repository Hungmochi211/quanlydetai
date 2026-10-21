import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateTopicCodeDto {
  @ApiProperty({ example: 'SV2026-', description: 'Tiền tố loại mã đề tài' })
  @IsNotEmpty({ message: 'Mã tiền tố đề tài không được để trống' })
  @IsString({ message: 'Mã tiền tố đề tài phải là chuỗi ký tự' })
  @MaxLength(50, { message: 'Mã tiền tố tối đa 50 ký tự' })
  maLoai!: string;

  @ApiPropertyOptional({ example: 'Đề tài sinh viên 2026', description: 'Tên loại mã đề tài' })
  @IsOptional()
  @IsString({ message: 'Tên loại đề tài phải là chuỗi ký tự' })
  @MaxLength(255, { message: 'Tên loại đề tài tối đa 255 ký tự' })
  tenLoai?: string;

  @ApiPropertyOptional({ example: 'Mã đề tài NCKH sinh viên năm 2026', description: 'Mô tả chi tiết' })
  @IsOptional()
  @IsString({ message: 'Mô tả phải là chuỗi ký tự' })
  @MaxLength(500, { message: 'Mô tả tối đa 500 ký tự' })
  moTa?: string;

  @ApiPropertyOptional({ example: true, description: 'Trạng thái kích hoạt' })
  @IsOptional()
  @IsBoolean({ message: 'Trạng thái kích hoạt phải là true hoặc false' })
  kichHoat?: boolean;
}

export class UpdateTopicCodeDto {
  @ApiPropertyOptional({ example: 'SV2026-', description: 'Tiền tố loại mã đề tài' })
  @IsOptional()
  @IsString({ message: 'Mã tiền tố đề tài phải là chuỗi ký tự' })
  @MaxLength(50, { message: 'Mã tiền tố tối đa 50 ký tự' })
  maLoai?: string;

  @ApiPropertyOptional({ example: 'Đề tài sinh viên 2026', description: 'Tên loại mã đề tài' })
  @IsOptional()
  @IsString({ message: 'Tên loại đề tài phải là chuỗi ký tự' })
  @MaxLength(255, { message: 'Tên loại đề tài tối đa 255 ký tự' })
  tenLoai?: string;

  @ApiPropertyOptional({ example: 'Mã đề tài NCKH sinh viên năm 2026', description: 'Mô tả chi tiết' })
  @IsOptional()
  @IsString({ message: 'Mô tả phải là chuỗi ký tự' })
  @MaxLength(500, { message: 'Mô tả tối đa 500 ký tự' })
  moTa?: string;

  @ApiPropertyOptional({ example: true, description: 'Trạng thái kích hoạt' })
  @IsOptional()
  @IsBoolean({ message: 'Trạng thái kích hoạt phải là true hoặc false' })
  kichHoat?: boolean;
}

export class TopicCodeQueryDto {
  @ApiPropertyOptional({ description: 'Từ khóa tìm kiếm theo mã hoặc tên' })
  @IsOptional()
  @IsString()
  keyword?: string;
}
