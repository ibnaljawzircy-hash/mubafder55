import React, { useState } from 'react';
import {
  AlertCircle,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Filter,
  GraduationCap,
  HeartHandshake,
  Lock,
  Minus,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  ActivityProgram,
  Student,
  StudentReport,
  VolunteerRegistration,
  VolunteerTask,
} from '../../types';
import { getProgramSeatStats, resolveActivityDomainMeta } from '../../utils/programHelpers';
import { StudentReportModal } from '../StudentPortal/StudentReportModal';

interface AttendanceManagerProps {
  programs: ActivityProgram[];
  tasks: VolunteerTask[];
  students: Student[];
  registrations: VolunteerRegistration[];
  reports?: StudentReport[];
  onApproveRegistration: (registrationId: string) => void;
  onCertifyHours: (registrationId: string, hours?: number) => void;
  onRejectRegistration: (registrationId: string) => void;
  onUpdateRegistration: (registrationId: string, updates: Partial<VolunteerRegistration>) => void;
  onBulkMarkAttendance: (taskId: string, status: 'attended' | 'completed') => void;
  onAddStudentToTask: (taskId: string, studentId: string) => void;
  onUncertifyHours?: (registrationId: string) => void;
  onDeleteRegistration?: (registrationId: string) => void;
  onSaveReport?: (report: StudentReport) => Promise<boolean | void> | boolean | void;
  onDeleteReportPhoto?: (reportId: string) => void;
}

export const AttendanceManager: React.FC<AttendanceManagerProps> = ({
  programs,
  tasks,
  students,
  registrations,
  reports = [],
  onApproveRegistration,
  onCertifyHours,
  onRejectRegistration,
  onUpdateRegistration,
  onBulkMarkAttendance,
  onAddStudentToTask,
  onUncertifyHours,
  onDeleteRegistration,
  onSaveReport,
  onDeleteReportPhoto,
}) => {
  const [selectedProgramFilter, setSelectedProgramFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'completed' | 'rejected'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [manualProgramId, setManualProgramId] = useState<string>(programs[0]?.id || '');
  const [manualStudentId, setManualStudentId] = useState('');
  const [manualAddError, setManualAddError] = useState<string | null>(null);
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [viewingReport, setViewingReport] = useState<StudentReport | null>(null);
  const [editingReport, setEditingReport] = useState<StudentReport | null>(null);
  const [confirmDeletePhotoId, setConfirmDeletePhotoId] = useState<string | null>(null);

  // Modal states for Editing Hours, Uncertifying, and Deleting
  const [editingHoursReg, setEditingHoursReg] = useState<{
    id: string;
    studentName: string;
    currentHours: number;
    programName?: string;
  } | null>(null);
  const [editHoursValue, setEditHoursValue] = useState<number>(2);

  const [uncertifyingReg, setUncertifyingReg] = useState<{
    id: string;
    studentName: string;
    programName?: string;
    hoursAwarded: number;
  } | null>(null);

  const [deletingReg, setDeletingReg] = useState<{
    id: string;
    studentName: string;
    programName?: string;
    hoursAwarded: number;
    isCompleted: boolean;
  } | null>(null);

  // Enriched registrations with program and student info
  const enrichedRegistrations = registrations.map((reg) => {
    const task = tasks.find((t) => t.id === reg.taskId);
    const derivedProgramId =
      reg.programId ||
      task?.programId ||
      (reg.taskId?.startsWith('task-prog-') ? reg.taskId.replace('task-prog-', '') : undefined);
    const normalizedRegProgName = (reg.programName || task?.programName || '').trim();

    const prog =
      (derivedProgramId ? programs.find((p) => p.id === derivedProgramId) : null) ||
      (normalizedRegProgName
        ? programs.find((p) => p.name.trim() === normalizedRegProgName)
        : null) ||
      null;
    const student = students.find((s) => s.id === reg.studentId);

    const isRejected = reg.approvalStatus === 'rejected';
    const isCompleted = !isRejected && reg.attendanceStatus === 'completed';
    const isPending =
      !isRejected &&
      !isCompleted &&
      (reg.approvalStatus === 'pending' ||
        (reg.attendanceStatus === 'registered' && !reg.approvalStatus));
    const isApproved =
      !isRejected &&
      !isCompleted &&
      !isPending &&
      (reg.approvalStatus === 'approved' || reg.attendanceStatus === 'attended');

    const fallbackProgramKey =
      prog?.id ||
      derivedProgramId ||
      (normalizedRegProgName ? `name:${normalizedRegProgName}` : 'unlinked-program');

    return {
      ...reg,
      task,
      program: prog,
      resolvedProgramId: prog?.id || derivedProgramId,
      fallbackProgramKey,
      student,
      isPending,
      isApproved,
      isCompleted,
      isRejected,
    };
  });

  // Calculate high-level stats
  const totalRequests = enrichedRegistrations.length;
  const pendingCount = enrichedRegistrations.filter((r) => r.isPending).length;
  const approvedCount = enrichedRegistrations.filter((r) => r.isApproved).length;
  const completedCount = enrichedRegistrations.filter((r) => r.isCompleted).length;
  const rejectedCount = enrichedRegistrations.filter((r) => r.isRejected).length;
  const totalHoursAwarded = enrichedRegistrations
    .filter((r) => r.isCompleted)
    .reduce((sum, r) => sum + r.hoursAwarded, 0);

  // Filtered registrations
  const filteredRegs = enrichedRegistrations.filter((r) => {
    // Filter by program
    if (selectedProgramFilter !== 'all') {
      if (r.resolvedProgramId !== selectedProgramFilter) return false;
    }

    // Filter by status
    if (statusFilter === 'pending' && !r.isPending) return false;
    if (statusFilter === 'approved' && !r.isApproved) return false;
    if (statusFilter === 'completed' && !r.isCompleted) return false;
    if (statusFilter === 'rejected' && !r.isRejected) return false;

    // Search query
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchName = r.studentName.toLowerCase().includes(q);
      const matchMobile = r.studentMobile?.includes(q) || r.student?.mobile.includes(q);
      const matchProgram =
        r.program?.name.toLowerCase().includes(q) ||
        r.programName?.toLowerCase().includes(q) ||
        r.task?.title.toLowerCase().includes(q);
      if (!matchName && !matchMobile && !matchProgram) return false;
    }

    return true;
  });

  // Group the filtered registrations by Program / Initiative (and preserve unmatched/deleted-program requests)
  const matchedProgramGroups = programs
    .map((prog) => {
      const progRegs = filteredRegs.filter((r) => r.program?.id === prog.id);
      return {
        prog,
        regs: progRegs,
        isArchivedProgram: false,
      };
    })
    .filter((group) => {
      if (selectedProgramFilter !== 'all') {
        return group.prog.id === selectedProgramFilter;
      }
      return group.regs.length > 0;
    });

  const unmatchedRegsMap = new Map<string, typeof filteredRegs>();
  filteredRegs
    .filter((r) => !r.program)
    .forEach((r) => {
      const key = r.fallbackProgramKey;
      const existing = unmatchedRegsMap.get(key) || [];
      existing.push(r);
      unmatchedRegsMap.set(key, existing);
    });

  const unmatchedProgramGroups = Array.from(unmatchedRegsMap.entries()).map(([key, regs]) => {
    const sample = regs[0];
    const fallbackProg: ActivityProgram = {
      id: key,
      name:
        sample.programName ||
        sample.task?.programName ||
        sample.task?.title ||
        'طلب انضمام لمبادرة غير مرتبطة بمبادرة قائمة',
      domain: sample.task?.domain || 'citizenship_life',
      domainName: resolveActivityDomainMeta(sample.task?.domain || 'citizenship_life').name,
      stage: sample.studentStage || 'all',
      stageLabel:
        sample.studentStage === 'primary'
          ? 'المرحلة الابتدائية'
          : sample.studentStage === 'intermediate'
          ? 'المرحلة المتوسطة'
          : 'جميع المراحل',
      month: '-',
      gregorianDate: sample.registeredAt?.slice(0, 10) || '-',
      hijriDate: '-',
      organizer: 'مدرسة ابن الجوزي للموهوبين',
      description: '',
    };
    return {
      prog: fallbackProg,
      regs,
      isArchivedProgram: true,
    };
  });

  const programsWithRegs = [...matchedProgramGroups, ...unmatchedProgramGroups];

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setManualAddError(null);
    if (!manualProgramId || !manualStudentId) return;

    const task = tasks.find((t) => t.programId === manualProgramId);
    if (!task) {
      setManualAddError('يرجى التأكد من وجود مهمة في هذه المبادرة أولاً.');
      return;
    }

    onAddStudentToTask(task.id, manualStudentId);
    setManualStudentId('');
    setShowAddStudentModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Header, Summary KPIs & Filter Bar */}
      <div className="bg-[#ffffff] rounded-3xl p-5 sm:p-7 border border-black/[0.06] shadow-[0_2px_10px_rgba(0,0,0,0.03)] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="text-xl sm:text-2xl font-bold text-[#1d1d1f]">
            طلبات الانضمام وتوثيق الساعات
          </h1>

          <button
            onClick={() => setShowAddStudentModal(true)}
            className="w-full sm:w-auto min-h-[42px] px-4 py-2 bg-[#f5f6f8] hover:bg-[#e8eaee] text-[#1d1d1f] text-[13px] font-semibold rounded-full border border-black/[0.08] transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4 text-[#0071e3]" />
            <span>إضافة طالب يدوياً</span>
          </button>
        </div>

        {/* 4 Balanced KPI Filter Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`p-4 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-2 ${
              statusFilter === 'all'
                ? 'bg-[#ffffff] border-[#0071e3] ring-2 ring-[#0071e3]/15 shadow-xs'
                : 'bg-[#f8f9fb] border-black/[0.05] hover:bg-[#f0f2f5]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="text-[12px] font-semibold text-[#6e6e73]">إجمالي الطلبات</span>
              <Users className="w-4 h-4 text-[#86868b] shrink-0" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-bold text-[#1d1d1f] font-mono tabular-nums">
                {totalRequests}
              </span>
              <span className="text-[12px] text-[#6e6e73]">طالب</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('pending')}
            className={`p-4 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-2 ${
              statusFilter === 'pending'
                ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-500/15 shadow-xs'
                : 'bg-[#f8f9fb] border-black/[0.05] hover:bg-[#f0f2f5]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="text-[12px] font-semibold text-[#6e6e73]">بانتظار الموافقة</span>
              <Clock className="w-4 h-4 text-amber-500 shrink-0" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-bold text-amber-600 font-mono tabular-nums">
                {pendingCount}
              </span>
              <span className="text-[12px] text-amber-700 font-medium">طلب جديد</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('approved')}
            className={`p-4 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-2 ${
              statusFilter === 'approved'
                ? 'bg-sky-50 border-[#0071e3] ring-2 ring-[#0071e3]/15 shadow-xs'
                : 'bg-[#f8f9fb] border-black/[0.05] hover:bg-[#f0f2f5]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="text-[12px] font-semibold text-[#6e6e73]">تم قبولهم</span>
              <UserCheck className="w-4 h-4 text-[#0071e3] shrink-0" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-bold text-[#0071e3] font-mono tabular-nums">
                {approvedCount}
              </span>
              <span className="text-[12px] text-[#6e6e73]">مشارك</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('completed')}
            className={`p-4 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-2 ${
              statusFilter === 'completed'
                ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/15 shadow-xs'
                : 'bg-[#f8f9fb] border-black/[0.05] hover:bg-[#f0f2f5]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="text-[12px] font-semibold text-[#6e6e73]">الساعات المعتمدة</span>
              <Award className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-bold text-emerald-600 font-mono tabular-nums">
                {totalHoursAwarded}
              </span>
              <span className="text-[12px] text-emerald-700 font-medium">ساعة ({completedCount})</span>
            </div>
          </button>
        </div>

        {/* Full-Width Clean Filter Bar (Zero Text Clipping) */}
        <div className="pt-4 border-t border-black/[0.05] grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <select
              value={selectedProgramFilter}
              onChange={(e) => setSelectedProgramFilter(e.target.value)}
              className="w-full h-11 px-3.5 text-[13px] bg-[#f8f9fb] border border-black/[0.09] rounded-xl focus:outline-none focus:border-[#0071e3] focus:bg-white text-[#1d1d1f] font-medium"
            >
              <option value="all">جميع المبادرات ({programs.length})</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="w-full h-11 px-3.5 text-[13px] bg-[#f8f9fb] border border-black/[0.09] rounded-xl focus:outline-none focus:border-[#0071e3] focus:bg-white text-[#1d1d1f] font-medium"
            >
              <option value="all">جميع الحالات</option>
              <option value="pending">بانتظار الموافقة ({pendingCount})</option>
              <option value="approved">تم قبول الانضمام ({approvedCount})</option>
              <option value="completed">تم اعتماد الساعات ({completedCount})</option>
              {rejectedCount > 0 && (
                <option value="rejected">مرفوض ({rejectedCount})</option>
              )}
            </select>
          </div>

          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-[#86868b] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث باسم الطالب أو رقم الجوال..."
              className="w-full h-11 pr-10 pl-3.5 text-[13px] bg-[#f8f9fb] border border-black/[0.09] rounded-xl focus:outline-none focus:border-[#0071e3] focus:bg-white text-[#1d1d1f] placeholder:text-[#86868b]"
            />
          </div>
        </div>
      </div>

      {/* ================= LIST OF INITIATIVES WITH JOINING STUDENTS ================= */}
      {programsWithRegs.length === 0 ? (
        <div className="text-center py-20 bg-[#ffffff] rounded-3xl border border-black/[0.04] p-8 space-y-3">
          <HeartHandshake className="w-12 h-12 text-[#86868b] mx-auto opacity-30" />
          <h3 className="text-lg font-semibold text-[#1d1d1f]">لا توجد طلبات انضمام مطابقة</h3>
          <p className="text-[13px] text-[#86868b]">
            ستظهر طلبات الطلاب هنا فور تسجيلهم في المبادرات.
          </p>
          <button
            onClick={() => {
              setSelectedProgramFilter('all');
              setStatusFilter('all');
              setSearchTerm('');
            }}
            className="px-4 py-2 bg-[#0071e3] text-white text-[12px] font-medium rounded-full cursor-pointer"
          >
            إعادة تعيين التصفية
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {programsWithRegs.map(({ prog, regs }) => {
            const progPending = regs.filter((r) => r.isPending).length;
            const progApproved = regs.filter((r) => r.isApproved).length;
            const progCompleted = regs.filter((r) => r.isCompleted).length;
            const targetTask = tasks.find((t) => t.programId === prog.id);
            const defaultHours =
              targetTask?.hours || (prog.hours && prog.hours > 0 ? prog.hours : 2);

            const progDomainMeta = resolveActivityDomainMeta(prog.domain, prog.domainName);
            const seatStats = getProgramSeatStats(prog, tasks, registrations);

            return (
              <div
                key={prog.id}
                className="bg-[#ffffff] rounded-3xl border border-black/[0.04] shadow-[0_2px_8px_rgba(0,0,0,0.02)] overflow-hidden transition-all"
              >
                {/* Initiative Header Strip */}
                <div className="p-5 sm:p-6 bg-[#f9fafc] border-b border-black/[0.06] space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${progDomainMeta.bgColor} ${progDomainMeta.badgeColor}`}>
                          {progDomainMeta.name}
                        </span>
                        <span className="text-[11px] font-semibold text-[#0071e3] bg-[#ffffff] border border-black/[0.07] px-2.5 py-0.5 rounded-full">
                          {prog.stageLabel}
                        </span>
                        <span className="text-[11.5px] text-[#6e6e73] flex items-center gap-1 font-mono">
                          <Calendar className="w-3.5 h-3.5 text-[#86868b]" />
                          {prog.gregorianDate}
                        </span>
                        {seatStats.isFull && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                            <Lock className="w-3 h-3 text-rose-600" />
                            <span>مقفلة · اكتمل العدد</span>
                          </span>
                        )}
                      </div>

                      <h2 className="text-lg sm:text-xl font-bold text-[#1d1d1f]">
                        {prog.name}
                      </h2>
                    </div>

                    {/* Bulk Actions for this initiative */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {progPending > 0 && (
                        <button
                          onClick={() => {
                            regs.filter((r) => r.isPending).forEach((r) => onApproveRegistration(r.id));
                          }}
                          className="min-h-[38px] px-4 py-1.5 bg-[#ffffff] hover:bg-emerald-50 text-emerald-700 text-[12.5px] font-semibold rounded-full border border-emerald-300 transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>قبول الكل ({progPending})</span>
                        </button>
                      )}

                      {targetTask && (
                        <button
                          onClick={() => onBulkMarkAttendance(targetTask.id, 'completed')}
                          className="min-h-[38px] px-4 py-1.5 bg-[#0071e3] hover:bg-[#0077ed] text-white text-[12.5px] font-semibold rounded-full transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <Award className="w-3.5 h-3.5" />
                          <span>اعتماد ساعات الجميع</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Clean Structured Stats Chips */}
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="inline-flex items-center gap-1.5 bg-white px-3 py-1 rounded-xl border border-black/[0.06] text-[#6e6e73]">
                      <span>المتقدمون:</span>
                      <strong className="text-[#1d1d1f] font-mono tabular-nums">{regs.length}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5 bg-white px-3 py-1 rounded-xl border border-black/[0.06] text-[#6e6e73]">
                      <span>بانتظار الموافقة:</span>
                      <strong className={`font-mono tabular-nums ${progPending > 0 ? 'text-amber-600' : 'text-[#6e6e73]'}`}>{progPending}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5 bg-white px-3 py-1 rounded-xl border border-black/[0.06] text-[#6e6e73]">
                      <span>المقاعد المتاحة:</span>
                      {seatStats.maxSeats !== null ? (
                        <>
                          <strong className={`font-mono tabular-nums ${seatStats.isFull ? 'text-rose-600' : 'text-emerald-700'}`}>{seatStats.remainingSeats}</strong>
                          <span className="text-[#86868b] text-[11px] font-mono tabular-nums">من {seatStats.maxSeats}</span>
                        </>
                      ) : (
                        <strong className="text-[#1d1d1f] font-mono tabular-nums">مفتوح</strong>
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1.5 bg-sky-50/70 px-3 py-1 rounded-xl border border-sky-200/70 text-[#0071e3] font-semibold">
                      <span>الساعات:</span>
                      <strong className="font-mono tabular-nums">{defaultHours} ساعات</strong>
                    </span>
                  </div>
                </div>

                {/* Clean 6-Column Spacious Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-[13px]">
                    <thead className="bg-[#f5f6f8] text-[#6e6e73] text-[12px] font-semibold border-b border-black/[0.06]">
                      <tr>
                        <th className="py-3 px-3 w-11 text-center">#</th>
                        <th className="py-3 px-4">الطالب والصف</th>
                        <th className="py-3 px-4 whitespace-nowrap">رقم الجوال</th>
                        <th className="py-3 px-4 whitespace-nowrap">حالة الطلب</th>
                        <th className="py-3 px-4 text-center whitespace-nowrap">الساعات</th>
                        <th className="py-3 px-4 text-center whitespace-nowrap">الإجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05]">
                      {regs.map((reg, idx) => {
                        const studentMobile = reg.studentMobile || reg.student?.mobile || '-';
                        const stageLabel =
                          reg.studentStage === 'primary' ? 'الابتدائية' : 'المتوسطة';
                        const gradeText = [
                          reg.student?.grade || stageLabel,
                          reg.student?.classroom ? `فصل ${reg.student.classroom}` : '',
                        ]
                          .filter(Boolean)
                          .join(' · ');

                        return (
                          <tr
                            key={reg.id}
                            className={`transition-colors ${
                              reg.isPending
                                ? 'bg-amber-50/25 hover:bg-amber-50/45'
                                : reg.isCompleted
                                ? 'bg-emerald-50/20 hover:bg-emerald-50/35'
                                : 'hover:bg-[#f8f9fb]'
                            }`}
                          >
                            {/* 1. Index */}
                            <td className="py-3.5 px-3 text-center font-mono text-[12px] text-[#86868b]">
                              {idx + 1}
                            </td>

                            {/* 2. Student Name, Grade + Attached Short Report/Photo */}
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-full bg-[#f0f2f5] border border-black/[0.06] flex items-center justify-center font-bold text-[12px] text-[#1d1d1f] shrink-0">
                                  {reg.studentName.charAt(0)}
                                </div>
                                <div className="min-w-0">
                                  <span className="block font-bold text-[#1d1d1f] text-[13.5px]">
                                    {reg.studentName}
                                  </span>
                                  <span className="block text-[11.5px] text-[#6e6e73]">
                                    {gradeText}
                                  </span>
                                </div>
                              </div>
                              {(() => {
                                const stuReport = reports.find(
                                  (rep) => rep.registrationId === reg.id || rep.id === reg.id
                                );
                                if (!stuReport) return null;
                                return (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmDeletePhotoId(null);
                                      setViewingReport(stuReport);
                                    }}
                                    className="mt-2 inline-flex items-center gap-2 p-1.5 pl-3 rounded-xl bg-[#f5f6f8] hover:bg-[#e8eaee] border border-black/[0.06] transition-colors cursor-pointer text-right max-w-full"
                                    title="عرض أو تعديل تقرير وصورة الطالب"
                                  >
                                    {stuReport.photoDataUrl ? (
                                      <img
                                        src={stuReport.photoDataUrl}
                                        alt="صورة الطالب"
                                        className="w-12 aspect-video rounded-lg object-cover shrink-0 border border-black/[0.08]"
                                      />
                                    ) : null}
                                    <div className="min-w-0">
                                      <span className="text-[11.5px] font-bold text-[#1d1d1f] block truncate">
                                        {stuReport.reportText}
                                      </span>
                                      <span className="inline-flex items-center gap-1 text-[10.5px] text-[#6e6e73]">
                                        {!stuReport.photoDataUrl ? (
                                          <span>تقرير بدون صورة · تعديل</span>
                                        ) : stuReport.showPhotoToVisitors ? (
                                          <>
                                            <Eye className="w-3 h-3 text-emerald-600" />
                                            <span>ظاهرة للزائرين</span>
                                          </>
                                        ) : (
                                          <>
                                            <EyeOff className="w-3 h-3 text-amber-600" />
                                            <span>مخفية · ظاهرة للإدارة</span>
                                          </>
                                        )}
                                      </span>
                                    </div>
                                  </button>
                                );
                              })()}
                            </td>

                            {/* 3. Mobile Number */}
                            <td className="py-3.5 px-4 font-mono text-[12.5px] text-[#1d1d1f] tabular-nums whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-[#86868b]" />
                                <span>{studentMobile}</span>
                              </div>
                            </td>

                            {/* 4. Request Status + Date */}
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="space-y-1">
                                {reg.isPending ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                                    <Clock className="w-3 h-3 text-amber-600" />
                                    <span>بانتظار الموافقة</span>
                                  </span>
                                ) : reg.isRejected ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                    <X className="w-3 h-3 text-rose-600" />
                                    <span>مرفوض</span>
                                  </span>
                                ) : reg.isCompleted ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                    <span>ساعات معتمدة</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-semibold bg-sky-100 text-sky-800 border border-sky-200">
                                    <Check className="w-3 h-3 text-sky-600" />
                                    <span>تم القبول</span>
                                  </span>
                                )}
                                <span className="block text-[10.5px] text-[#86868b] font-mono">
                                  {reg.registeredAt}
                                </span>
                              </div>
                            </td>

                            {/* 5. Hours Awarded */}
                            <td className="py-3.5 px-4 text-center font-mono whitespace-nowrap">
                              {reg.isCompleted ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingHoursReg({
                                      id: reg.id,
                                      studentName: reg.studentName,
                                      currentHours: reg.hoursAwarded,
                                      programName: reg.program?.name || prog.name,
                                    });
                                    setEditHoursValue(reg.hoursAwarded || defaultHours);
                                  }}
                                  className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-xl border border-emerald-200 transition-all cursor-pointer group"
                                  title="انقر لتعديل عدد الساعات المعتمدة"
                                >
                                  <Award className="w-3.5 h-3.5 text-emerald-600" />
                                  <span className="font-bold text-[13px]">{reg.hoursAwarded} س</span>
                                  <Edit3 className="w-3 h-3 text-emerald-600 opacity-60 group-hover:opacity-100 transition-opacity" />
                                </button>
                              ) : (
                                <span className="text-[#86868b] bg-[#f5f5f7] px-2.5 py-1 rounded-xl text-[11px] border border-black/[0.04]">
                                  {defaultHours} س مقترحة
                                </span>
                              )}
                            </td>

                            {/* 8. Action Buttons: 'تعديل الساعات', 'عدم الاعتماد', 'حذف من المبادرة' */}
                            <td className="p-3.5 text-center">
                              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                {/* If pending or rejected: Approve button */}
                                {(reg.isPending || reg.isRejected) && (
                                  <button
                                    type="button"
                                    onClick={() => onApproveRegistration(reg.id)}
                                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-medium rounded-full transition-colors flex items-center gap-1 cursor-pointer shadow-none"
                                    title="الموافقة على انضمام الطالب في المبادرة"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>موافق</span>
                                  </button>
                                )}

                                {/* Explicit Reject button if pending */}
                                {reg.isPending && (
                                  <button
                                    type="button"
                                    onClick={() => onRejectRegistration(reg.id)}
                                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-medium rounded-full border border-rose-200 transition-colors flex items-center gap-1 cursor-pointer"
                                    title="رفض أو اعتذار عن الطلب"
                                  >
                                    <X className="w-3.5 h-3.5 text-rose-600" />
                                    <span>رفض</span>
                                  </button>
                                )}

                                {/* If Completed (Certified):
                                    1. تعديل عدد الساعات
                                    2. عدم الاعتماد (إلغاء التوثيق)
                                    3. حذف الطالب من المبادرة
                                */}
                                {reg.isCompleted ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingHoursReg({
                                          id: reg.id,
                                          studentName: reg.studentName,
                                          currentHours: reg.hoursAwarded,
                                          programName: reg.program?.name || prog.name,
                                        });
                                        setEditHoursValue(reg.hoursAwarded || defaultHours);
                                      }}
                                      className="px-2.5 py-1.5 bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] text-[11px] font-medium rounded-full border border-black/[0.08] transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                                      title="تعديل عدد الساعات المعتمدة لهذا الطالب"
                                    >
                                      <Edit3 className="w-3 h-3 text-[#0071e3]" />
                                      <span>تعديل الساعات</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setUncertifyingReg({
                                          id: reg.id,
                                          studentName: reg.studentName,
                                          programName: reg.program?.name || prog.name,
                                          hoursAwarded: reg.hoursAwarded,
                                        });
                                      }}
                                      className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-medium rounded-full border border-amber-200 transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                                      title="عدم الاعتماد / إلغاء توثيق الساعات"
                                    >
                                      <RotateCcw className="w-3 h-3 text-amber-600" />
                                      <span>عدم الاعتماد</span>
                                    </button>
                                  </>
                                ) : !reg.isRejected ? (
                                  /* If not completed and not rejected (pending or approved):
                                     Allow certifying default hours or customizing
                                  */
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => onCertifyHours(reg.id, defaultHours)}
                                      className="px-3 py-1.5 bg-[#0071e3] hover:bg-[#0077ed] text-white text-[11px] font-medium rounded-full transition-all flex items-center gap-1.5 shadow-none cursor-pointer group"
                                      title="اعتماد الساعات بعد انتهاء المبادرة والتأكد من مشاركة الطالب"
                                    >
                                      <Award className="w-3.5 h-3.5 transition-transform group-hover:scale-110" />
                                      <span>اعتماد الساعات ({defaultHours}س)</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingHoursReg({
                                          id: reg.id,
                                          studentName: reg.studentName,
                                          currentHours: defaultHours,
                                          programName: reg.program?.name || prog.name,
                                        });
                                        setEditHoursValue(defaultHours);
                                      }}
                                      className="p-1.5 bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#86868b] hover:text-[#1d1d1f] rounded-full border border-black/[0.06] transition-colors cursor-pointer"
                                      title="تخصيص عدد ساعات واعتمادها"
                                    >
                                      <Edit3 className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : null}

                                {/* Delete Registration from Initiative Button */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeletingReg({
                                      id: reg.id,
                                      studentName: reg.studentName,
                                      programName: reg.program?.name || prog.name,
                                      hoursAwarded: reg.hoursAwarded,
                                      isCompleted: reg.isCompleted,
                                    });
                                  }}
                                  className="p-1.5 text-[#86868b] hover:text-red-600 hover:bg-red-50 rounded-full transition-colors cursor-pointer border border-transparent hover:border-red-100"
                                  title="حذف الطالب من المبادرة نهائياً"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <span className="block text-[10px] text-[#86868b] mt-1 text-center">
                                {reg.isCompleted
                                  ? 'ساعات موثقة · خيارات التعديل والإلغاء متاحة'
                                  : reg.isRejected
                                  ? 'تم رفض الطلب · يمكنك إعادة القبول أو الحذف'
                                  : 'بعد انتهاء المبادرة والتأكد من مشاركة الطالب'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Manual Add Student to Initiative Modal */}
      {showAddStudentModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#ffffff] rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.12)] border border-black/[0.06] relative space-y-5">
            <button
              onClick={() => setShowAddStudentModal(false)}
              className="absolute top-5 left-5 p-1.5 text-[#86868b] hover:text-[#1d1d1f] hover:bg-black/[0.04] rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-[#86868b] uppercase tracking-wide">
                إضافة طالب يدوياً
              </span>
              <h3 className="text-xl font-semibold text-[#1d1d1f] tracking-tight">
                إدراج طالب في كشف المبادرة
              </h3>
              <p className="text-[12px] text-[#86868b]">
                اختر المبادرة والطالب لإضافته فورياً إلى كشف المشاركين.
              </p>
            </div>

            <form onSubmit={handleManualAdd} className="space-y-4">
              <div>
                <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
                  المبادرة أو النشاط:
                </label>
                <select
                  value={manualProgramId}
                  onChange={(e) => setManualProgramId(e.target.value)}
                  className="w-full px-4 py-2.5 text-[13px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3]"
                  required
                >
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.stageLabel})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
                  اختر الطالب من قائمة الطلاب:
                </label>
                <select
                  value={manualStudentId}
                  onChange={(e) => setManualStudentId(e.target.value)}
                  className="w-full px-4 py-2.5 text-[13px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3]"
                  required
                >
                  <option value="">-- اختر طالباً --</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.grade} - {s.classroom})
                    </option>
                  ))}
                </select>
              </div>

              {manualAddError && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-[12px]">
                  {manualAddError}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setManualAddError(null);
                    setShowAddStudentModal(false);
                  }}
                  className="px-4 py-2 text-[12px] text-[#86868b] hover:text-[#1d1d1f]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={!manualStudentId || !manualProgramId}
                  className="px-5 py-2.5 bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-40 text-white text-[13px] font-medium rounded-full cursor-pointer"
                >
                  إضافة واعتماد المشاركة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: EDIT HOURS (تعديل الساعات المعتمدة) ================= */}
      {editingHoursReg && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#ffffff] rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.12)] border border-black/[0.06] relative space-y-5">
            <button
              onClick={() => setEditingHoursReg(null)}
              className="absolute top-5 left-5 p-1.5 text-[#86868b] hover:text-[#1d1d1f] hover:bg-black/[0.04] rounded-full transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-[#0071e3] uppercase tracking-wide">
                لوحة المشرف · تعديل وتوثيق الساعات
              </span>
              <h3 className="text-xl font-semibold text-[#1d1d1f] tracking-tight">
                تعديل عدد الساعات المعتمدة
              </h3>
              <p className="text-[12px] text-[#86868b]">
                الطالب: <strong className="text-[#1d1d1f]">{editingHoursReg.studentName}</strong>
                {editingHoursReg.programName && (
                  <> · المبادرة: <span className="text-[#1d1d1f]">{editingHoursReg.programName}</span></>
                )}
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-[12px] font-medium text-[#1d1d1f] mb-2">
                  عدد الساعات المعتمدة والموثقة:
                </label>

                {/* Number Stepper */}
                <div className="flex items-center justify-center gap-3 bg-[#f5f5f7] p-2 rounded-2xl border border-black/[0.06]">
                  <button
                    type="button"
                    onClick={() => setEditHoursValue((prev) => Math.max(1, prev - 1))}
                    className="w-10 h-10 rounded-xl bg-[#ffffff] hover:bg-[#e8e8ed] text-[#1d1d1f] font-bold flex items-center justify-center border border-black/[0.08] transition-colors cursor-pointer shadow-2xs"
                  >
                    <Minus className="w-4 h-4" />
                  </button>

                  <div className="flex items-baseline gap-1 text-center min-w-[100px] justify-center">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={editHoursValue}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (!isNaN(val)) setEditHoursValue(Math.max(1, Math.min(100, val)));
                      }}
                      className="w-16 text-center text-3xl font-bold text-[#0071e3] font-mono bg-transparent focus:outline-none"
                    />
                    <span className="text-[13px] text-[#86868b] font-medium">ساعات</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditHoursValue((prev) => Math.min(100, prev + 1))}
                    className="w-10 h-10 rounded-xl bg-[#ffffff] hover:bg-[#e8e8ed] text-[#1d1d1f] font-bold flex items-center justify-center border border-black/[0.08] transition-colors cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Quick Preset Buttons */}
              <div>
                <span className="block text-[11px] text-[#86868b] mb-1.5">خيارات سريعة:</span>
                <div className="flex flex-wrap gap-1.5">
                  {[1, 2, 3, 4, 5, 8, 10].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setEditHoursValue(h)}
                      className={`px-3 py-1 text-[11px] font-medium rounded-full border transition-all cursor-pointer ${
                        editHoursValue === h
                          ? 'bg-[#0071e3] text-white border-[#0071e3]'
                          : 'bg-[#ffffff] text-[#1d1d1f] border-black/[0.08] hover:bg-[#f5f5f7]'
                      }`}
                    >
                      {h} {h === 1 ? 'ساعة' : h === 2 ? 'ساعتان' : 'ساعات'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-black/[0.06] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingHoursReg(null)}
                  className="px-4 py-2 text-[12px] text-[#86868b] hover:text-[#1d1d1f] transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCertifyHours(editingHoursReg.id, editHoursValue);
                    setEditingHoursReg(null);
                  }}
                  className="px-5 py-2.5 bg-[#0071e3] hover:bg-[#0077ed] text-white text-[13px] font-medium rounded-full transition-all flex items-center gap-1.5 cursor-pointer shadow-none"
                >
                  <Award className="w-4 h-4" />
                  <span>حفظ واعتماد الساعات ({editHoursValue}س)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: UNCERTIFY HOURS (عدم الاعتماد / إلغاء التوثيق) ================= */}
      {uncertifyingReg && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#ffffff] rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.12)] border border-black/[0.06] relative space-y-4">
            <button
              onClick={() => setUncertifyingReg(null)}
              className="absolute top-5 left-5 p-1.5 text-[#86868b] hover:text-[#1d1d1f] hover:bg-black/[0.04] rounded-full transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
              <RotateCcw className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-[#1d1d1f] tracking-tight">
                تأكيد عدم الاعتماد وإلغاء توثيق الساعات
              </h3>
              <p className="text-[13px] text-[#86868b] leading-relaxed">
                هل أنت متأكد من إلغاء اعتماد وتوثيق الساعات ({uncertifyingReg.hoursAwarded} ساعة) للطالب{' '}
                <strong className="text-[#1d1d1f]">«{uncertifyingReg.studentName}»</strong>؟
              </p>
            </div>

            <div className="p-3 bg-amber-50/60 rounded-2xl border border-amber-200/60 text-[12px] text-amber-900 leading-relaxed">
              سيتم إعادة حالة الطالب إلى (مشارك مقبول) دون ساعات معتمدة، وخصم الساعات من رصيد الطالب وإحصائيات المنصة فوراً مع حفظ التغيير.
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setUncertifyingReg(null)}
                className="px-4 py-2 text-[12px] text-[#86868b] hover:text-[#1d1d1f] transition-colors cursor-pointer"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onUncertifyHours) {
                    onUncertifyHours(uncertifyingReg.id);
                  } else {
                    onUpdateRegistration(uncertifyingReg.id, {
                      attendanceStatus: 'attended',
                      hoursAwarded: 0,
                    });
                  }
                  setUncertifyingReg(null);
                }}
                className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-[12px] font-medium rounded-full transition-all flex items-center gap-1.5 cursor-pointer shadow-none"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>نعم، تأكيد عدم الاعتماد</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: DELETE REGISTRATION (حذف الطالب من المبادرة) ================= */}
      {deletingReg && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#ffffff] rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.12)] border border-black/[0.06] relative space-y-4">
            <button
              onClick={() => setDeletingReg(null)}
              className="absolute top-5 left-5 p-1.5 text-[#86868b] hover:text-[#1d1d1f] hover:bg-black/[0.04] rounded-full transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-[#1d1d1f] tracking-tight">
                حذف الطالب من كشف المبادرة
              </h3>
              <p className="text-[13px] text-[#86868b] leading-relaxed">
                هل أنت متأكد من حذف الطالب{' '}
                <strong className="text-[#1d1d1f]">«{deletingReg.studentName}»</strong> من مبادرة{' '}
                <span className="text-[#1d1d1f] font-medium">{deletingReg.programName || 'هذه المبادرة'}</span>؟
              </p>
            </div>

            <div className="p-3 bg-red-50/60 rounded-2xl border border-red-200/60 text-[12px] text-red-900 leading-relaxed">
              سيتم حذف طلب وتسجيل الطالب بالكامل من هذه المبادرة. إذا كان الطالب قد حصل على ساعات موثقة، فسيتم إزالتها وتحديث إحصائيات المدرسة تلقائياً.
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingReg(null)}
                className="px-4 py-2 text-[12px] text-[#86868b] hover:text-[#1d1d1f] transition-colors cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteRegistration) {
                    onDeleteRegistration(deletingReg.id);
                  }
                  setDeletingReg(null);
                }}
                className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-[12px] font-medium rounded-full transition-all flex items-center gap-1.5 cursor-pointer shadow-none"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>تأكيد حذف الطالب</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Report & Photo Lightbox */}
      {viewingReport && (
        <div
          onClick={() => {
            setConfirmDeletePhotoId(null);
            setViewingReport(null);
          }}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#ffffff] rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl space-y-4 relative"
          >
            <button
              type="button"
              onClick={() => {
                setConfirmDeletePhotoId(null);
                setViewingReport(null);
              }}
              className="absolute top-4 left-4 p-1.5 text-[#86868b] hover:text-[#1d1d1f] hover:bg-black/[0.05] rounded-full transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-0.5 pl-8">
              <h3 className="text-base font-bold text-[#1d1d1f]">
                {viewingReport.studentName}
              </h3>
              <p className="text-[12px] text-[#86868b]">{viewingReport.programName}</p>
            </div>

            {viewingReport.photoDataUrl ? (
              <div className="aspect-video w-full rounded-2xl overflow-hidden border border-black/[0.08] bg-[#f5f5f7]">
                <img
                  src={viewingReport.photoDataUrl}
                  alt={`توثيق ${viewingReport.studentName}`}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-black/[0.12] bg-[#f8f9fb] p-6 text-center text-[12.5px] text-[#6e6e73]">
                لا توجد صورة مرفقة حالياً (تم حذف الصورة أو لم تُرفع بعد).
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[14px] font-bold text-[#1d1d1f] bg-[#f5f5f7] px-3.5 py-1.5 rounded-full">
                «{viewingReport.reportText}»
              </span>

              {viewingReport.photoDataUrl && (
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border ${
                    viewingReport.showPhotoToVisitors
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {viewingReport.showPhotoToVisitors ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>ظاهرة للزائرين</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>مخفية عن الزائرين · ظاهرة للإدارة</span>
                    </>
                  )}
                </span>
              )}
            </div>

            {/* Administration Photo Edit / Delete Actions */}
            {(onSaveReport || onDeleteReportPhoto) && (
              <div className="pt-3 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
                {confirmDeletePhotoId === viewingReport.id ? (
                  <div className="w-full flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200">
                    <span className="text-[12px] font-semibold text-rose-800">
                      تأكيد حذف الصورة نهائياً مع الإبقاء على التقرير؟
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePhotoId(null)}
                        className="px-3 py-1.5 text-[12px] font-semibold text-[#1d1d1f] bg-white border border-black/[0.08] rounded-full cursor-pointer"
                      >
                        إلغاء
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (onDeleteReportPhoto) {
                            onDeleteReportPhoto(viewingReport.id);
                          }
                          setConfirmDeletePhotoId(null);
                          setViewingReport(null);
                        }}
                        className="px-3.5 py-1.5 text-[12px] font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-full cursor-pointer"
                      >
                        نعم، حذف الصورة
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="w-full flex flex-wrap items-center justify-end gap-2">
                    {onSaveReport && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = viewingReport;
                          setViewingReport(null);
                          setEditingReport(target);
                        }}
                        className="px-4 py-2 bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] text-[12px] font-semibold rounded-full transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#0071e3]" />
                        <span>{viewingReport.photoDataUrl ? 'تعديل الصورة والتقرير' : 'إضافة صورة وتعديل'}</span>
                      </button>
                    )}
                    {viewingReport.photoDataUrl && onDeleteReportPhoto && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePhotoId(viewingReport.id)}
                        className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[12px] font-semibold rounded-full transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        <span>حذف الصورة</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Administration Edit Report & Photo Modal */}
      {editingReport && onSaveReport && (
        <StudentReportModal
          isOpen={!!editingReport}
          onClose={() => setEditingReport(null)}
          registrationId={editingReport.registrationId}
          programId={editingReport.programId}
          programName={editingReport.programName || 'مبادرة تطوعية'}
          taskId={editingReport.taskId || editingReport.registrationId}
          studentId={editingReport.studentId}
          studentName={editingReport.studentName}
          existingReport={editingReport}
          isAdminMode
          onSaveReport={async (updated) => {
            const ok = await onSaveReport(updated);
            if (ok !== false) {
              setEditingReport(null);
            }
            return ok;
          }}
        />
      )}
    </div>
  );
};
