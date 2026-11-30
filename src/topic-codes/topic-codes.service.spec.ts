import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { TopicCodesService } from './topic-codes.service';

describe('TopicCodesService - Quản lý tiền tố mã đề tài', () => {
  let service: TopicCodesService;
  let topicCodes: any[];
  let projects: any[];

  beforeEach(() => {
    topicCodes = [
      { id: 1, maLoai: 'SV2025-', tenLoai: 'Sinh viên 2025', moTa: 'Năm 2025', kichHoat: true },
      { id: 2, maLoai: 'SV2024-', tenLoai: 'Sinh viên 2024', moTa: 'Năm 2024', kichHoat: false },
    ];
    projects = [
      { MaDT: 'SV2025-001', TenDT: 'Nghiên cứu AI' },
    ];

    const topicCodeRepo = {
      find: jest.fn(async ({ where }) => {
        if (where?.kichHoat !== undefined) {
          return topicCodes.filter((item) => item.kichHoat === where.kichHoat);
        }
        return topicCodes;
      }),
      findOne: jest.fn(async ({ where }) => {
        if (where?.id !== undefined) {
          return topicCodes.find((item) => item.id === where.id) || null;
        }
        if (where?.maLoai !== undefined) {
          return topicCodes.find((item) => item.maLoai === where.maLoai) || null;
        }
        return null;
      }),
      create: jest.fn((dto) => ({ id: topicCodes.length + 1, ...dto })),
      save: jest.fn(async (entity) => {
        const index = topicCodes.findIndex((item) => item.id === entity.id);
        if (index >= 0) {
          topicCodes[index] = entity;
        } else {
          topicCodes.push(entity);
        }
        return entity;
      }),
      delete: jest.fn(async (id) => {
        const index = topicCodes.findIndex((item) => item.id === id);
        if (index >= 0) {
          topicCodes.splice(index, 1);
          return { affected: 1 };
        }
        return { affected: 0 };
      }),
      createQueryBuilder: jest.fn(() => ({
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn(async () => topicCodes),
      })),
    };

    const projectRepo = {
      count: jest.fn(async ({ where }) => {
        // Handle Like('SV2025-%')
        const prefix = where?.MaDT?._value?.replace('%', '') || '';
        return projects.filter((p) => p.MaDT.startsWith(prefix)).length;
      }),
    };

    service = new TopicCodesService(topicCodeRepo as any, projectRepo as any);
  });

  it('TC-01: Thêm mới loại tiền tố mã đề tài hợp lệ', async () => {
    const result = await service.create({
      maLoai: 'SV2026-',
      tenLoai: 'Đề tài SV 2026',
      moTa: 'Đề tài nghiên cứu khoa học sinh viên năm 2026',
      kichHoat: true,
    });

    expect(result).toMatchObject({
      maLoai: 'SV2026-',
      tenLoai: 'Đề tài SV 2026',
      kichHoat: true,
    });
  });

  it('TC-02: Báo lỗi Conflict khi thêm mã tiền tố bị trùng lặp', async () => {
    await expect(service.create({
      maLoai: 'SV2025-',
      tenLoai: 'Đề tài SV 2025 trùng lặp',
    })).rejects.toBeInstanceOf(ConflictException);
  });

  it('TC-03: Bật / tắt kích hoạt tiền tố mã đề tài', async () => {
    const updated = await service.update(2, { kichHoat: true });
    expect(updated.kichHoat).toBe(true);

    const activeCodes = await service.getActiveCodes();
    expect(activeCodes.some((code) => code.maLoai === 'SV2024-')).toBe(true);
  });

  it('TC-04: Chặn xóa mã tiền tố đang có đề tài sử dụng', async () => {
    await expect(service.delete(1)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('Cho phép xóa mã tiền tố khi chưa có đề tài nào sử dụng', async () => {
    const result = await service.delete(2);
    expect(result.success).toBe(true);
  });
});
