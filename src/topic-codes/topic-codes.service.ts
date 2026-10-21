import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Like, Repository } from 'typeorm';
import { LoaiMaDeTai } from '../entity/topic-code.entity';
import { DeTai } from '../entity/project.entity';
import {
  CreateTopicCodeDto,
  TopicCodeQueryDto,
  UpdateTopicCodeDto,
} from '../dto/TopicCodeDto';

@Injectable()
export class TopicCodesService {
  constructor(
    @InjectRepository(LoaiMaDeTai)
    private readonly topicCodeRepo: Repository<LoaiMaDeTai>,
    @InjectRepository(DeTai)
    private readonly projectRepo: Repository<DeTai>,
  ) {}

  /**
   * Lấy danh sách mã tiền tố đang hoạt động cho form đăng ký đề tài
   */
  async getActiveCodes(): Promise<LoaiMaDeTai[]> {
    return this.topicCodeRepo.find({
      where: { kichHoat: true },
      order: { maLoai: 'ASC' },
    });
  }

  /**
   * Lấy tất cả mã tiền tố cho trang quản trị Admin
   */
  async getAllForAdmin(query?: TopicCodeQueryDto): Promise<LoaiMaDeTai[]> {
    const keyword = query?.keyword?.trim();
    const qb = this.topicCodeRepo.createQueryBuilder('tc');

    if (keyword) {
      qb.where('tc.maLoai LIKE :kw OR tc.tenLoai LIKE :kw', {
        kw: `%${keyword}%`,
      });
    }

    qb.orderBy('tc.id', 'DESC');
    return qb.getMany();
  }

  /**
   * Thêm mới loại mã tiền tố đề tài
   */
  async create(dto: CreateTopicCodeDto): Promise<LoaiMaDeTai> {
    const maLoai = dto.maLoai?.trim();
    if (!maLoai) {
      throw new BadRequestException('Mã tiền tố đề tài không được để trống');
    }

    const existing = await this.topicCodeRepo.findOne({
      where: { maLoai },
    });

    if (existing) {
      throw new ConflictException(`Mã tiền tố "${maLoai}" đã tồn tại trong hệ thống`);
    }

    const newCode = this.topicCodeRepo.create({
      maLoai,
      tenLoai: dto.tenLoai?.trim() || null,
      moTa: dto.moTa?.trim() || null,
      kichHoat: dto.kichHoat !== undefined ? dto.kichHoat : true,
    });

    return this.topicCodeRepo.save(newCode);
  }

  /**
   * Cập nhật loại mã tiền tố đề tài
   */
  async update(id: number, dto: UpdateTopicCodeDto): Promise<LoaiMaDeTai> {
    const code = await this.topicCodeRepo.findOne({ where: { id } });
    if (!code) {
      throw new NotFoundException(`Không tìm thấy mã đề tài với ID ${id}`);
    }

    if (dto.maLoai !== undefined) {
      const trimmedMa = dto.maLoai.trim();
      if (!trimmedMa) {
        throw new BadRequestException('Mã tiền tố đề tài không được để trống');
      }

      if (trimmedMa !== code.maLoai) {
        const duplicate = await this.topicCodeRepo.findOne({
          where: { maLoai: trimmedMa },
        });
        if (duplicate && duplicate.id !== id) {
          throw new ConflictException(`Mã tiền tố "${trimmedMa}" đã tồn tại trong hệ thống`);
        }
        code.maLoai = trimmedMa;
      }
    }

    if (dto.tenLoai !== undefined) {
      code.tenLoai = dto.tenLoai.trim() || null;
    }

    if (dto.moTa !== undefined) {
      code.moTa = dto.moTa.trim() || null;
    }

    if (dto.kichHoat !== undefined) {
      code.kichHoat = dto.kichHoat;
    }

    code.ngayCapNhat = new Date();
    return this.topicCodeRepo.save(code);
  }

  /**
   * Xóa loại mã tiền tố đề tài
   */
  async delete(id: number): Promise<{ success: boolean; message: string }> {
    const code = await this.topicCodeRepo.findOne({ where: { id } });
    if (!code) {
      throw new NotFoundException(`Không tìm thấy mã đề tài với ID ${id}`);
    }

    // Kiểm tra xem đã có đề tài nào sử dụng tiền tố này chưa
    const count = await this.projectRepo.count({
      where: { MaDT: Like(`${code.maLoai}%`) },
    });

    if (count > 0) {
      throw new BadRequestException(
        `Mã tiền tố "${code.maLoai}" đang được sử dụng bởi ${count} đề tài trong hệ thống, không thể xóa. Bạn có thể tắt kích hoạt thay vì xóa.`,
      );
    }

    await this.topicCodeRepo.delete(id);
    return {
      success: true,
      message: `Đã xóa mã tiền tố "${code.maLoai}" thành công`,
    };
  }
}
