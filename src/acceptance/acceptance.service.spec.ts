import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { AcceptanceService } from './acceptance.service';

describe('AcceptanceService - Nghiệm thu đề tài', () => {
  let service: AcceptanceService;
  let project: any;
  let dossier: any;
  let dossiers: any[];
  let scores: any[];
  let documents: any[];
  let members: any[];
  let councilMembers: any[];
  let councilAssignments: any[];

  beforeEach(() => {
    project = {
      MaDT: 'SV2026-001',
      TenDT: 'Ứng dụng AI nhận diện sâu bệnh',
      TrangThai: 'Chờ nghiệm thu',
      TienDo: 100,
    };
    dossiers = [];
    scores = [];
    documents = [
      { Id: 1, MaDT: 'SV2026-001', MaHoSoNghiemThu: 1, TenGoc: 'BaoCaoTongKet.pdf' },
    ];
    members = [
      { MaDT: 'SV2026-001', TaiKhoan: 'leader01', VaiTroDT: 'Nhóm trưởng' },
      { MaDT: 'SV2026-001', TaiKhoan: 'student02', VaiTroDT: 'Thành viên' },
    ];
    councilAssignments = [
      {
        MaDT: 'SV2026-001',
        MaHoiDong: 10,
        LoaiHoiDong: { NghiepVu: 'scoring' },
      },
    ];
    councilMembers = [
      { MaHoiDong: 10, TaiKhoan: 'chairman01', ChucDanh: 'Chủ tịch' },
      { MaHoiDong: 10, TaiKhoan: 'member01', ChucDanh: 'Ủy viên' },
    ];

    const dossierRepo = {
      findOne: jest.fn(async ({ where }) => {
        if (where?.Id) return dossiers.find((d) => d.Id === where.Id) || null;
        if (where?.MaDT) return dossiers.find((d) => d.MaDT === where.MaDT) || null;
        return null;
      }),
      find: jest.fn(async ({ where }) => dossiers.filter((d) => d.MaDT === where.MaDT)),
      create: jest.fn((dto) => ({ Id: dossiers.length + 1, ...dto })),
      save: jest.fn(async (entity) => {
        const index = dossiers.findIndex((d) => d.Id === entity.Id);
        if (index >= 0) dossiers[index] = entity;
        else dossiers.push(entity);
        return entity;
      }),
      update: jest.fn(async (id, data) => {
        const item = dossiers.find((d) => d.Id === id);
        if (item) Object.assign(item, data);
        return { affected: item ? 1 : 0 };
      }),
      remove: jest.fn(async (entity) => {
        const idx = dossiers.findIndex((d) => d.Id === entity.Id);
        if (idx >= 0) dossiers.splice(idx, 1);
        return entity;
      }),
    };

    const scoreRepo = {
      findOne: jest.fn(async ({ where }) => {
        return scores.find((s) => s.MaHoSoNghiemThu === where.MaHoSoNghiemThu && s.TaiKhoanHoiDong === where.TaiKhoanHoiDong) || null;
      }),
      find: jest.fn(async ({ where }) => {
        return scores.filter((s) => s.MaHoSoNghiemThu === where.MaHoSoNghiemThu);
      }),
      create: jest.fn((dto) => ({ Id: scores.length + 1, ...dto })),
      save: jest.fn(async (entity) => {
        const idx = scores.findIndex((s) => s.Id === entity.Id);
        if (idx >= 0) scores[idx] = entity;
        else scores.push(entity);
        return entity;
      }),
      update: jest.fn(async (id, data) => {
        const item = scores.find((s) => s.Id === id);
        if (item) Object.assign(item, data);
        return { affected: item ? 1 : 0 };
      }),
    };

    const projectRepo = {
      findOne: jest.fn(async ({ where }) => (where.MaDT === project.MaDT ? project : null)),
      save: jest.fn(async (entity) => {
        project = entity;
        return entity;
      }),
    };

    const memberRepo = {
      findOne: jest.fn(async ({ where }) => {
        return members.find((m) => m.MaDT === where.MaDT && m.TaiKhoan === where.TaiKhoan) || null;
      }),
    };

    const documentRepo = {
      count: jest.fn(async ({ where }) => {
        return documents.filter((doc) => doc.MaHoSoNghiemThu === where.MaHoSoNghiemThu).length;
      }),
    };

    const assignmentRepo = {
      find: jest.fn(async ({ where }) => {
        return councilAssignments.filter((a) => a.MaDT === where.MaDT);
      }),
    };

    const councilMemberRepo = {
      find: jest.fn(async ({ where }) => {
        if (!where?.MaHoiDong) return councilMembers;
        const ids = where.MaHoiDong?._value || (Array.isArray(where.MaHoiDong) ? where.MaHoiDong : [where.MaHoiDong]);
        return councilMembers.filter((m) => ids.includes(m.MaHoiDong));
      }),
      findOne: jest.fn(async ({ where }) => {
        const conditions = Array.isArray(where) ? where : [where];
        return (
          councilMembers.find((m) =>
            conditions.some(
              (c) =>
                (!c.MaHoiDong || c.MaHoiDong === m.MaHoiDong) &&
                (!c.TaiKhoan || c.TaiKhoan === m.TaiKhoan),
            ),
          ) || null
        );
      }),
    };

    const notifications = {
      create: jest.fn(async () => ({})),
    };

    service = new AcceptanceService(
      dossierRepo as any,
      scoreRepo as any,
      projectRepo as any,
      memberRepo as any,
      documentRepo as any,
      assignmentRepo as any,
      councilMemberRepo as any,
      notifications as any,
    );
  });

  it('TC-14.1: Chỉ cho phép tạo hồ sơ nghiệm thu khi đề tài ở trạng thái Chờ nghiệm thu', async () => {
    project.TrangThai = 'Đang thực hiện';
    await expect(
      service.createDraft('SV2026-001', { GhiChu: 'Nộp hồ sơ' }, 'leader01'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('TC-14.2: Thành viên thường không được tạo hồ sơ nghiệm thu', async () => {
    await expect(
      service.createDraft('SV2026-001', { GhiChu: 'Nộp hồ sơ' }, 'student02'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('TC-14.3: Tạo hồ sơ nghiệm thu thành công ở trạng thái Nháp', async () => {
    const created = await service.createDraft('SV2026-001', { GhiChu: 'Hồ sơ bản 1' }, 'leader01');
    expect(created.TrangThai).toBe('Nháp');
    expect(created.MaDT).toBe('SV2026-001');
  });

  it('TC-14.4: Nộp hồ sơ nghiệm thu chuyển trạng thái sang Đang chấm và đề tài sang Đang nghiệm thu', async () => {
    const created = await service.createDraft('SV2026-001', { GhiChu: 'Hồ sơ' }, 'leader01');
    const submitted = await service.submit(created.Id, 'leader01');

    expect(submitted.TrangThai).toBe('Đang chấm');
    expect(project.TrangThai).toBe('Đang nghiệm thu');
  });

  it('TC-14.5: Thành viên hội đồng chấm điểm và tự động tính điểm trung bình', async () => {
    const created = await service.createDraft('SV2026-001', { GhiChu: 'Hồ sơ' }, 'leader01');
    await service.submit(created.Id, 'leader01');

    await service.submitScore(created.Id, { Diem: 9.0, NhanXet: 'Xuất sắc' }, 'chairman01');
    await service.submitScore(created.Id, { Diem: 8.0, NhanXet: 'Tốt' }, 'member01');

    expect(scores.length).toBe(2);
    expect(scores.find((s) => s.TaiKhoanHoiDong === 'chairman01')?.Diem).toBe(9.0);
    expect(scores.find((s) => s.TaiKhoanHoiDong === 'member01')?.Diem).toBe(8.0);
  });

  it('TC-14.6: Chủ tịch hội đồng chốt kết quả nghiệm thu thành công (Đạt)', async () => {
    const created = await service.createDraft('SV2026-001', { GhiChu: 'Hồ sơ' }, 'leader01');
    await service.submit(created.Id, 'leader01');

    await service.submitScore(created.Id, { Diem: 8.5, NhanXet: 'Rất tốt' }, 'chairman01');
    await service.submitScore(created.Id, { Diem: 8.5, NhanXet: 'Đạt yêu cầu' }, 'member01');

    const finalized = await service.finalize(
      created.Id,
      {
        DiemCuoiCung: 8.5,
        ChatLuong: 'Tốt',
        KetQua: 'Đạt',
        NhanXetChuTich: 'Hội đồng nhất trí nghiệm thu loại Tốt',
      },
      'chairman01',
    );

    expect(finalized.TrangThai).toBe('Đã chốt');
    expect(finalized.KetQuaCuoiCung).toBe('Đạt');
    expect(project.TrangThai).toBe('Đã nghiệm thu');
  });

  it('TC-14.7: Thành viên không phải Chủ tịch không được quyền chốt nghiệm thu', async () => {
    const created = await service.createDraft('SV2026-001', { GhiChu: 'Hồ sơ' }, 'leader01');
    await service.submit(created.Id, 'leader01');

    await service.submitScore(created.Id, { Diem: 8.5, NhanXet: 'Tốt' }, 'chairman01');
    await service.submitScore(created.Id, { Diem: 8.5, NhanXet: 'Tốt' }, 'member01');

    await expect(
      service.finalize(
        created.Id,
        {
          DiemCuoiCung: 8.5,
          ChatLuong: 'Tốt',
          KetQua: 'Đạt',
          NhanXetChuTich: 'Không có quyền',
        },
        'member01',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
