import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Search,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  ActivityProgram,
  Student,
  VolunteerRegistration,
  VolunteerTask,
} from '../../types';

interface ApprovalsBoardProps {
  programs: ActivityProgram[];
  tasks: VolunteerTask[];
  students: Student[];
  registrations: VolunteerRegistration[];
  onApproveRegistration: (registrationId: string) => void;
  onRejectRegistration: (registrationId: string) => void;
}

type ApprovalFilter = 'all' | 'pending' | 'approved' | 'rejected';

export const ApprovalsBoard: React.FC<ApprovalsBoardProps> = ({
  programs,
  tasks,
  students,
  registrations,
  onApproveRegistration,
  onRejectRegistration,
}) => {
  const [filter, setFilter] = useState<ApprovalFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const enrichedRequests = useMemo(() => {
    return registrations
      .map((reg) => {
        const student = students.find(
          (s) =>
            s.id === reg.studentId ||
            (reg.studentMobile && s.mobile === reg.studentMobile)
        );
        const task = tasks.find((t) => t.id === reg.taskId);
        const program = programs.find(
          (p) => p.id === (reg.programId || task?.programId)
        );

        const isCompleted = reg.attendanceStatus === 'completed';
        const isRejected = reg.approvalStatus === 'rejected';
        const isApproved =
          !isRejected &&
          !isCompleted &&
          (reg.approvalStatus === 'approved' ||
            reg.attendanceStatus === 'attended');
        const isPending = !isRejected && !isCompleted && !isApproved;

        const studentName = student?.name || reg.studentName || 'طالب';
        const gradeParts = [student?.grade, student?.classroom]
          .filter((v) => v && v.trim() !== '')
          .join(' · ');
        const stageFallback =
          (student?.stage || reg.studentStage) === 'primary'
            ? 'المرحلة الابتدائية'
            : (student?.stage || reg.studentStage) === 'intermediate'
            ? 'المرحلة المتوسطة'
            : '';
        const classLabel = gradeParts || stageFallback || 'غير محدد';
        const initiativeName =
          program?.name || reg.programName || task?.programName || task?.title || 'مبادرة تطوعية';

        // Sort priority: pending (0) -> approved (1) -> completed (2) -> rejected (3)
        const priority = isPending ? 0 : isApproved ? 1 : isCompleted ? 2 : 3;

        return {
          reg,
          studentName,
          classLabel,
          initiativeName,
          isPending,
          isApproved,
          isCompleted,
          isRejected,
          priority,
        };
      })
      .sort((a, b) => {
        if (a.priority !== b.priority) return a.priority - b.priority;
        return (b.reg.registeredAt || '').localeCompare(a.reg.registeredAt || '');
      });
  }, [registrations, students, tasks, programs]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    enrichedRequests.forEach((item) => {
      if (item.isPending) pending += 1;
      else if (item.isApproved || item.isCompleted) approved += 1;
      else if (item.isRejected) rejected += 1;
    });
    return {
      all: enrichedRequests.length,
      pending,
      approved,
      rejected,
    };
  }, [enrichedRequests]);

  const filteredRequests = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return enrichedRequests.filter((item) => {
      if (filter === 'pending' && !item.isPending) return false;
      if (filter === 'approved' && !item.isApproved && !item.isCompleted) return false;
      if (filter === 'rejected' && !item.isRejected) return false;

      if (q) {
        const matchStudent = item.studentName.toLowerCase().includes(q);
        const matchClass = item.classLabel.toLowerCase().includes(q);
        const matchInit = item.initiativeName.toLowerCase().includes(q);
        if (!matchStudent && !matchClass && !matchInit) return false;
      }
      return true;
    });
  }, [enrichedRequests, filter, searchTerm]);

  const handleApproveAllPending = () => {
    const pendingItems = enrichedRequests.filter((item) => item.isPending);
    pendingItems.forEach((item) => {
      onApproveRegistration(item.reg.id);
    });
  };

  return (
    <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-200">
      {/* Header & Mobile-Friendly Filter Controls */}
      <div className="bg-[#ffffff] rounded-3xl p-4 sm:p-6 border border-black/[0.05] shadow-[0_2px_10px_rgba(0,0,0,0.03)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#0071e3]/10 text-[#0071e3] flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#1d1d1f] tracking-tight">
                لوحة القبول
              </h1>
              <p className="text-[12px] text-[#86868b] font-mono tabular-nums">
                {counts.pending > 0
                  ? `${counts.pending} طلب بانتظار القبول · إجمالي ${counts.all}`
                  : `إجمالي طلبات الانضمام: ${counts.all}`}
              </p>
            </div>
          </div>

          {counts.pending > 1 && (
            <button
              type="button"
              onClick={handleApproveAllPending}
              className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-[13px] font-semibold rounded-2xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>قبول الكل ({counts.pending})</span>
            </button>
          )}
        </div>

        {/* 4 Clean Filter Chips (2x2 Grid on Mobile, Row on Desktop) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`min-h-[44px] px-3 py-2 rounded-2xl text-[13px] font-semibold border transition-all flex items-center justify-between cursor-pointer ${
              filter === 'all'
                ? 'bg-[#1d1d1f] text-white border-[#1d1d1f]'
                : 'bg-[#f5f5f7] text-[#1d1d1f] border-black/[0.04] hover:bg-[#e8e8ed]'
            }`}
          >
            <span>الكل</span>
            <span className="font-mono tabular-nums text-[12px] opacity-85">
              {counts.all}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilter('pending')}
            className={`min-h-[44px] px-3 py-2 rounded-2xl text-[13px] font-semibold border transition-all flex items-center justify-between cursor-pointer ${
              filter === 'pending'
                ? 'bg-amber-500 text-white border-amber-500'
                : 'bg-amber-50 text-amber-900 border-amber-200/80 hover:bg-amber-100'
            }`}
          >
            <span>بانتظار القبول</span>
            <span className="font-mono tabular-nums text-[12px]">
              {counts.pending}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilter('approved')}
            className={`min-h-[44px] px-3 py-2 rounded-2xl text-[13px] font-semibold border transition-all flex items-center justify-between cursor-pointer ${
              filter === 'approved'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-emerald-50 text-emerald-900 border-emerald-200/80 hover:bg-emerald-100'
            }`}
          >
            <span>مقبول</span>
            <span className="font-mono tabular-nums text-[12px]">
              {counts.approved}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilter('rejected')}
            className={`min-h-[44px] px-3 py-2 rounded-2xl text-[13px] font-semibold border transition-all flex items-center justify-between cursor-pointer ${
              filter === 'rejected'
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-rose-50 text-rose-800 border-rose-200/80 hover:bg-rose-100'
            }`}
          >
            <span>مرفوض</span>
            <span className="font-mono tabular-nums text-[12px]">
              {counts.rejected}
            </span>
          </button>
        </div>

        {/* Search Box */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#86868b] absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="ابحث باسم الطالب، الصف، أو اسم المبادرة..."
            className="w-full min-h-[44px] pr-10 pl-4 py-2 text-[13px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white transition-colors"
          />
        </div>
      </div>

      {/* Unified Join Requests List */}
      {filteredRequests.length === 0 ? (
        <div className="bg-[#ffffff] rounded-3xl p-10 text-center border border-black/[0.05] space-y-2">
          <UserCheck className="w-10 h-10 text-[#86868b] mx-auto opacity-35" />
          <h3 className="text-base font-semibold text-[#1d1d1f]">
            لا توجد طلبات انضمام مطابقة
          </h3>
          {(filter !== 'all' || searchTerm.trim() !== '') && (
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setSearchTerm('');
              }}
              className="mt-2 px-4 py-2 text-[12px] font-semibold text-[#0071e3] bg-[#0071e3]/10 rounded-full cursor-pointer"
            >
              عرض جميع الطلبات
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5 sm:space-y-3">
          {filteredRequests.map(
            ({
              reg,
              studentName,
              classLabel,
              initiativeName,
              isPending,
              isApproved,
              isCompleted,
              isRejected,
            }) => (
              <div
                key={reg.id}
                className={`bg-[#ffffff] rounded-2xl sm:rounded-3xl p-4 sm:p-5 border shadow-[0_2px_8px_rgba(0,0,0,0.025)] transition-all flex flex-col md:flex-row md:items-center justify-between gap-3.5 ${
                  isPending
                    ? 'border-amber-300/90 ring-1 ring-amber-100'
                    : isRejected
                    ? 'border-rose-200/80 bg-[#fffafa]'
                    : 'border-black/[0.06]'
                }`}
              >
                {/* Student Name, Class, Initiative Name */}
                <div className="space-y-2 min-w-0 flex-1">
                  {/* Top Row: Student Name + Status Pill */}
                  <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2">
                    <h3 className="text-[15.5px] sm:text-[16.5px] font-bold text-[#1d1d1f] leading-snug">
                      {studentName}
                    </h3>

                    {isPending ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                        <Clock className="w-3 h-3" />
                        <span>بانتظار القبول</span>
                      </span>
                    ) : isCompleted ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>معتمد ({reg.hoursAwarded}س)</span>
                      </span>
                    ) : isApproved ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                        <Check className="w-3 h-3" />
                        <span>تم القبول</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                        <XCircle className="w-3 h-3" />
                        <span>مرفوض</span>
                      </span>
                    )}
                  </div>

                  {/* Clear Metadata Grid: Class + Initiative */}
                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1.5 sm:gap-3 text-[13px]">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11.5px] font-medium text-[#86868b] shrink-0">
                        الصف:
                      </span>
                      <span className="font-semibold text-[#1d1d1f] bg-[#f5f5f7] px-2.5 py-0.5 rounded-lg text-[12.5px]">
                        {classLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[11.5px] font-medium text-[#86868b] shrink-0">
                        المبادرة:
                      </span>
                      <span className="font-semibold text-[#0071e3] truncate">
                        {initiativeName}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons: Accept / Reject (Large Touch Targets on Mobile) */}
                {!isCompleted && (
                  <div className="grid grid-cols-2 md:flex items-center gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-black/[0.05]">
                    <button
                      type="button"
                      disabled={isApproved}
                      onClick={() => onApproveRegistration(reg.id)}
                      className={`min-h-[44px] md:min-w-[104px] px-4 py-2 rounded-2xl text-[13.5px] font-bold transition-all flex items-center justify-center gap-1.5 ${
                        isApproved
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default opacity-80'
                          : 'bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white shadow-xs cursor-pointer'
                      }`}
                    >
                      <Check className="w-4 h-4 shrink-0" />
                      <span>{isApproved ? 'مقبول' : 'قبول'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isRejected}
                      onClick={() => onRejectRegistration(reg.id)}
                      className={`min-h-[44px] md:min-w-[104px] px-4 py-2 rounded-2xl text-[13.5px] font-bold transition-all flex items-center justify-center gap-1.5 ${
                        isRejected
                          ? 'bg-rose-50 text-rose-500 border border-rose-200 cursor-default opacity-80'
                          : 'bg-white hover:bg-rose-50 active:scale-[0.98] text-rose-600 border-2 border-rose-200 hover:border-rose-300 cursor-pointer'
                      }`}
                    >
                      <X className="w-4 h-4 shrink-0" />
                      <span>{isRejected ? 'مرفوض' : 'رفض'}</span>
                    </button>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};
