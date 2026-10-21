import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard';
import { AdminGuard } from '../admin-users/admin.guard';
import { TopicCodesService } from './topic-codes.service';
import {
  CreateTopicCodeDto,
  TopicCodeQueryDto,
  UpdateTopicCodeDto,
} from '../dto/TopicCodeDto';

@ApiTags('topic-codes')
@Controller('topic-codes')
export class TopicCodesController {
  constructor(private readonly topicCodesService: TopicCodesService) {}

  /**
   * Lấy danh sách tiền tố đang hoạt động cho người dùng đăng ký đề tài
   */
  @Get()
  getActiveCodes() {
    return this.topicCodesService.getActiveCodes();
  }

  /**
   * Lấy danh sách tiền tố đầy đủ cho Admin
   */
  @Get('admin')
  @ApiBearerAuth()
  @UseGuards(AuthGuard, AdminGuard)
  getAllForAdmin(@Query() query: TopicCodeQueryDto) {
    return this.topicCodesService.getAllForAdmin(query);
  }

  /**
   * Thêm mới loại tiền tố mã đề tài
   */
  @Post()
  @ApiBearerAuth()
  @UseGuards(AuthGuard, AdminGuard)
  create(@Body() dto: CreateTopicCodeDto) {
    return this.topicCodesService.create(dto);
  }

  /**
   * Cập nhật loại tiền tố mã đề tài
   */
  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(AuthGuard, AdminGuard)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTopicCodeDto,
  ) {
    return this.topicCodesService.update(id, dto);
  }

  /**
   * Xóa loại tiền tố mã đề tài
   */
  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(AuthGuard, AdminGuard)
  delete(@Param('id', ParseIntPipe) id: number) {
    return this.topicCodesService.delete(id);
  }
}
