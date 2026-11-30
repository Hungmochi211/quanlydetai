declare const module: any;

import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { AllExceptionsFilter } from './all-exceptions.filter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const configService = app.get(ConfigService);
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(new ValidationPipe({ transform: true }));
  app.enableCors();
  const config = new DocumentBuilder()
    .setTitle('QLDTKH API')
    .setDescription('Tài liệu REST API cho hệ thống Quản lý đề tài Nghiên cứu khoa học')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const documentFactoryApp = () => SwaggerModule.createDocument(app, config);
  const avatarUploadDir = join(process.cwd(), 'private-uploads', 'avatars');
  if (!existsSync(avatarUploadDir)) {
    mkdirSync(avatarUploadDir, { recursive: true });
  }
  app.useStaticAssets(avatarUploadDir, {
    prefix: '/private-uploads/avatars',
  });

  SwaggerModule.setup('api', app, documentFactoryApp);
  await app.listen(Number(configService.get<string>('PORT') ?? 3000));

  if (module.hot) {
    module.hot.accept();
    module.hot.dispose(() => app.close());
  }
}
bootstrap();
