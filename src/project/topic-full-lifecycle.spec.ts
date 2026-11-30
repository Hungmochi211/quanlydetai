import { BadRequestException } from '@nestjs/common';
import { TopicCodesService } from '../topic-codes/topic-codes.service';
import { ProjectService } from './project.service';
import { CouncilsService } from '../councils/councils.service';
import { AcceptanceService } from '../acceptance/acceptance.service';
import { AdjustmentRequestsService } from '../adjustment-requests/adjustment-requests.service';

describe('Toàn bộ luồng vòng đời đề tài (Full Topic Lifecycle Flow)', () => {
  // Services
  let topicCodesService: TopicCodesService;
  let projectService: ProjectService;
  let councilsService: CouncilsService;
  let acceptanceService: AcceptanceService;
  let adjustmentService: AdjustmentRequestsService;

  // Shared in-memory data store
  let topicCodes: any[];
  let projects: any[];
  let projectMembers: any[];
  let approvals: any[];
  let approvalHistory: any[];
  let councilTypes: any[];
  let councils: any[];
  let councilMembers: any[];
  let councilAssignments: any[];
  let adjustmentRequests: any[];
  let dossiers: any[];
  let acceptanceScores: any[];
  let documents: any[];
  let users: any[];
  let advisors: any[];

  beforeEach(() => {
    topicCodes = [];
    projects = [];
    projectMembers = [];
    approvals = [];
    approvalHistory = [];
    councilTypes = [
      { MaLoaiHoiDong: 1, TenLoaiHoiDong: 'Hội đồng xét duyệt', NghiepVu: 'approval' },
      { MaLoaiHoiDong: 2, TenLoaiHoiDong: 'Hội đồng nghiệm thu', NghiepVu: 'scoring' },
    ];
    councils = [];
    councilMembers = [];
    councilAssignments = [];
    adjustmentRequests = [];
    dossiers = [];
    acceptanceScores = [];
    documents = [];
    let nextId = 1;

    users = [
      { TaiKhoan: 'admin01', VaiTro: 'Admin', TenDayDu: 'Quản trị viên' },
      { TaiKhoan: 'gv_huongdan', VaiTro: 'Giảng viên', TenDayDu: 'TS. Nguyễn Văn Hướng Dẫn' },
      { TaiKhoan: 'sv_nhomtruong', VaiTro: 'Sinh viên', TenDayDu: 'Trần Văn Trưởng' },
      { TaiKhoan: 'sv_thanhvien', VaiTro: 'Sinh viên', TenDayDu: 'Lê Văn Viên' },
      { TaiKhoan: 'hd_chutich', VaiTro: 'Giảng viên', TenDayDu: 'PGS. TS. Trần Chủ Tịch' },
      { TaiKhoan: 'hd_thukhy', VaiTro: 'Giảng viên', TenDayDu: 'ThS. Hoàng Thư Ký' },
    ];

    advisors = [
      {
        idNguoiHD: 'gv_huongdan',
        TaiKhoan: 'gv_huongdan',
        NguoiDung: users.find((u) => u.TaiKhoan === 'gv_huongdan'),
      },
    ];

    // Notification mock
    const notificationsService = {
      create: jest.fn(async () => ({})),
    };

    // Repositories
    const topicCodeRepo = {
      find: jest.fn(async ({ where }) => {
        if (where?.kichHoat !== undefined) return topicCodes.filter((t) => t.kichHoat === where.kichHoat);
        return topicCodes;
      }),
      findOne: jest.fn(async ({ where }) => {
        if (where?.id) return topicCodes.find((t) => t.id === where.id) || null;
        if (where?.maLoai) return topicCodes.find((t) => t.maLoai === where.maLoai) || null;
        return null;
      }),
      create: jest.fn((dto) => ({ id: nextId++, ...dto })),
      save: jest.fn(async (entity) => {
        const idx = topicCodes.findIndex((t) => t.id === entity.id);
        if (idx >= 0) topicCodes[idx] = entity;
        else topicCodes.push(entity);
        return entity;
      }),
      delete: jest.fn(async (id) => {
        topicCodes = topicCodes.filter((t) => t.id !== id);
        return { affected: 1 };
      }),
    };

    const projectRepo = {
      findOne: jest.fn(async ({ where }) => {
        const ma = where?.MaDT;
        return projects.find((p) => p.MaDT === ma) || null;
      }),
      create: jest.fn((data) => ({ ...data })),
      save: jest.fn(async (entity) => {
        const idx = projects.findIndex((p) => p.MaDT === entity.MaDT);
        if (idx >= 0) projects[idx] = entity;
        else projects.push(entity);
        return entity;
      }),
      count: jest.fn(async ({ where }) => {
        const prefix = where?.MaDT?._value?.replace('%', '') || '';
        return projects.filter((p) => p.MaDT.startsWith(prefix)).length;
      }),
      delete: jest.fn(async ({ MaDT }) => {
        projects = projects.filter((p) => p.MaDT !== MaDT);
        return { affected: 1 };
      }),
    };

    const projectMemberRepo = {
      findOne: jest.fn(async ({ where }) => {
        return (
          projectMembers.find(
            (m) =>
              (!where.MaDT || m.MaDT === where.MaDT) &&
              (!where.TaiKhoan || m.TaiKhoan === where.TaiKhoan) &&
              (!where.VaiTroDT || m.VaiTroDT.trim() === where.VaiTroDT.trim()),
          ) || null
        );
      }),
      find: jest.fn(async ({ where }) => projectMembers.filter((m) => m.MaDT === where.MaDT)),
      create: jest.fn((data) => ({ ...data })),
      save: jest.fn(async (data) => {
        const items = Array.isArray(data) ? data : [data];
        projectMembers.push(...items);
        return items;
      }),
      delete: jest.fn(async ({ MaDT }) => {
        projectMembers = projectMembers.filter((m) => m.MaDT !== MaDT);
        return { affected: 1 };
      }),
    };

    const approvalRepo = {
      create: jest.fn((data) => ({ Id: nextId++, ...data })),
      delete: jest.fn(async (where) => {
        approvals = approvals.filter(
          (a) => !Object.entries(where).every(([k, v]) => a[k] === v),
        );
      }),
      count: jest.fn(async ({ where }) => {
        return approvals.filter((a) => (!where.MaDT || a.MaDT === where.MaDT) && (!where.LoaiHoiDong || a.LoaiHoiDong === where.LoaiHoiDong)).length;
      }),
      save: jest.fn(async (entityOrEntities) => {
        const list = Array.isArray(entityOrEntities) ? entityOrEntities : [entityOrEntities];
        for (const item of list) {
          if (!item.Id) item.Id = nextId++;
          const idx = approvals.findIndex((a) => a.Id === item.Id);
          if (idx >= 0) approvals[idx] = item;
          else approvals.push(item);
        }
        return Array.isArray(entityOrEntities) ? list : list[0];
      }),
      findOne: jest.fn(async ({ where }) => {
        return (
          approvals.find((a) =>
            Object.entries(where).every(([k, v]) => a[k] === v),
          ) || null
        );
      }),
      find: jest.fn(async ({ where }) => {
        return approvals.filter(
          (a) =>
            (!where.MaDT || a.MaDT === where.MaDT) &&
            (!where.LoaiHoiDong || a.LoaiHoiDong === where.LoaiHoiDong),
        );
      }),
    };

    const approvalHistoryRepo = {
      create: jest.fn((data) => ({ Id: nextId++, ...data })),
      find: jest.fn(async () => approvalHistory),
      save: jest.fn(async (entities) => {
        const list = Array.isArray(entities) ? entities : [entities];
        approvalHistory.push(...list);
        return entities;
      }),
    };

    const userRepo = {
      find: jest.fn(async () => users),
      findOne: jest.fn(async ({ where }) => users.find((u) => u.TaiKhoan === where.TaiKhoan) || null),
      findBy: jest.fn(async ({ TaiKhoan }) => {
        const accounts = TaiKhoan?._value || (Array.isArray(TaiKhoan) ? TaiKhoan : [TaiKhoan]);
        return users.filter((u) => accounts.includes(u.TaiKhoan));
      }),
    };

    const advisorRepo = {
      findOne: jest.fn(async ({ where }) => {
        const id = Array.isArray(where) ? where[0]?.idNguoiHD || where[1]?.TaiKhoan : where?.idNguoiHD || where?.TaiKhoan;
        return advisors.find((a) => a.idNguoiHD === id || a.TaiKhoan === id) || null;
      }),
      create: jest.fn((data) => data),
      save: jest.fn(async (data) => data),
    };

    const councilRepo = {
      findOne: jest.fn(async ({ where }) => {
        const council = councils.find((c) => c.MaHoiDong === where.MaHoiDong);
        if (!council) return null;
        return {
          ...council,
          LoaiHoiDong: councilTypes.find((t) => t.MaLoaiHoiDong === council.MaLoaiHoiDong),
          ThanhVienHoiDong: councilMembers
            .filter((m) => m.MaHoiDong === council.MaHoiDong)
            .map((m) => ({ ...m, NguoiDung: users.find((u) => u.TaiKhoan === m.TaiKhoan) })),
          HoiDongDeTai: councilAssignments.filter((a) => a.MaHoiDong === council.MaHoiDong),
        };
      }),
      create: jest.fn((data) => ({ MaHoiDong: nextId++, ...data })),
      save: jest.fn(async (entity) => {
        councils.push(entity);
        return entity;
      }),
    };

    const councilMemberRepo = {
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
      find: jest.fn(async ({ where }) => {
        if (!where?.MaHoiDong) {
          return councilMembers.map((m) => ({
            ...m,
            NguoiDung: users.find((u) => u.TaiKhoan === m.TaiKhoan),
          }));
        }
        const ids = where.MaHoiDong?._value || (Array.isArray(where.MaHoiDong) ? where.MaHoiDong : [where.MaHoiDong]);
        return councilMembers
          .filter((m) => ids.includes(m.MaHoiDong))
          .map((m) => ({
            ...m,
            NguoiDung: users.find((u) => u.TaiKhoan === m.TaiKhoan),
          }));
      }),
      create: jest.fn((data) => data),
      save: jest.fn(async (data) => {
        councilMembers.push(data);
        return data;
      }),
      delete: jest.fn(async () => ({ affected: 1 })),
    };

    const councilAssignmentRepo = {
      count: jest.fn(async ({ where }) => councilAssignments.filter((a) => a.MaHoiDong === where.MaHoiDong).length),
      findOne: jest.fn(async ({ where }) => {
        return (
          councilAssignments.find((a) =>
            Object.entries(where).every(([k, v]) => a[k] === v),
          ) || null
        );
      }),
      find: jest.fn(async ({ where }) => {
        return councilAssignments
          .filter((a) => !where?.MaDT || a.MaDT === where.MaDT)
          .map((a) => ({
            ...a,
            LoaiHoiDong: councilTypes.find((t) => t.MaLoaiHoiDong === a.MaLoaiHoiDong),
          }));
      }),
      create: jest.fn((data) => data),
      save: jest.fn(async (data) => {
        councilAssignments.push(data);
        return data;
      }),
    };

    const councilTypeRepo = {
      find: jest.fn(async () => councilTypes),
      findOne: jest.fn(async ({ where }) => councilTypes.find((t) => t.MaLoaiHoiDong === where.MaLoaiHoiDong) || null),
    };

    const documentRepo = {
      count: jest.fn(async ({ where }) => {
        return documents.filter((d) => (!where.MaHoSoNghiemThu || d.MaHoSoNghiemThu === where.MaHoSoNghiemThu)).length;
      }),
      delete: jest.fn(async () => ({ affected: 0 })),
    };

    const requestRepo = {
      findOne: jest.fn(async ({ where }) => {
        if (where?.Id) return adjustmentRequests.find((r) => r.Id === where.Id) || null;
        if (where?.MaDT && where?.TrangThai) {
          return adjustmentRequests.find((r) => r.MaDT === where.MaDT && r.TrangThai === where.TrangThai) || null;
        }
        return null;
      }),
      create: jest.fn((dto) => ({ Id: nextId++, DaApDung: false, ...dto })),
      save: jest.fn(async (entity) => {
        const idx = adjustmentRequests.findIndex((r) => r.Id === entity.Id);
        if (idx >= 0) adjustmentRequests[idx] = entity;
        else adjustmentRequests.push(entity);
        return entity;
      }),
      update: jest.fn(async (id, data) => {
        const item = adjustmentRequests.find((r) => r.Id === id);
        if (item) Object.assign(item, data);
        return { affected: item ? 1 : 0 };
      }),
      delete: jest.fn(async () => ({ affected: 1 })),
    };

    const dossierRepo = {
      findOne: jest.fn(async ({ where }) => {
        if (where?.Id) return dossiers.find((d) => d.Id === where.Id) || null;
        if (where?.MaDT) return dossiers.find((d) => d.MaDT === where.MaDT) || null;
        return null;
      }),
      find: jest.fn(async ({ where }) => dossiers.filter((d) => d.MaDT === where.MaDT)),
      create: jest.fn((dto) => ({ Id: nextId++, ...dto })),
      save: jest.fn(async (entity) => {
        const idx = dossiers.findIndex((d) => d.Id === entity.Id);
        if (idx >= 0) dossiers[idx] = entity;
        else dossiers.push(entity);
        return entity;
      }),
      update: jest.fn(async (id, data) => {
        const item = dossiers.find((d) => d.Id === id);
        if (item) Object.assign(item, data);
        return { affected: item ? 1 : 0 };
      }),
      remove: jest.fn(async (entity) => {
        dossiers = dossiers.filter((d) => d.Id !== entity.Id);
        return entity;
      }),
    };

    const scoreRepo = {
      findOne: jest.fn(async ({ where }) => {
        return acceptanceScores.find((s) => s.MaHoSoNghiemThu === where.MaHoSoNghiemThu && s.TaiKhoanHoiDong === where.TaiKhoanHoiDong) || null;
      }),
      find: jest.fn(async ({ where }) => acceptanceScores.filter((s) => s.MaHoSoNghiemThu === where.MaHoSoNghiemThu)),
      create: jest.fn((dto) => ({ Id: nextId++, ...dto })),
      save: jest.fn(async (entity) => {
        const idx = acceptanceScores.findIndex((s) => s.Id === entity.Id);
        if (idx >= 0) acceptanceScores[idx] = entity;
        else acceptanceScores.push(entity);
        return entity;
      }),
      update: jest.fn(async (id, data) => {
        const item = acceptanceScores.find((s) => s.Id === id);
        if (item) Object.assign(item, data);
        return { affected: item ? 1 : 0 };
      }),
    };

    // Instantiate Services
    topicCodesService = new TopicCodesService(topicCodeRepo as any, projectRepo as any);

    projectService = new ProjectService(
      projectRepo as any,
      projectMemberRepo as any,
      approvalRepo as any,
      approvalHistoryRepo as any,
      userRepo as any,
      documentRepo as any,
      councilAssignmentRepo as any,
      councilMemberRepo as any,
      { findOne: jest.fn(async () => null) } as any,
      { find: jest.fn(async () => []) } as any,
      { findBy: jest.fn(async () => []) } as any,
      advisorRepo as any,
      notificationsService as any,
    );

    councilsService = new CouncilsService(
      councilRepo as any,
      councilMemberRepo as any,
      councilAssignmentRepo as any,
      councilTypeRepo as any,
      userRepo as any,
      projectRepo as any,
      projectMemberRepo as any,
      { find: jest.fn(), findOne: jest.fn(), create: jest.fn(), save: jest.fn() } as any,
      dossierRepo as any,
      scoreRepo as any,
      approvalRepo as any,
      { find: jest.fn(), update: jest.fn() } as any,
      notificationsService as any,
    );

    adjustmentService = new AdjustmentRequestsService(
      requestRepo as any,
      projectRepo as any,
      projectMemberRepo as any,
      { findOne: jest.fn(), save: jest.fn() } as any,
      documentRepo as any,
      userRepo as any,
      notificationsService as any,
    );

    acceptanceService = new AcceptanceService(
      dossierRepo as any,
      scoreRepo as any,
      projectRepo as any,
      projectMemberRepo as any,
      documentRepo as any,
      councilAssignmentRepo as any,
      councilMemberRepo as any,
      notificationsService as any,
    );
  });

  it('Thực hiện toàn bộ luồng đề tài từ khởi tạo đến nghiệm thu thành công', async () => {
    // ==============================================================
    // BƯỚC 1: Quản trị cấu hình tiền tố mã đề tài
    // ==============================================================
    const topicCode = await topicCodesService.create({
      maLoai: 'SV2026-',
      tenLoai: 'Nghiên cứu sinh viên năm 2026',
      moTa: 'Áp dụng cho đề tài SV khóa 2026',
      kichHoat: true,
    });
    expect(topicCode.maLoai).toBe('SV2026-');

    // ==============================================================
    // BƯỚC 2: Sinh viên đăng ký đề tài trực tuyến (Trạng thái Nháp)
    // ==============================================================
    const maDT = 'SV2026-001';
    const regResult = await projectService.registerProject(
      { TaiKhoan: 'sv_nhomtruong' },
      {
        MaDT: maDT,
        TenDT: 'Ứng dụng IoT và AI trong giám sát nông nghiệp công nghệ cao',
        Khoa: '1',
        ChuyenNganh: 'CNTT',
        PhanLoai: 'Sinh viên',
        idNguoiHD: 'gv_huongdan',
        MoTa: 'Nghiên cứu mô hình cảm biến IoT và thị giác máy tính',
        ThanhVienIds: ['sv_thanhvien'],
      },
    );
    expect(regResult.message).toContain('đã được gửi');

    let currentProject = projects.find((p) => p.MaDT === maDT);
    expect(currentProject).toBeDefined();
    expect(currentProject.TrangThai).toBe('Nháp');
    expect(currentProject.TienDo).toBe(0);

    // ==============================================================
    // BƯỚC 3: Nhóm trưởng cập nhật thông tin khi ở trạng thái Nháp
    // ==============================================================
    await projectService.updateProject(
      maDT,
      { TenDT: 'Hệ thống IoT và AI giám sát nông nghiệp thông minh' },
      'sv_nhomtruong',
    );
    expect(currentProject.TenDT).toBe('Hệ thống IoT và AI giám sát nông nghiệp thông minh');

    // ==============================================================
    // BƯỚC 4: Admin thành lập Hội đồng xét duyệt và phân công
    // ==============================================================
    const approvalCouncil = await councilsService.create({
      TenHoiDong: 'Hội đồng xét duyệt CNTT 01',
      MaLoaiHoiDong: 1, // 'approval'
      HinhThucHop: 'offline',
      DiaDiem: 'Phòng họp 202',
    });
    // Thêm thành viên vào Hội đồng
    await councilsService.addMember(approvalCouncil.MaHoiDong, {
      TaiKhoan: 'hd_chutich',
      ChucDanh: 'Chủ tịch',
    });
    await councilsService.addMember(approvalCouncil.MaHoiDong, {
      TaiKhoan: 'hd_thukhy',
      ChucDanh: 'Thư ký',
    });
    // Phân công đề tài cho Hội đồng xét duyệt
    await councilsService.assignToProject(maDT, { MaHoiDong: approvalCouncil.MaHoiDong });

    // ==============================================================
    // BƯỚC 5: Nhóm trưởng gửi hồ sơ xét duyệt
    // ==============================================================
    const submitApproval = await projectService.submitForApproval(
      maDT,
      'sv_nhomtruong',
      { councilType: 'approval' },
    );
    expect(submitApproval.projectStatus).toBe('Chờ phê duyệt');
    expect(currentProject.TrangThai).toBe('Chờ phê duyệt');

    // ==============================================================
    // BƯỚC 6: Hội đồng xét duyệt và phản hồi
    // Vòng 1: Thư ký từ chối yêu cầu bổ sung -> Đề tài chuyển sang Từ chối
    // ==============================================================
    const reviewThukhy = await projectService.reviewProject(
      maDT,
      'hd_thukhy',
      { decision: 'rejected', note: 'Cần làm rõ sơ đồ kiến trúc IoT' },
    );
    expect(reviewThukhy.projectStatus).toBe('Từ chối');
    expect(currentProject.TrangThai).toBe('Từ chối');

    // Nhóm trưởng cập nhật thuyết minh và gửi lại phiếu cho Thư ký
    await projectService.resendApprovalToReviewer(
      maDT,
      'hd_thukhy',
      'sv_nhomtruong',
      'Đã bổ sung chi tiết sơ đồ kiến trúc phần cứng và truyền thông IoT',
    );
    expect(currentProject.TrangThai).toBe('Chờ phê duyệt');

    // Thư ký duyệt lại: Đồng ý
    await projectService.reviewProject(maDT, 'hd_thukhy', { decision: 'approved' });

    // Chủ tịch duyệt: Đồng ý -> Toàn bộ hội đồng duyệt -> Đã phê duyệt!
    const reviewChutich = await projectService.reviewProject(
      maDT,
      'hd_chutich',
      { decision: 'approved' },
    );
    expect(reviewChutich.projectStatus).toBe('Đã phê duyệt');
    expect(reviewChutich.allApproved).toBe(true);
    expect(currentProject.TrangThai).toBe('Đã phê duyệt');
    expect(currentProject.NgayXetDuyet).toBeDefined();

    // ==============================================================
    // BƯỚC 7: Thực hiện nghiên cứu & Báo cáo tiến độ
    // ==============================================================
    // Tiến độ đạt 50%
    await projectService.updateTienDoProject(maDT, 50);
    expect(currentProject.TienDo).toBe(50);
    expect(currentProject.TrangThai).toBe('Đã phê duyệt');

    // ==============================================================
    // BƯỚC 8: Phát sinh Phiếu yêu cầu điều chỉnh trong quá trình thực hiện
    // ==============================================================
    const adjustReq = await adjustmentService.create(
      maDT,
      {
        NhomDieuChinh: ['Nội dung nghiên cứu'],
        ThongTinHienTai: 'Giám sát nhiệt độ độ ẩm',
        NoiDungDeNghi: 'Bổ sung thêm giám sát nồng độ CO2 và pH đất',
        LyDo: 'Yêu cầu mở rộng thực nghiệm',
      },
      'sv_nhomtruong',
    );
    expect(adjustReq.TrangThai).toBe('Chờ duyệt');

    // Admin duyệt và áp dụng điều chỉnh
    await adjustmentService.review(adjustReq.Id, { decision: 'accepted' }, 'admin01');
    await adjustmentService.apply(
      adjustReq.Id,
      {
        ThongTinDeTai: {
          MoTa: 'Bổ sung cảm biến CO2 và pH đất theo phiếu điều chỉnh số ' + adjustReq.Id,
        },
      },
      'admin01',
    );
    expect(currentProject.MoTa).toContain('CO2 và pH đất');

    // ==============================================================
    // BƯỚC 9: Hoàn thành 100% tiến độ -> Chuyển sang Chờ nghiệm thu
    // ==============================================================
    await projectService.updateTienDoProject(maDT, 100);
    expect(currentProject.TienDo).toBe(100);
    expect(currentProject.TrangThai).toBe('Chờ nghiệm thu');

    // ==============================================================
    // BƯỚC 10: Phân công Hội đồng nghiệm thu & Nhóm trưởng nộp hồ sơ
    // ==============================================================
    const scoringCouncil = await councilsService.create({
      TenHoiDong: 'Hội đồng nghiệm thu CNTT 01',
      MaLoaiHoiDong: 2, // 'scoring'
      HinhThucHop: 'offline',
      DiaDiem: 'Phòng họp Hội đồng 301',
    });
    await councilsService.addMember(scoringCouncil.MaHoiDong, {
      TaiKhoan: 'hd_chutich',
      ChucDanh: 'Chủ tịch',
    });
    await councilsService.addMember(scoringCouncil.MaHoiDong, {
      TaiKhoan: 'hd_thukhy',
      ChucDanh: 'Ủy viên',
    });
    await councilsService.assignToProject(maDT, { MaHoiDong: scoringCouncil.MaHoiDong });

    // Tạo hồ sơ nghiệm thu
    const dossier = await acceptanceService.createDraft(
      maDT,
      { GhiChu: 'Hồ sơ nghiệm thu gồm Báo cáo tổng kết và mã nguồn' },
      'sv_nhomtruong',
    );
    expect(dossier.TrangThai).toBe('Nháp');

    // Giả lập tài liệu đính kèm hồ sơ
    documents.push({
      Id: 1,
      MaDT: maDT,
      MaHoSoNghiemThu: dossier.Id,
      TenGoc: 'BaoCaoTongKet.pdf',
    });

    // Nộp hồ sơ nghiệm thu
    const submittedDossier = await acceptanceService.submit(dossier.Id, 'sv_nhomtruong');
    expect(submittedDossier.TrangThai).toBe('Đang chấm');
    expect(currentProject.TrangThai).toBe('Đang nghiệm thu');

    // ==============================================================
    // BƯỚC 11: Hội đồng chấm điểm nghiệm thu
    // ==============================================================
    await acceptanceService.submitScore(
      dossier.Id,
      { Diem: 9.0, NhanXet: 'Sản phẩm hoàn thiện, giao diện trực quan' },
      'hd_chutich',
    );
    await acceptanceService.submitScore(
      dossier.Id,
      { Diem: 8.5, NhanXet: 'Nội dung báo cáo chi tiết, đáp ứng đầy đủ mục tiêu' },
      'hd_thukhy',
    );

    // ==============================================================
    // BƯỚC 12: Chủ tịch chốt nghiệm thu hoàn thành đề tài (Đạt)
    // ==============================================================
    const finalized = await acceptanceService.finalize(
      dossier.Id,
      {
        DiemCuoiCung: 8.75,
        ChatLuong: 'Tốt',
        KetQua: 'Đạt',
        NhanXetChuTich: 'Hội đồng thống nhất nghiệm thu đề tài xếp loại Tốt',
      },
      'hd_chutich',
    );

    expect(finalized.TrangThai).toBe('Đã chốt');
    expect(finalized.KetQuaCuoiCung).toBe('Đạt');
    expect(finalized.DiemCuoiCung).toBe(8.75);

    // Kiểm tra trạng thái cuối cùng của Đề tài: Đã nghiệm thu!
    expect(currentProject.TrangThai).toBe('Đã nghiệm thu');
  });
});
