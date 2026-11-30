import { Module } from '@nestjs/common';
import { ProgressController } from './progress.controller';
import { ProgressService } from './progress.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MocDeTai } from 'src/entity/progress.entity';
import { NguoiDung } from 'src/entity/user.entity';
import { ThanhVienMocDT } from 'src/entity/pgmem.entity';
import { DocumentsModule } from 'src/documents/documents.module';
import { TaiLieu } from 'src/entity/document.entity';
import { AuthModule } from 'src/auth/auth.module';
import { ProjectModule } from 'src/project/project.module';
import { NotificationsModule } from 'src/notifications/notifications.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MocDeTai,
      NguoiDung,
      ThanhVienMocDT,
      TaiLieu,
    ]),
    DocumentsModule,
    AuthModule,
    ProjectModule,
    NotificationsModule,
  ],
  controllers: [ProgressController],
  providers: [ProgressService],
  exports: [ProgressService],
})
export class ProgressModule {}
