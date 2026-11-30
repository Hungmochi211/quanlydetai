import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { AdjustmentRequestsService } from './adjustment-requests.service';

describe('AdjustmentRequestsService - Phiếu yêu cầu điều chỉnh đề tài', () => {
  let service: AdjustmentRequestsService;
  let project: any;
  let requests: any[];
  let members: any[];
  let users: any[];
  let milestones: any[];

  beforeEach(() => {
    project = {
      MaDT: 'SV2026-001',
      TenDT: 'Hệ thống IoT Nông nghiệp',
      TrangThai: 'Đã phê duyệt',
      MoTa: 'Mô tả cũ',
    };
    requests = [];
    members = [
      { MaDT: 'SV2026-001', TaiKhoan: 'leader01', VaiTroDT: 'Nhóm trưởng' },
      { MaDT: 'SV2026-001', TaiKhoan: 'student02', VaiTroDT: 'Thành viên' },
    ];
    users = [
      { TaiKhoan: 'admin01', VaiTro: 'Admin' },
      { TaiKhoan: 'leader01', VaiTro: 'Sinh viên' },
      { TaiKhoan: 'student02', VaiTro: 'Sinh viên' },
      { TaiKhoan: 'student03', VaiTro: 'Sinh viên' },
    ];
    milestones = [
      { MaMoc: 1, MaDT: 'SV2026-001', TenMoc: 'Thu thập dữ liệu', NgayKetThuc: new Date('2026-06-01') },
    ];

    const requestRepository = {
      findOne: jest.fn(async ({ where }) => {
        if (where?.Id) return requests.find((r) => r.Id === where.Id) || null;
        if (where?.MaDT && where?.TrangThai) {
          return requests.find((r) => r.MaDT === where.MaDT && r.TrangThai === where.TrangThai) || null;
        }
        return null;
      }),
      create: jest.fn((dto) => ({ Id: requests.length + 1, DaApDung: false, ...dto })),
      save: jest.fn(async (entity) => {
        const idx = requests.findIndex((r) => r.Id === entity.Id);
        if (idx >= 0) requests[idx] = entity;
        else requests.push(entity);
        return entity;
      }),
      update: jest.fn(async (id, data) => {
        const item = requests.find((r) => r.Id === id);
        if (item) Object.assign(item, data);
        return { affected: item ? 1 : 0 };
      }),
      delete: jest.fn(async (id) => {
        const idx = requests.findIndex((r) => r.Id === id);
        if (idx >= 0) requests.splice(idx, 1);
        return { affected: 1 };
      }),
    };

    const projectRepository = {
      findOne: jest.fn(async ({ where }) => (where.MaDT === project.MaDT ? project : null)),
      save: jest.fn(async (entity) => {
        project = entity;
        return entity;
      }),
    };

    const memberRepository = {
      findOne: jest.fn(async ({ where }) => {
        return members.find((m) => m.MaDT === where.MaDT && m.TaiKhoan === where.TaiKhoan) || null;
      }),
      find: jest.fn(async ({ where }) => members.filter((m) => m.MaDT === where.MaDT)),
      delete: jest.fn(async () => {
        members = [];
        return { affected: 1 };
      }),
      create: jest.fn((data) => data),
      save: jest.fn(async (data) => {
        const items = Array.isArray(data) ? data : [data];
        members.push(...items);
        return items;
      }),
    };

    const milestoneRepository = {
      findOne: jest.fn(async ({ where }) => {
        return milestones.find((m) => m.MaMoc === where.MaMoc && m.MaDT === where.MaDT) || null;
      }),
      save: jest.fn(async (entity) => entity),
    };

    const documentRepository = {
      delete: jest.fn(async () => ({ affected: 0 })),
    };

    const userRepository = {
      findOne: jest.fn(async ({ where }) => users.find((u) => u.TaiKhoan === where.TaiKhoan) || null),
      findBy: jest.fn(async ({ TaiKhoan }) => {
        const accounts = TaiKhoan?._value || (Array.isArray(TaiKhoan) ? TaiKhoan : [TaiKhoan]);
        return users.filter((u) => accounts.includes(u.TaiKhoan));
      }),
      find: jest.fn(async () => users),
    };

    const notificationsService = {
      create: jest.fn(async () => ({})),
    };

    service = new AdjustmentRequestsService(
      requestRepository as any,
      projectRepository as any,
      memberRepository as any,
      milestoneRepository as any,
      documentRepository as any,
      userRepository as any,
      notificationsService as any,
    );
  });

  it('TC-12.1: Nhóm trưởng gửi phiếu điều chỉnh đề tài ở trạng thái Đã phê duyệt', async () => {
    const result = await service.create(
      'SV2026-001',
      {
        NhomDieuChinh: ['Nội dung nghiên cứu'],
        ThongTinHienTai: 'Mô tả ban đầu',
        NoiDungDeNghi: 'Cập nhật thêm module cảm biến',
        LyDo: 'Phát sinh yêu cầu thực tế',
      },
      'leader01',
    );

    expect(result).toMatchObject({
      MaDT: 'SV2026-001',
      TrangThai: 'Chờ duyệt',
      TaiKhoanNguoiGui: 'leader01',
    });
  });

  it('TC-12.2: Chặn tạo phiếu khi đề tài ở trạng thái Nháp (chưa được phê duyệt)', async () => {
    project.TrangThai = 'Nháp';
    await expect(
      service.create(
        'SV2026-001',
        {
          NhomDieuChinh: ['Nội dung nghiên cứu'],
          ThongTinHienTai: 'A',
          NoiDungDeNghi: 'B',
          LyDo: 'C',
        },
        'leader01',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('TC-12.3: Chặn gửi phiếu mới khi đã có phiếu đang Chờ duyệt', async () => {
    await service.create(
      'SV2026-001',
      {
        NhomDieuChinh: ['Nội dung nghiên cứu'],
        ThongTinHienTai: 'A',
        NoiDungDeNghi: 'B',
        LyDo: 'C',
      },
      'leader01',
    );

    await expect(
      service.create(
        'SV2026-001',
        {
          NhomDieuChinh: ['Tiến độ / mốc thực hiện'],
          ThongTinHienTai: 'A',
          NoiDungDeNghi: 'B',
          LyDo: 'C',
        },
        'leader01',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('TC-13.1: Admin phê duyệt chấp nhận phiếu điều chỉnh', async () => {
    const created = await service.create(
      'SV2026-001',
      {
        NhomDieuChinh: ['Nội dung nghiên cứu'],
        ThongTinHienTai: 'A',
        NoiDungDeNghi: 'B',
        LyDo: 'C',
      },
      'leader01',
    );

    const reviewed = await service.review(
      created.Id,
      { decision: 'accepted' },
      'admin01',
    );

    expect(reviewed.TrangThai).toBe('Đã chấp nhận');
    expect(reviewed.TaiKhoanNguoiXuLy).toBe('admin01');
  });

  it('TC-13.2: Admin từ chối phiếu điều chỉnh bắt buộc phải có lý do', async () => {
    const created = await service.create(
      'SV2026-001',
      {
        NhomDieuChinh: ['Nội dung nghiên cứu'],
        ThongTinHienTai: 'A',
        NoiDungDeNghi: 'B',
        LyDo: 'C',
      },
      'leader01',
    );

    await expect(
      service.review(
        created.Id,
        { decision: 'rejected', reason: '' },
        'admin01',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('TC-13.3: Admin áp dụng thay đổi thành công vào đề tài', async () => {
    const created = await service.create(
      'SV2026-001',
      {
        NhomDieuChinh: ['Nội dung nghiên cứu'],
        ThongTinHienTai: 'Mô tả cũ',
        NoiDungDeNghi: 'Mô tả mới nâng cao',
        LyDo: 'Mở rộng phạm vi',
      },
      'leader01',
    );

    await service.review(created.Id, { decision: 'accepted' }, 'admin01');

    const applied = await service.apply(
      created.Id,
      {
        ThongTinDeTai: {
          MoTa: 'Mô tả mới nâng cao',
        },
      },
      'admin01',
    );

    expect(applied.DaApDung).toBe(true);
    expect(project.MoTa).toBe('Mô tả mới nâng cao');
  });

  it('TC-13.4: Chuẩn hóa đúng mã Khoa (DeTai.ChuyenNganh) và mã Chuyên ngành (DeTai.Khoa), chặn cặp Khoa - Chuyên ngành lệch nhau', async () => {
    const khoaRepo = {
      find: jest.fn(async () => [
        { idChuyenNganh: '7480201', TenChuyenNganh: 'Công nghệ thông tin' },
        { idChuyenNganh: '7640101', TenChuyenNganh: 'Thú y' },
      ]),
    };
    const chuyenNganhRepo = {
      find: jest.fn(async () => [
        { idPhanLoai: 14, TenPhanLoai: 'Công nghệ thông tin', idChuyenNganh: '7480201' },
        { idPhanLoai: 15, TenPhanLoai: 'Công nghệ phần mềm', idChuyenNganh: '7480201' },
        { idPhanLoai: 30, TenPhanLoai: 'Dược lý thú y', idChuyenNganh: '7640101' },
      ]),
    };

    const serviceWithSpec = new AdjustmentRequestsService(
      (service as any).requestRepository,
      (service as any).projectRepository,
      (service as any).memberRepository,
      (service as any).milestoneRepository,
      (service as any).documentRepository,
      (service as any).userRepository,
      (service as any).notificationsService,
      khoaRepo as any,
      chuyenNganhRepo as any,
    );

    const created = await serviceWithSpec.create(
      'SV2026-001',
      {
        NhomDieuChinh: ['Nội dung nghiên cứu: Khoa | Nội dung nghiên cứu: Chuyên ngành'],
        ThongTinHienTai: 'Khoa: Công nghệ thông tin\nChuyên ngành: Công nghệ thông tin',
        NoiDungDeNghi: 'Khoa: Công nghệ thông tin\nChuyên ngành: Công nghệ phần mềm',
        LyDo: 'Điều chỉnh định hướng chuyên sâu',
      },
      'leader01',
    );
    await serviceWithSpec.review(created.Id, { decision: 'accepted' }, 'admin01');

    // Chặn nếu Admin chọn Khoa Thú y (7640101) nhưng Chuyên ngành lại là Công nghệ phần mềm (thuộc 7480201)
    await expect(
      serviceWithSpec.apply(
        created.Id,
        {
          ThongTinDeTai: {
            ChuyenNganh: 'Thú y',
            Khoa: 'Công nghệ phần mềm',
          },
        },
        'admin01',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    // Áp dụng hợp lệ (dù gửi tên hiển thị hay mã ID đều được chuẩn hóa về mã ID chuẩn)
    await serviceWithSpec.apply(
      created.Id,
      {
        ThongTinDeTai: {
          ChuyenNganh: 'Công nghệ thông tin',
          Khoa: 'Công nghệ phần mềm',
        },
      },
      'admin01',
    );

    expect(project.ChuyenNganh).toBe('7480201');
    expect(project.Khoa).toBe('15');
  });
});
