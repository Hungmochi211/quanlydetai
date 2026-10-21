import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { LoaiMaDeTai } from '../entity/topic-code.entity';
import { DeTai } from '../entity/project.entity';
import { TopicCodesController } from './topic-codes.controller';
import { TopicCodesService } from './topic-codes.service';

@Module({
  imports: [TypeOrmModule.forFeature([LoaiMaDeTai, DeTai]), AuthModule],
  controllers: [TopicCodesController],
  providers: [TopicCodesService],
  exports: [TopicCodesService],
})
export class TopicCodesModule {}
