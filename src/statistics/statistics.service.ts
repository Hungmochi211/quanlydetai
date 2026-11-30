import { Injectable } from '@nestjs/common';
import { existsSync } from 'fs';
import { InjectRepository } from '@nestjs/typeorm';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun } from 'docx';
import { In, Repository, SelectQueryBuilder } from 'typeorm';
import { StatisticsExportQueryDto, StatisticsQueryDto } from 'src/dto/StatisticsDto';
import { DeTai } from 'src/entity/project.entity';
import { ThanhVienDT } from 'src/entity/pjmem.entity';
import { PhanLoai } from 'src/entity/speclist.entity';
import { HoiDongDeTai, ThanhVienHoiDong } from 'src/entity/council.entity';
import { MocDeTai } from 'src/entity/progress.entity';
import { XetDuyetDeTai } from 'src/entity/project-approval.entity';
import { HoSoNghiemThu, PhieuChamNghiemThu } from 'src/entity/acceptance.entity';

type ReportTopic = Pick<DeTai, 'MaDT' | 'TenDT' | 'Khoa' | 'TrangThai' | 'TienDo' | 'NgayKetThuc'>;

@Injectable()
export class StatisticsService {
  constructor(
    @InjectRepository(DeTai) private readonly projectRepository: Repository<DeTai>,
    @InjectRepository(ThanhVienDT) private readonly memberRepository: Repository<ThanhVienDT>,
    @InjectRepository(PhanLoai) private readonly facultyRepository: Repository<PhanLoai>,
    @InjectRepository(ThanhVienHoiDong) private readonly councilMemberRepository: Repository<ThanhVienHoiDong>,
    @InjectRepository(HoiDongDeTai) private readonly councilAssignmentRepository: Repository<HoiDongDeTai>,
    @InjectRepository(MocDeTai) private readonly milestoneRepository: Repository<MocDeTai>,
    @InjectRepository(XetDuyetDeTai) private readonly approvalRepository: Repository<XetDuyetDeTai>,
    @InjectRepository(HoSoNghiemThu) private readonly dossierRepository: Repository<HoSoNghiemThu>,
    @InjectRepository(PhieuChamNghiemThu) private readonly scoreRepository: Repository<PhieuChamNghiemThu>,
  ) {}

  async getDepartments(): Promise<Array<{ value: string; label: string }>> {
    const faculties = await this.facultyRepository.find({ order: { TenPhanLoai: 'ASC' } });
    return faculties.map((faculty) => ({
      value: String(faculty.idPhanLoai),
      label: faculty.TenPhanLoai,
    }));
  }

  private async resolveDepartmentFilterValues(departmentId?: string): Promise<string[] | undefined> {
    const trimmed = departmentId?.trim();
    if (!trimmed) return undefined;
    const values = new Set<string>([trimmed]);
    const numericId = Number(trimmed);
    if (Number.isInteger(numericId) && numericId > 0) {
      const faculty = await this.facultyRepository.findOneBy({ idPhanLoai: numericId });
      if (faculty?.TenPhanLoai) values.add(faculty.TenPhanLoai);
    } else {
      const faculties = await this.facultyRepository.findBy({ TenPhanLoai: trimmed });
      faculties.forEach((faculty) => values.add(String(faculty.idPhanLoai)));
    }
    return [...values];
  }

  private applyFilters(builder: SelectQueryBuilder<DeTai>, query: StatisticsQueryDto, departmentValues?: string[]) {
    if (departmentValues?.length) {
      builder.andWhere('project.Khoa IN (:...departmentValues)', { departmentValues });
    } else if (query.departmentId?.trim()) {
      builder.andWhere('project.Khoa = :department', { department: query.departmentId.trim() });
    }
    if (query.academicYear?.trim()) {
      const startYear = Number(query.academicYear.slice(0, 4));
      if (Number.isInteger(startYear)) builder.andWhere('YEAR(project.NgayTao) = :startYear', { startYear });
    }
    return builder;
  }

  private async getTopics(query: StatisticsQueryDto): Promise<ReportTopic[]> {
    const builder = this.projectRepository.createQueryBuilder('project').select([
      'project.MaDT', 'project.TenDT', 'project.Khoa', 'project.TrangThai', 'project.TienDo', 'project.NgayKetThuc', 'project.NgayTao',
    ]);
    const departmentValues = await this.resolveDepartmentFilterValues(query.departmentId);
    const topics = await this.applyFilters(builder, query, departmentValues).orderBy('project.NgayTao', 'DESC').getMany();
    return this.withFacultyNames(topics);
  }

  private async withFacultyNames<T extends Pick<DeTai, 'Khoa'>>(topics: T[]): Promise<T[]> {
    const ids = [...new Set(topics
      .map((topic) => Number(topic.Khoa))
      .filter((id) => Number.isInteger(id) && id > 0))];
    if (!ids.length) return topics;
    const faculties = await this.facultyRepository.findBy({ idPhanLoai: In(ids) });
    const names = new Map(faculties.map((faculty): [string, string] => [String(faculty.idPhanLoai), faculty.TenPhanLoai]));
    return topics.map((topic) => ({ ...topic, Khoa: names.get(String(topic.Khoa)) || topic.Khoa }));
  }

  private isCompleted(topic: ReportTopic) {
    const status = (topic.TrangThai || '').toLocaleLowerCase('vi-VN');
    return status.includes('hoàn thành') || status.includes('nghiệm thu');
  }

  private buildReportData(topics: ReportTopic[]) {
    const now = new Date();
    const completed = topics.filter((topic) => this.isCompleted(topic));
    const overdue = topics.filter((topic) => !this.isCompleted(topic) && topic.NgayKetThuc && new Date(topic.NgayKetThuc) < now);
    const inProgress = topics.filter((topic) => !this.isCompleted(topic) && !overdue.includes(topic));
    const byDepartmentMap = new Map<string, number>();
    const monthlyMap = new Map<string, number>();
    topics.forEach((topic) => {
      const department = topic.Khoa || 'Chưa phân khoa';
      byDepartmentMap.set(department, (byDepartmentMap.get(department) || 0) + 1);
      const date = (topic as DeTai).NgayTao;
      if (date) {
        const month = new Date(date).toLocaleDateString('vi-VN', { month: '2-digit', year: 'numeric' });
        monthlyMap.set(month, (monthlyMap.get(month) || 0) + 1);
      }
    });
    return {
      overview: { totalTopics: topics.length, inProgress: inProgress.length, completed: completed.length, overdue: overdue.length },
      overdueTopics: overdue.map((topic) => ({ id: topic.MaDT, topicName: topic.TenDT, owner: '', daysOverdue: Math.ceil((now.getTime() - new Date(topic.NgayKetThuc).getTime()) / 86_400_000) })),
      byDepartment: [...byDepartmentMap].map(([departmentName, count]) => ({ departmentName, count })),
      monthlyTrend: [...monthlyMap].map(([month, count]) => ({ month, count })),
      budget: { totalBudget: 0, disbursed: 0 },
      topics,
    };
  }

  private async reportData(query: StatisticsQueryDto) {
    return this.buildReportData(await this.getTopics(query));
  }

  private async getMyTopics(account: string): Promise<DeTai[]> {
    const memberTopics = await this.memberRepository.createQueryBuilder('member')
      .leftJoinAndSelect('member.DeTai', 'project')
      .where('member.TaiKhoan = :account', { account })
      .getMany();
    const advisorTopics = await this.projectRepository.createQueryBuilder('project')
      .leftJoin('project.NguoiHD', 'advisor')
      .where('advisor.TaiKhoan = :account', { account })
      .getMany();
    return [...new Map([...memberTopics.map((item) => item.DeTai), ...advisorTopics]
      .filter(Boolean)
      .map((topic) => [topic.MaDT, topic])).values()];
  }

  async getOverview(query: StatisticsQueryDto) {
    const { topics: _topics, ...overview } = await this.reportData(query);
    return overview;
  }

  async getMyTopicStatistics(account: string) {
    const topics = await this.withFacultyNames(await this.getMyTopics(account));
    const now = new Date();
    const topicCodes = topics.map((topic) => topic.MaDT);
    const milestoneRecords = topicCodes.length
      ? await this.milestoneRepository.find({
          where: { MaDT: In(topicCodes) },
          order: { ThuTu: 'ASC', MaMoc: 'ASC' },
        })
      : [];
    const milestonesByTopic = new Map<string, MocDeTai[]>();
    milestoneRecords.forEach((milestone) => {
      const list = milestonesByTopic.get(milestone.MaDT) || [];
      list.push(milestone);
      milestonesByTopic.set(milestone.MaDT, list);
    });
    const getMilestoneStatus = (milestone: MocDeTai): 'completed' | 'in_progress' | 'upcoming' | 'not_started' => {
      const status = this.normalizeMilestoneStatus(milestone.TrangThai);
      if (status.includes('hoan thanh')) return 'completed';
      if (status.includes('dang thuc hien')) return 'in_progress';
      if (status.includes('chua bat dau')) return 'not_started';
      return 'upcoming';
    };
    const myTopics = topics.map((topic) => {
      const completed = this.isCompleted(topic);
      const overdue = !completed && topic.NgayKetThuc && new Date(topic.NgayKetThuc) < now;
      const milestones = (milestonesByTopic.get(topic.MaDT) || []).map((milestone) => ({
        name: milestone.TenMoc,
        status: getMilestoneStatus(milestone),
        startDate: new Date(milestone.NgayBatDau).toISOString(),
        deadline: new Date(milestone.NgayKetThuc).toISOString(),
        note: milestone.GhiChu || milestone.MoTa || '',
      }));
      const nextMilestone = (milestonesByTopic.get(topic.MaDT) || []).find(
        (milestone) => getMilestoneStatus(milestone) !== 'completed',
      );
      return {
        id: topic.MaDT,
        topicName: topic.TenDT,
        status: completed ? 'completed' : overdue ? 'overdue' : 'in_progress',
        milestones,
        nextDeadline: nextMilestone?.NgayKetThuc || topic.NgayKetThuc || null,
      };
    });
    const todoItems = myTopics.filter((topic) => topic.status === 'overdue' || (topic.nextDeadline && new Date(topic.nextDeadline).getTime() - now.getTime() < 7 * 86_400_000)).map((topic) => ({
      id: topic.id,
      content: topic.topicName,
      level: topic.status === 'overdue' ? 'overdue' : 'upcoming',
      days: Math.abs(Math.ceil((new Date(topic.nextDeadline || now).getTime() - now.getTime()) / 86_400_000)),
    }));
    return { todoItems, myTopics };
  }

  private normalizeMilestoneStatus(status?: string) {
    return (status || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .toLowerCase()
      .trim();
  }

  async exportMyTopicsReport(account: string, query: StatisticsExportQueryDto) {
    if (query.format === 'excel') return this.exportMyTopicsExcel(await this.getMyTopicStatistics(account));
    const report = this.buildReportData(await this.withFacultyNames(await this.getMyTopics(account)));
    if (query.format === 'pdf') return this.exportPdf(report);
    return this.exportDocx(report);
  }

  private async exportMyTopicsExcel(data: Awaited<ReturnType<StatisticsService['getMyTopicStatistics']>>) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Hệ thống quản lý đề tài khoa học';
    workbook.created = new Date();

    const formatDate = (value?: string | Date | null) =>
      value ? new Date(value).toLocaleDateString('vi-VN') : '';
    const milestoneStatus: Record<string, string> = {
      completed: 'Hoàn thành',
      in_progress: 'Đang thực hiện',
      upcoming: 'Chưa tới hạn',
      not_started: 'Chưa bắt đầu',
    };
    const topicStatus: Record<string, string> = {
      in_progress: 'Đang thực hiện',
      completed: 'Hoàn thành',
      overdue: 'Trễ hạn',
    };
    const deadlineLabel = (deadline?: string) => {
      if (!deadline) return '';
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const dueDate = new Date(deadline);
      dueDate.setHours(0, 0, 0, 0);
      const days = Math.ceil((dueDate.getTime() - today.getTime()) / 86_400_000);
      if (days < 0) return `Quá hạn ${Math.abs(days)} ngày`;
      if (days === 0) return 'Đến hạn hôm nay';
      return `Còn ${days} ngày`;
    };
    const styleHeader = (sheet: ExcelJS.Worksheet) => {
      sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1A6E3C' } };
      sheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };
      sheet.getRow(1).height = 24;
      sheet.views = [{ state: 'frozen', ySplit: 1 }];
      sheet.autoFilter = { from: 'A1', to: `${String.fromCharCode(64 + sheet.columnCount)}1` };
    };

    const summary = workbook.addWorksheet('Danh sách đề tài');
    summary.columns = [
      { header: 'STT', key: 'index', width: 8 },
      { header: 'Tên đề tài', key: 'topicName', width: 48 },
      { header: 'Trạng thái', key: 'topicStatus', width: 20 },
      { header: 'Mốc hoàn thành', key: 'completedMilestones', width: 17 },
      { header: 'Tổng mốc', key: 'totalMilestones', width: 12 },
      { header: 'Tiến độ mốc', key: 'milestoneProgress', width: 18 },
      { header: 'Mốc cần xử lý', key: 'actionMilestone', width: 38 },
      { header: 'Hạn mốc', key: 'deadline', width: 15 },
      { header: 'Tình trạng hạn', key: 'deadlineStatus', width: 20 },
    ];
    data.myTopics.forEach((topic, index) => {
      const completedMilestones = topic.milestones.filter((milestone) => milestone.status === 'completed').length;
      const actionMilestone = topic.milestones.find((milestone) => milestone.status !== 'completed');
      summary.addRow({
        index: index + 1,
        topicName: topic.topicName,
        topicStatus: topicStatus[topic.status] || topic.status,
        completedMilestones,
        totalMilestones: topic.milestones.length,
        milestoneProgress: `${completedMilestones}/${topic.milestones.length} mốc hoàn thành`,
        actionMilestone: actionMilestone?.name || 'Đã hoàn thành các mốc',
        deadline: formatDate(actionMilestone?.deadline),
        deadlineStatus: deadlineLabel(actionMilestone?.deadline),
      });
    });
    styleHeader(summary);

    const details = workbook.addWorksheet('Chi tiết mốc');
    details.columns = [
      { header: 'STT', key: 'index', width: 8 },
      { header: 'Tên đề tài', key: 'topicName', width: 48 },
      { header: 'Tên mốc', key: 'milestoneName', width: 38 },
      { header: 'Ngày bắt đầu', key: 'startDate', width: 15 },
      { header: 'Hạn chót', key: 'deadline', width: 15 },
      { header: 'Trạng thái', key: 'status', width: 20 },
      { header: 'Tình trạng hạn', key: 'deadlineStatus', width: 20 },
      { header: 'Ghi chú', key: 'note', width: 45 },
    ];
    let milestoneIndex = 0;
    data.myTopics.forEach((topic) => {
      topic.milestones.forEach((milestone) => {
        milestoneIndex += 1;
        details.addRow({
          index: milestoneIndex,
          topicName: topic.topicName,
          milestoneName: milestone.name,
          startDate: formatDate(milestone.startDate),
          deadline: formatDate(milestone.deadline),
          status: milestoneStatus[milestone.status] || milestone.status,
          deadlineStatus: milestone.status === 'completed' ? 'Đã hoàn thành' : deadlineLabel(milestone.deadline),
          note: milestone.note,
        });
      });
    });
    styleHeader(details);

    return {
      buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      fileName: 'de-tai-cua-toi.xlsx',
    };
  }

  async exportReport(query: StatisticsExportQueryDto) {
    const report = await this.reportData(query);
    if (query.format === 'excel') return this.exportExcel(report);
    if (query.format === 'pdf') return this.exportPdf(report);
    return this.exportDocx(report);
  }

  private async exportExcel(report: Awaited<ReturnType<StatisticsService['reportData']>>) {
    const workbook = new ExcelJS.Workbook();
    const summary = workbook.addWorksheet('Tổng quan');
    summary.addRow(['BÁO CÁO THỐNG KÊ ĐỀ TÀI']);
    summary.mergeCells('A1:B1');
    summary.getCell('A1').font = { bold: true, size: 16 };
    summary.addRows([['Tổng đề tài', report.overview.totalTopics], ['Đang thực hiện', report.overview.inProgress], ['Hoàn thành', report.overview.completed], ['Trễ hạn', report.overview.overdue]]);
    summary.columns = [{ width: 24 }, { width: 18 }];
    const list = workbook.addWorksheet('Danh sách đề tài');
    list.columns = [{ header: 'Mã đề tài', key: 'code', width: 18 }, { header: 'Tên đề tài', key: 'name', width: 45 }, { header: 'Khoa', key: 'department', width: 24 }, { header: 'Trạng thái', key: 'status', width: 20 }, { header: 'Tiến độ', key: 'progress', width: 12 }, { header: 'Hạn kết thúc', key: 'deadline', width: 16 }];
    list.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    list.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1A6E3C' } };
    report.topics.forEach((topic) => list.addRow({ code: topic.MaDT, name: topic.TenDT, department: topic.Khoa, status: topic.TrangThai, progress: `${topic.TienDo || 0}%`, deadline: topic.NgayKetThuc ? new Date(topic.NgayKetThuc).toLocaleDateString('vi-VN') : '' }));
    return { buffer: Buffer.from(await workbook.xlsx.writeBuffer()), contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', fileName: 'bao-cao-thong-ke.xlsx' };
  }

  private exportPdf(report: Awaited<ReturnType<StatisticsService['reportData']>>) {
    return new Promise<{ buffer: Buffer; contentType: string; fileName: string }>((resolve) => {
      const document = new PDFDocument({ margin: 40 }); const chunks: Buffer[] = [];
      document.on('data', (chunk) => chunks.push(chunk));
      document.on('end', () => resolve({ buffer: Buffer.concat(chunks), contentType: 'application/pdf', fileName: 'bao-cao-thong-ke.pdf' }));
      const fontPath = process.env.PDF_FONT_PATH || (process.platform === 'win32' ? 'C:\\Windows\\Fonts\\arial.ttf' : '');
      if (fontPath && existsSync(fontPath)) document.font(fontPath);
      document.fontSize(18).text('BÁO CÁO THỐNG KÊ ĐỀ TÀI', { align: 'center' }).moveDown();
      document.fontSize(11).text(`Tổng đề tài: ${report.overview.totalTopics} | Đang thực hiện: ${report.overview.inProgress} | Hoàn thành: ${report.overview.completed} | Trễ hạn: ${report.overview.overdue}`).moveDown();
      report.topics.forEach((topic) => document.text(`${topic.MaDT} | ${topic.TenDT} | ${topic.TrangThai} | ${topic.TienDo || 0}%`));
      document.end();
    });
  }

  private async exportDocx(report: Awaited<ReturnType<StatisticsService['reportData']>>) {
    const header = ['Mã đề tài', 'Tên đề tài', 'Khoa', 'Trạng thái', 'Tiến độ'];
    const table = new Table({ rows: [new TableRow({ children: header.map((value) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: value, bold: true })] })] })) }), ...report.topics.map((topic) => new TableRow({ children: [topic.MaDT, topic.TenDT, topic.Khoa || '', topic.TrangThai || '', `${topic.TienDo || 0}%`].map((value) => new TableCell({ children: [new Paragraph(value)] })) }))] });
    const document = new Document({ sections: [{ children: [new Paragraph({ text: 'BÁO CÁO THỐNG KÊ ĐỀ TÀI', heading: HeadingLevel.TITLE }), new Paragraph(`Tổng đề tài: ${report.overview.totalTopics} | Đang thực hiện: ${report.overview.inProgress} | Hoàn thành: ${report.overview.completed} | Trễ hạn: ${report.overview.overdue}`), table] }] });
    return { buffer: Buffer.from(await Packer.toBuffer(document)), contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', fileName: 'bao-cao-thong-ke.docx' };
  }

  async getCouncilTopicStatistics(account: string) {
    const councilMembers = await this.councilMemberRepository.find({
      where: { TaiKhoan: account },
    });
    const councilIds = councilMembers.map((m) => m.MaHoiDong);
    if (!councilIds.length) {
      return {
        overview: { totalTopics: 0, pending: 0, approved: 0, rejected: 0 },
        topics: [],
      };
    }

    const assignments = await this.councilAssignmentRepository.find({
      where: { MaHoiDong: In(councilIds) },
      relations: ['DeTai', 'HoiDong', 'LoaiHoiDong', 'HoiDong.LoaiHoiDong'],
    });

    const uniqueAssignments = [
      ...new Map(
        assignments
          .filter((a) => a.DeTai)
          .map((a) => [`${a.MaDT}_${a.MaHoiDong}`, a]),
      ).values(),
    ];

    const projectCodes = [...new Set(uniqueAssignments.map((a) => a.MaDT))];
    const myApprovals = projectCodes.length
      ? await this.approvalRepository.find({
          where: {
            MaDT: In(projectCodes),
            TaiKhoanHoiDong: account,
          },
        })
      : [];

    const dossiers = projectCodes.length
      ? await this.dossierRepository.find({
          where: {
            MaDT: In(projectCodes),
          },
          relations: ['PhieuCham'],
        })
      : [];

    const assignmentsByProject = new Map<string, typeof uniqueAssignments>();
    for (const assignment of uniqueAssignments) {
      const list = assignmentsByProject.get(assignment.MaDT) || [];
      list.push(assignment);
      assignmentsByProject.set(assignment.MaDT, list);
    }

    const councilOrder = (typeName: string, nghiepVu: string) => {
      const lower = `${typeName} ${nghiepVu}`.toLowerCase();
      if (nghiepVu === 'approval' || lower.includes('xét duyệt')) return 1;
      if (nghiepVu === 'monitoring' || lower.includes('theo dõi')) return 2;
      if (nghiepVu === 'scoring' || lower.includes('nghiệm thu')) return 3;
      if (nghiepVu === 'liquidation' || lower.includes('thanh lý')) return 4;
      return 5;
    };

    const topics = Array.from(assignmentsByProject.entries()).map(([maDT, projectAssignments]) => {
      const sortedAssignments = [...projectAssignments].sort((a, b) => {
        const typeA = a.LoaiHoiDong?.TenLoaiHoiDong || a.HoiDong?.LoaiHoiDong?.TenLoaiHoiDong || '';
        const nvA = (a.LoaiHoiDong?.NghiepVu || a.HoiDong?.LoaiHoiDong?.NghiepVu || '').toLowerCase();
        const typeB = b.LoaiHoiDong?.TenLoaiHoiDong || b.HoiDong?.LoaiHoiDong?.TenLoaiHoiDong || '';
        const nvB = (b.LoaiHoiDong?.NghiepVu || b.HoiDong?.LoaiHoiDong?.NghiepVu || '').toLowerCase();
        return councilOrder(typeA, nvA) - councilOrder(typeB, nvB);
      });

      const primaryAssignment = sortedAssignments[0];
      const project = primaryAssignment.DeTai;
      const projectStatus = (project.TrangThai || '').trim();
      const statusNormalized = projectStatus.toLowerCase();

      const councilTypes = Array.from(
        new Set(
          sortedAssignments.map(
            (a) =>
              a.LoaiHoiDong?.TenLoaiHoiDong ||
              a.HoiDong?.LoaiHoiDong?.TenLoaiHoiDong ||
              a.HoiDong?.TenHoiDong ||
              'Hội đồng chuyên môn',
          ),
        ),
      );
      const councilTypeName = councilTypes.join(', ');

      const businesses = new Set(
        sortedAssignments.map((a) =>
          (a.LoaiHoiDong?.NghiepVu || a.HoiDong?.LoaiHoiDong?.NghiepVu || '').toLowerCase(),
        ),
      );
      const hasAcceptanceCouncil =
        businesses.has('scoring') || councilTypes.some((t) => t.toLowerCase().includes('nghiệm thu'));
      const hasApprovalCouncil =
        businesses.has('approval') || councilTypes.some((t) => t.toLowerCase().includes('xét duyệt'));
      const hasMonitoringCouncil =
        businesses.has('monitoring') || councilTypes.some((t) => t.toLowerCase().includes('theo dõi'));
      const hasLiquidationCouncil =
        businesses.has('liquidation') || councilTypes.some((t) => t.toLowerCase().includes('thanh lý'));

      const dossier = dossiers.find((d) => d.MaDT === maDT);
      const myScore = dossier?.PhieuCham?.find((p) => p.TaiKhoanHoiDong === account);
      const dossierStatus = (dossier?.TrangThai || '').toLowerCase();
      const finalResult = (dossier?.KetQuaCuoiCung || '').toLowerCase();

      const myApproval = myApprovals.find(
        (app) => app.MaDT === maDT && (app.LoaiHoiDong || '').toLowerCase() !== 'thanh lý',
      );
      const myLiquidationApproval = myApprovals.find(
        (app) => app.MaDT === maDT && (app.LoaiHoiDong || '').toLowerCase() === 'thanh lý',
      );

      let status: 'pending' | 'approved' | 'rejected' = 'pending';
      let statusText = projectStatus || 'Chờ xử lý';
      const earliestAssignedAt = sortedAssignments
        .map((a) => a.NgayPhanCong)
        .filter((d): d is Date => Boolean(d))
        .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0];

      let submittedDate = (project.NgayTao || earliestAssignedAt || new Date()).toISOString();
      if (hasAcceptanceCouncil && dossier?.NgayGui && statusNormalized.includes('nghiệm thu')) {
        submittedDate = new Date(dossier.NgayGui).toISOString();
      }

      let processedDate: string | null = null;

      // 1. Đã hoàn thành / Đã nghiệm thu / Đã thanh lý
      if (
        statusNormalized.includes('đã nghiệm thu') ||
        statusNormalized === 'hoàn thành' ||
        dossierStatus === 'đã chốt' ||
        finalResult === 'đạt'
      ) {
        status = 'approved';
        statusText = statusNormalized === 'hoàn thành' ? 'Hoàn thành' : 'Đã nghiệm thu';
        processedDate = dossier?.NgayChot
          ? new Date(dossier.NgayChot).toISOString()
          : project.NgayKetThuc
          ? new Date(project.NgayKetThuc).toISOString()
          : null;
      } else if (statusNormalized.includes('đã thanh lý')) {
        status = 'approved';
        statusText = 'Đã thanh lý';
        processedDate = myLiquidationApproval?.NgayPhanHoi
          ? new Date(myLiquidationApproval.NgayPhanHoi).toISOString()
          : project.NgayKetThuc
          ? new Date(project.NgayKetThuc).toISOString()
          : null;
      }
      // 2. Không đạt / Từ chối / Hủy
      else if (
        statusNormalized.includes('không đạt') ||
        dossierStatus === 'không đạt' ||
        finalResult === 'không đạt'
      ) {
        status = 'rejected';
        statusText = 'Không đạt';
        processedDate = dossier?.NgayChot
          ? new Date(dossier.NgayChot).toISOString()
          : myScore?.NgayGui
          ? new Date(myScore.NgayGui).toISOString()
          : null;
      } else if (statusNormalized.includes('từ chối') || statusNormalized.includes('hủy')) {
        status = 'rejected';
        statusText = projectStatus || 'Từ chối';
        processedDate = myApproval?.NgayPhanHoi ? new Date(myApproval.NgayPhanHoi).toISOString() : null;
      }
      // 3. Đang ở giai đoạn nghiệm thu (chưa chốt kết quả cuối cùng)
      else if (
        statusNormalized.includes('chờ nghiệm thu') ||
        statusNormalized.includes('đang nghiệm thu') ||
        dossierStatus === 'đang chấm'
      ) {
        status = 'pending';
        if (hasAcceptanceCouncil) {
          if (myScore && myScore.TrangThai === 'Đã gửi') {
            statusText = 'Đang nghiệm thu (Đã chấm)';
          } else {
            statusText = 'Chờ chấm điểm';
          }
        } else {
          statusText = projectStatus || 'Đang nghiệm thu';
        }
        processedDate = null;
      }
      // 4. Đang ở giai đoạn thanh lý
      else if (statusNormalized.includes('thanh lý') && hasLiquidationCouncil) {
        status = 'pending';
        statusText = 'Chờ thanh lý';
        processedDate = null;
      }
      // 5. Đang chờ xét duyệt
      else if (statusNormalized.includes('chờ phê duyệt') || statusNormalized.includes('chờ xét duyệt')) {
        status = 'pending';
        statusText = 'Chờ phê duyệt';
        processedDate = null;
      }
      // 6. Đã phê duyệt / Đang thực hiện
      else if (
        statusNormalized.includes('đã phê duyệt') ||
        statusNormalized.includes('bắt đầu') ||
        statusNormalized.includes('đang thực hiện')
      ) {
        if (hasMonitoringCouncil) {
          status = 'pending';
          statusText = 'Đang theo dõi';
          processedDate = null;
        } else if (hasApprovalCouncil && !hasAcceptanceCouncil) {
          status = 'approved';
          statusText = 'Đã phê duyệt';
          processedDate = myApproval?.NgayPhanHoi
            ? new Date(myApproval.NgayPhanHoi).toISOString()
            : project.NgayXetDuyet
            ? new Date(project.NgayXetDuyet).toISOString()
            : null;
        } else {
          status = 'pending';
          statusText = hasAcceptanceCouncil ? 'Chờ nghiệm thu' : projectStatus || 'Đang thực hiện';
          processedDate = null;
        }
      }
      // 7. Fallback chung
      else {
        status = 'pending';
        statusText = projectStatus || 'Chờ xử lý';
        processedDate = null;
      }

      return {
        id: project.MaDT,
        uniqueKey: project.MaDT,
        topicName: project.TenDT,
        status,
        statusText,
        councilTypeName,
        councilTypes,
        submittedDate,
        processedDate,
      };
    });

    const overview = {
      totalTopics: topics.length,
      pending: topics.filter((t) => t.status === 'pending').length,
      approved: topics.filter((t) => t.status === 'approved').length,
      rejected: topics.filter((t) => t.status === 'rejected').length,
    };

    return { overview, topics };
  }

  async exportCouncilTopicsReport(account: string, query: StatisticsExportQueryDto) {
    const data = await this.getCouncilTopicStatistics(account);
    if (query.format === 'excel') return this.exportCouncilExcel(data);
    if (query.format === 'pdf') return this.exportCouncilPdf(data);
    return this.exportCouncilDocx(data);
  }

  private async exportCouncilExcel(data: { overview: { totalTopics: number; pending: number; approved: number; rejected?: number }; topics: any[] }) {
    const workbook = new ExcelJS.Workbook();
    const summary = workbook.addWorksheet('Tổng quan');
    summary.addRow(['BÁO CÁO THỐNG KÊ ĐỀ TÀI HỘI ĐỒNG']);
    summary.mergeCells('A1:B1');
    summary.getCell('A1').font = { bold: true, size: 16 };
    summary.addRows([
      ['Tổng đề tài', data.overview.totalTopics],
      ['Chờ xử lý', data.overview.pending],
      ['Đã hoàn thành / Đạt', data.overview.approved],
      ['Từ chối / Không đạt', data.overview.rejected || 0],
    ]);
    summary.columns = [{ width: 24 }, { width: 18 }];

    const list = workbook.addWorksheet('Danh sách đề tài');
    list.columns = [
      { header: 'Mã đề tài', key: 'id', width: 18 },
      { header: 'Tên đề tài', key: 'topicName', width: 45 },
      { header: 'Loại hội đồng', key: 'councilTypeName', width: 24 },
      { header: 'Trạng thái', key: 'status', width: 22 },
      { header: 'Ngày gửi', key: 'submittedDate', width: 16 },
      { header: 'Ngày xử lý', key: 'processedDate', width: 16 },
    ];
    list.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    list.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1A6E3C' } };

    const statusMap = { pending: 'Chờ xử lý', approved: 'Đã hoàn thành', rejected: 'Từ chối' };
    data.topics.forEach((t) => {
      list.addRow({
        id: t.id,
        topicName: t.topicName,
        councilTypeName: t.councilTypeName,
        status: t.statusText || statusMap[t.status as 'pending' | 'approved' | 'rejected'] || t.status,
        submittedDate: t.submittedDate ? new Date(t.submittedDate).toLocaleDateString('vi-VN') : '',
        processedDate: t.processedDate ? new Date(t.processedDate).toLocaleDateString('vi-VN') : '—',
      });
    });

    return {
      buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      fileName: 'thong-ke-de-tai-hoi-dong.xlsx',
    };
  }

  private exportCouncilPdf(data: { overview: { totalTopics: number; pending: number; approved: number; rejected?: number }; topics: any[] }) {
    return new Promise<{ buffer: Buffer; contentType: string; fileName: string }>((resolve) => {
      const document = new PDFDocument({ margin: 40 });
      const chunks: Buffer[] = [];
      document.on('data', (chunk) => chunks.push(chunk));
      document.on('end', () =>
        resolve({
          buffer: Buffer.concat(chunks),
          contentType: 'application/pdf',
          fileName: 'thong-ke-de-tai-hoi-dong.pdf',
        }),
      );
      const fontPath = process.env.PDF_FONT_PATH || (process.platform === 'win32' ? 'C:\\Windows\\Fonts\\arial.ttf' : '');
      if (fontPath && existsSync(fontPath)) document.font(fontPath);
      document.fontSize(18).text('BÁO CÁO THỐNG KÊ ĐỀ TÀI HỘI ĐỒNG', { align: 'center' }).moveDown();
      document.fontSize(11).text(
        `Tổng đề tài: ${data.overview.totalTopics} | Chờ xử lý: ${data.overview.pending} | Đã hoàn thành: ${data.overview.approved} | Không đạt / Từ chối: ${data.overview.rejected || 0}`,
      ).moveDown();
      const statusMap = { pending: 'Chờ xử lý', approved: 'Đã hoàn thành', rejected: 'Từ chối' };
      data.topics.forEach((t) =>
        document.text(
          `${t.id} | ${t.topicName} | ${t.councilTypeName} | ${t.statusText || statusMap[t.status as 'pending' | 'approved' | 'rejected'] || t.status}`,
        ),
      );
      document.end();
    });
  }

  private async exportCouncilDocx(data: { overview: { totalTopics: number; pending: number; approved: number; rejected?: number }; topics: any[] }) {
    const statusMap = { pending: 'Chờ xử lý', approved: 'Đã hoàn thành', rejected: 'Từ chối' };
    const header = ['Mã đề tài', 'Tên đề tài', 'Loại hội đồng', 'Trạng thái', 'Ngày gửi', 'Ngày xử lý'];
    const table = new Table({
      rows: [
        new TableRow({
          children: header.map(
            (v) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: v, bold: true })] })] }),
          ),
        }),
        ...data.topics.map(
          (t) =>
            new TableRow({
              children: [
                t.id,
                t.topicName,
                t.councilTypeName,
                t.statusText || statusMap[t.status as 'pending' | 'approved' | 'rejected'] || t.status,
                t.submittedDate ? new Date(t.submittedDate).toLocaleDateString('vi-VN') : '',
                t.processedDate ? new Date(t.processedDate).toLocaleDateString('vi-VN') : '—',
              ].map((value) => new TableCell({ children: [new Paragraph(value)] })),
            }),
        ),
      ],
    });

    const document = new Document({
      sections: [
        {
          children: [
            new Paragraph({ text: 'BÁO CÁO THỐNG KÊ ĐỀ TÀI HỘI ĐỒNG', heading: HeadingLevel.TITLE }),
            new Paragraph(
              `Tổng đề tài: ${data.overview.totalTopics} | Chờ xử lý: ${data.overview.pending} | Đã hoàn thành: ${data.overview.approved} | Không đạt / Từ chối: ${data.overview.rejected || 0}`,
            ),
            table,
          ],
        },
      ],
    });

    return {
      buffer: Buffer.from(await Packer.toBuffer(document)),
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      fileName: 'thong-ke-de-tai-hoi-dong.docx',
    };
  }
}
