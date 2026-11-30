import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ProjectService } from './project.service';

describe('ProjectService - Quản lý và xét duyệt đề tài', () => {
  let service: ProjectService;
  let project: any;
  let approvals: any[];
  let approvalHistory: any[];
  let members: any[];
  let allProjects: any[];

  beforeEach(() => {
    project = { MaDT: 'DT01', TenDT: 'Đề tài 01', TrangThai: 'Chờ phê duyệt', NgayXetDuyet: null };
    allProjects = [project];
    approvals = [];
    approvalHistory = [];
    members = [
      { MaDT: 'DT01', TaiKhoan: 'leader', VaiTroDT: 'Nhóm trưởng' },
      { MaDT: 'DT01', TaiKhoan: 'member', VaiTroDT: 'Thành viên' },
    ];
    let nextApprovalId = 1;

    const projectRepository = {
      findOne: jest.fn(async ({ where }) => {
        return allProjects.find((p) => p.MaDT === where.MaDT) || null;
      }),
      create: jest.fn((data) => ({ ...data })),
      save: jest.fn(async (entity) => {
        const idx = allProjects.findIndex((p) => p.MaDT === entity.MaDT);
        if (idx >= 0) allProjects[idx] = entity;
        else allProjects.push(entity);
        return entity;
      }),
      delete: jest.fn(async ({ MaDT }) => {
        const idx = allProjects.findIndex((p) => p.MaDT === MaDT);
        if (idx >= 0) allProjects.splice(idx, 1);
        return { affected: 1 };
      }),
    };

    const memberRepository = {
      findOne: jest.fn(async ({ where }) => {
        return (
          members.find(
            (m) =>
              (!where.MaDT || m.MaDT === where.MaDT) &&
              (!where.TaiKhoan || m.TaiKhoan === where.TaiKhoan) &&
              (!where.VaiTroDT || m.VaiTroDT.trim() === where.VaiTroDT.trim()),
          ) || null
        );
      }),
      find: jest.fn(async ({ where }) => members.filter((m) => m.MaDT === where.MaDT)),
      create: jest.fn((data) => ({ ...data })),
      save: jest.fn(async (data) => {
        const items = Array.isArray(data) ? data : [data];
        members.push(...items);
        return items;
      }),
      delete: jest.fn(async ({ MaDT }) => {
        members = members.filter((m) => m.MaDT !== MaDT);
        return { affected: 1 };
      }),
    };

    const approvalRepository = {
      create: jest.fn((data) => data),
      delete: jest.fn(async (where) => {
        approvals = approvals.filter(
          (approval) => !Object.entries(where).every(([key, value]) => approval[key] === value),
        );
      }),
      count: jest.fn(async ({ where }) => approvals.filter((approval) => approval.MaDT === where.MaDT).length),
      save: jest.fn(async (entityOrEntities) => {
        const entities = Array.isArray(entityOrEntities) ? entityOrEntities : [entityOrEntities];
        for (const entity of entities) {
          if (!entity.Id) entity.Id = nextApprovalId++;
          const index = approvals.findIndex((approval) => approval.Id === entity.Id);
          if (index >= 0) approvals[index] = entity;
          else approvals.push(entity);
        }
        return Array.isArray(entityOrEntities) ? entities : entities[0];
      }),
      findOne: jest.fn(async ({ where }) =>
        approvals.find((approval) =>
          Object.entries(where).every(([key, value]) => approval[key] === value),
        ) ?? null,
      ),
      find: jest.fn(async ({ where }) => approvals.filter((approval) => approval.MaDT === where.MaDT)),
    };

    const allUsers = [
      { TaiKhoan: 'committee-1', VaiTro: 'Hội đồng xét duyệt', TenDayDu: 'Hội đồng 1' },
      { TaiKhoan: 'committee-2', VaiTro: 'Hội đồng xét duyệt', TenDayDu: 'Hội đồng 2' },
      { TaiKhoan: 'scorer-1', VaiTro: 'Hội đồng chấm điểm', TenDayDu: 'Chấm điểm 1' },
      { TaiKhoan: 'lecturer01', VaiTro: 'Giảng viên', TenDayDu: 'Thầy Hướng Dẫn' },
      { TaiKhoan: 'student01', VaiTro: 'Sinh viên', TenDayDu: 'Sinh viên 1' },
      { TaiKhoan: 'student02', VaiTro: 'Sinh viên', TenDayDu: 'Sinh viên 2' },
      { TaiKhoan: 'leader', VaiTro: 'Sinh viên', TenDayDu: 'Nhóm trưởng' },
      { TaiKhoan: 'member', VaiTro: 'Sinh viên', TenDayDu: 'Thành viên' },
      { TaiKhoan: 'admin', VaiTro: 'Admin', TenDayDu: 'Quản trị viên' },
    ];

    const userRepository = {
      find: jest.fn(async () => allUsers),
      findOne: jest.fn(async ({ where }) => allUsers.find((u) => u.TaiKhoan === where.TaiKhoan) || null),
      findBy: jest.fn(async ({ TaiKhoan }) => {
        const accounts = TaiKhoan?._value || (Array.isArray(TaiKhoan) ? TaiKhoan : [TaiKhoan]);
        return allUsers.filter((u) => accounts.includes(u.TaiKhoan));
      }),
    };

    const approvalHistoryRepository = {
      create: jest.fn((data) => data),
      find: jest.fn(async () => approvalHistory),
      save: jest.fn(async (entities) => {
        approvalHistory.push(...(Array.isArray(entities) ? entities : [entities]));
        return entities;
      }),
    };

    const councilAssignments = [
      {
        MaDT: 'DT01',
        MaHoiDong: 8,
        MaLoaiHoiDong: 2,
        LoaiHoiDong: { NghiepVu: 'approval' },
      },
      {
        MaDT: 'DT01',
        MaHoiDong: 10,
        MaLoaiHoiDong: 4,
        LoaiHoiDong: { NghiepVu: 'scoring' },
      },
    ];

    const advisorRepository = {
      findOne: jest.fn(async ({ where }) => {
        const id = Array.isArray(where) ? where[0]?.idNguoiHD || where[1]?.TaiKhoan : where?.idNguoiHD || where?.TaiKhoan;
        if (id === 'lecturer01') {
          return {
            idNguoiHD: 'lecturer01',
            TaiKhoan: 'lecturer01',
            NguoiDung: { TaiKhoan: 'lecturer01', VaiTro: 'Giảng viên' },
          };
        }
        return null;
      }),
      create: jest.fn((data) => data),
      save: jest.fn(async (data) => data),
    };

    service = new ProjectService(
      projectRepository as any,
      memberRepository as any,
      approvalRepository as any,
      approvalHistoryRepository as any,
      userRepository as any,
      { delete: jest.fn(async () => ({ affected: 0 })) } as any,
      {
        findOne: jest.fn(async ({ where }) => councilAssignments.find((item) =>
          item.MaDT === where.MaDT && item.MaHoiDong === where.MaHoiDong,
        ) ?? null),
        find: jest.fn(async ({ where }) => councilAssignments.filter((item) => item.MaDT === where.MaDT)),
        create: jest.fn((data) => data),
        save: jest.fn(async (data) => data),
      } as any,
      { find: jest.fn(async ({ where }: any) => where?.MaHoiDong === 10
        ? [{ NguoiDung: { TaiKhoan: 'scorer-1' } }]
        : [{ NguoiDung: { TaiKhoan: 'committee-1' } }, { NguoiDung: { TaiKhoan: 'committee-2' } }]) } as any,
      { findOne: jest.fn(async () => null) } as any,
      { find: jest.fn(async () => []) } as any,
      { findBy: jest.fn(async () => []) } as any,
      advisorRepository as any,
      { create: jest.fn() } as any,
    );
  });

  describe('Đăng ký & Cập nhật đề tài', () => {
    it('TC-05/TC-07: Đăng ký đề tài mới thành công ở trạng thái Nháp', async () => {
      const result = await service.registerProject(
        { TaiKhoan: 'leader' },
        {
          MaDT: 'SV2026-001',
          TenDT: 'Ứng dụng AI trong nông nghiệp',
          ChuyenNganh: 'CNTT',
          Khoa: '1',
          PhanLoai: 'Sinh viên',
          idNguoiHD: 'lecturer01',
          MoTa: 'Mô tả chi tiết',
          ThanhVienIds: ['student01', 'student02'],
        },
      );

      expect(result.message).toContain('đã được gửi');
      const savedProject = allProjects.find((p) => p.MaDT === 'SV2026-001');
      expect(savedProject).toBeDefined();
      expect(savedProject?.TrangThai).toBe('Nháp');
      expect(savedProject?.TienDo).toBe(0);
    });

    it('Chặn đăng ký khi mã đề tài đã tồn tại', async () => {
      await expect(
        service.registerProject(
          { TaiKhoan: 'leader' },
          {
            MaDT: 'DT01',
            TenDT: 'Trùng mã đề tài',
            ChuyenNganh: 'CNTT',
            Khoa: '1',
            PhanLoai: 'Sinh viên',
            idNguoiHD: 'lecturer01',
            MoTa: 'Mô tả',
            ThanhVienIds: [],
          },
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('Chặn đăng ký khi người hướng dẫn không phải Giảng viên', async () => {
      await expect(
        service.registerProject(
          { TaiKhoan: 'leader' },
          {
            MaDT: 'SV2026-002',
            TenDT: 'Đề tài test',
            ChuyenNganh: 'CNTT',
            Khoa: '1',
            PhanLoai: 'Sinh viên',
            idNguoiHD: 'student01',
            MoTa: 'Mô tả',
            ThanhVienIds: [],
          },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('Chặn đăng ký khi thành viên nhóm không phải Sinh viên', async () => {
      await expect(
        service.registerProject(
          { TaiKhoan: 'leader' },
          {
            MaDT: 'SV2026-003',
            TenDT: 'Đề tài test',
            ChuyenNganh: 'CNTT',
            Khoa: '1',
            PhanLoai: 'Sinh viên',
            idNguoiHD: 'lecturer01',
            MoTa: 'Mô tả',
            ThanhVienIds: ['committee-1'],
          },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('Cập nhật đề tài thành công khi ở trạng thái Nháp', async () => {
      project.TrangThai = 'Nháp';
      const updated = await service.updateProject(
        'DT01',
        { TenDT: 'Tên đề tài đã sửa', MoTa: 'Mô tả mới' },
        'leader',
      );
      expect(updated.TenDT).toBe('Tên đề tài đã sửa');
      expect(updated.MoTa).toBe('Mô tả mới');
    });

    it('Chặn cập nhật đề tài khi đã gửi hội đồng xét duyệt', async () => {
      project.TrangThai = 'Chờ phê duyệt';
      approvals.push({ Id: 1, MaDT: 'DT01', LoaiHoiDong: 'Xét duyệt' });

      await expect(
        service.updateProject('DT01', { TenDT: 'Sửa tên' }, 'leader'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('Xét duyệt đề tài qua Hội đồng', () => {
    it('không cho thành viên thường thao tác của nhóm trưởng', async () => {
      await expect(service.ensureProjectLeader('DT01', 'member')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('chỉ bắt đầu đề tài sau khi toàn bộ hội đồng đã phê duyệt', async () => {
      await service.submitForApproval('DT01', 'leader', { councilType: 'approval' });

      const firstReview = await service.reviewProject('DT01', 'committee-1', {
        decision: 'approved',
      });
      expect(firstReview).toMatchObject({
        projectStatus: 'Chờ phê duyệt',
        totalReviewers: 2,
        approvedReviewers: 1,
        allApproved: false,
      });

      const finalReview = await service.reviewProject('DT01', 'committee-2', {
        decision: 'approved',
      });
      expect(finalReview).toMatchObject({
        projectStatus: 'Đã phê duyệt',
        totalReviewers: 2,
        approvedReviewers: 2,
        allApproved: true,
      });
    });

    it('chuyển đề tài sang từ chối nếu một hội đồng từ chối', async () => {
      await service.submitForApproval('DT01', 'leader', { councilType: 'approval' });

      const result = await service.reviewProject('DT01', 'committee-1', {
        decision: 'rejected',
        note: 'Cần bổ sung hồ sơ',
      });

      expect(result).toMatchObject({
        projectStatus: 'Từ chối',
        approvedReviewers: 0,
        allApproved: false,
      });
    });

    it('không cho phép nhóm trưởng gửi lại cùng một đề tài khi chưa có ai từ chối', async () => {
      await service.submitForApproval('DT01', 'leader', { councilType: 'approval' });

      await expect(service.submitForApproval('DT01', 'leader', { councilType: 'approval' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('chỉ tạo lại phiếu của thành viên từ chối khi nhóm trưởng gửi lại', async () => {
      await service.submitForApproval('DT01', 'leader', { councilType: 'approval' });
      await service.reviewProject('DT01', 'committee-2', { decision: 'approved' });
      await service.reviewProject('DT01', 'committee-1', {
        decision: 'rejected',
        note: 'Bổ sung thuyết minh',
      });

      await service.submitForApproval('DT01', 'leader', { councilType: 'approval' });

      expect(project.TrangThai).toBe('Chờ phê duyệt');
      expect(approvalHistory).toEqual(expect.arrayContaining([
        expect.objectContaining({
          MaDT: 'DT01',
          LanXetDuyet: 1,
          TaiKhoanHoiDong: 'committee-1',
          TrangThai: 'Từ chối',
          GhiChu: 'Bổ sung thuyết minh',
        }),
      ]));
      expect(approvalHistory).toHaveLength(1);
      expect(approvals).toEqual(expect.arrayContaining([
        expect.objectContaining({
          TaiKhoanHoiDong: 'committee-1',
          TrangThai: 'Chờ phê duyệt',
        }),
        expect.objectContaining({
          TaiKhoanHoiDong: 'committee-2',
          TrangThai: 'Đã phê duyệt',
        }),
      ]));
    });

    it('gửi lại đúng một phiếu cho thành viên hội đồng đã từ chối', async () => {
      await service.submitForApproval('DT01', 'leader', { councilType: 'approval' });
      await service.reviewProject('DT01', 'committee-1', {
        decision: 'rejected',
        note: 'Bổ sung mục tiêu',
      });

      await service.resendApprovalToReviewer(
        'DT01',
        'committee-1',
        'leader',
        'Đã cập nhật mục tiêu',
      );

      expect(approvalHistory).toHaveLength(1);
      expect(approvals).toEqual(expect.arrayContaining([
        expect.objectContaining({
          TaiKhoanHoiDong: 'committee-1',
          TrangThai: 'Chờ phê duyệt',
          GhiChu: 'Đã cập nhật mục tiêu',
        }),
        expect.objectContaining({
          TaiKhoanHoiDong: 'committee-2',
          TrangThai: 'Chờ phê duyệt',
        }),
      ]));
    });

    it('xóa được đề tài Nháp sau khi xóa các thành viên và tài liệu liên quan', async () => {
      project.TrangThai = 'Nháp';

      await expect(service.deleteProject('DT01', 'leader')).resolves.toMatchObject({ affected: 1 });
    });

    it('chuyển đề tài sang Chờ nghiệm thu khi tiến độ đạt 100%', async () => {
      const result = await service.updateTienDoProject('DT01', 100);

      expect(result).toMatchObject({ TienDo: 100, TrangThai: 'Chờ nghiệm thu' });
    });

    it('không cho gửi Hội đồng chấm điểm khi đề tài chưa được phê duyệt', async () => {
      await expect(service.submitForApproval('DT01', 'leader', { councilType: 'scoring' }))
        .rejects.toBeInstanceOf(BadRequestException);
    });

    it('cho gửi Hội đồng chấm điểm một lần sau khi đề tài đã được phê duyệt', async () => {
      project.TrangThai = 'Đã phê duyệt';

      const result = await service.submitForApproval('DT01', 'leader', { councilType: 'scoring' });
      expect(result.reviewers).toEqual(expect.arrayContaining([
        expect.objectContaining({ account: 'scorer-1', LoaiHoiDong: 'Chấm điểm' }),
      ]));

      await expect(service.submitForApproval('DT01', 'leader', { councilType: 'scoring' }))
        .rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
