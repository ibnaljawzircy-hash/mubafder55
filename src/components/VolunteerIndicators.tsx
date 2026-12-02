import React from 'react';
import {
  Award,
  CheckCircle2,
  Shield,
  Star,
  Users,
} from 'lucide-react';
import { ActivityProgram, Student, VolunteerRegistration, VolunteerTask } from '../types';

interface VolunteerIndicatorsProps {
  programs: ActivityProgram[];
  students: Student[];
  tasks: VolunteerTask[];
  registrations: VolunteerRegistration[];
  headingLevel?: 'h1' | 'h2';
  compact?: boolean;
  actions?: React.ReactNode;
}

export const VolunteerIndicators: React.FC<VolunteerIndicatorsProps> = ({
  programs,
  students,
  tasks,
  registrations,
  headingLevel = 'h2',
  compact = false,
  actions,
}) => {
  const totalCertifiedHours = registrations
    .filter((r) => r.attendanceStatus === 'completed')
    .reduce((sum, r) => sum + r.hoursAwarded, 0);

  const activeVolunteerStudentsCount = new Set(
    registrations
      .filter((r) => r.attendanceStatus === 'completed' || r.attendanceStatus === 'attended')
      .map((r) => r.studentId)
  ).size;
  const totalSchoolStudents = students.length;
  const volunteerRatioPercent =
    totalSchoolStudents > 0
      ? Math.round((activeVolunteerStudentsCount / totalSchoolStudents) * 100)
      : 0;

  const executedInitiativesCount = programs.filter((p) =>
    registrations.some(
      (r) =>
        r.attendanceStatus === 'completed' &&
        (r.programId === p.id || tasks.some((t) => t.id === r.taskId && t.programId === p.id))
    )
  ).length;
  const completedTasksCount = tasks.filter((t) =>
    registrations.some((r) => r.taskId === t.id && r.attendanceStatus === 'completed')
  ).length;

  const attendedOrCompletedCount = registrations.filter(
    (r) => r.attendanceStatus === 'completed' || r.attendanceStatus === 'attended'
  ).length;
  const absentCount = registrations.filter((r) => r.attendanceStatus === 'absent').length;
  const evaluatedRegistrationsCount = attendedOrCompletedCount + absentCount;
  const attendanceCommitmentRate =
    evaluatedRegistrationsCount > 0
      ? Math.round((attendedOrCompletedCount / evaluatedRegistrationsCount) * 100)
      : 100;

  const ratedRegistrations = registrations.filter(
    (r) => typeof r.rating === 'number' && r.rating > 0
  );
  const averageSatisfaction =
    ratedRegistrations.length > 0
      ? (
          ratedRegistrations.reduce((sum, r) => sum + (r.rating || 5), 0) /
          ratedRegistrations.length
        ).toFixed(1)
      : '5.0';

  const HeadingTag = headingLevel;

  return (
    <div
      className={`bg-[#ffffff] rounded-3xl border border-black/[0.04] shadow-[0_2px_8px_rgba(0,0,0,0.02)] ${
        compact ? 'p-3.5 sm:p-4 space-y-3' : 'p-5 sm:p-7 space-y-5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <HeadingTag
          className={
            compact
              ? 'text-[13px] sm:text-[14px] font-semibold text-[#1d1d1f] tracking-tight'
              : 'text-xl sm:text-2xl font-semibold text-[#1d1d1f] tracking-tight'
          }
        >
          مؤشرات التطوع
        </HeadingTag>

        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
        )}
      </div>

      {/* 5 Clean Visual KPI Cards */}
      <div
        className={`grid ${
          compact
            ? 'grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3'
            : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4'
        }`}
      >
        {/* 1. الساعات المعتمدة */}
        <div
          className={`bg-gradient-to-br from-emerald-50/80 via-white to-white rounded-2xl border border-emerald-300/90 flex flex-col justify-between ${
            compact ? 'p-3.5 space-y-1.5' : 'p-4 sm:p-5 space-y-2'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-emerald-900">
              الساعات المعتمدة
            </span>
            <Award className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>

          <div className="flex items-baseline gap-1.5 pt-1">
            <span className="text-2xl sm:text-3xl font-bold text-emerald-900 font-mono tabular-nums tracking-tight">
              {totalCertifiedHours}
            </span>
            <span className="text-[12px] font-medium text-emerald-700">ساعة</span>
          </div>
        </div>

        {/* 2. نسبة المتطوعين */}
        <div
          className={`bg-[#f5f5f7] rounded-2xl border border-black/[0.04] flex flex-col justify-between hover:bg-[#efeff2] transition-colors ${
            compact ? 'p-3.5 space-y-1.5' : 'p-4 sm:p-5 space-y-2'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#1d1d1f]">
              نسبة المتطوعين
            </span>
            <Users className="w-4 h-4 text-sky-600 shrink-0" />
          </div>

          <div className="pt-1">
            <span className="text-2xl sm:text-3xl font-bold text-[#1d1d1f] font-mono tabular-nums tracking-tight block">
              {volunteerRatioPercent}%
            </span>
            <span className="text-[11px] text-[#86868b] font-mono tabular-nums mt-0.5 block">
              {activeVolunteerStudentsCount} / {totalSchoolStudents} طالب
            </span>
          </div>
        </div>

        {/* 3. المبادرات المنفذة */}
        <div
          className={`bg-[#f5f5f7] rounded-2xl border border-black/[0.04] flex flex-col justify-between hover:bg-[#efeff2] transition-colors ${
            compact ? 'p-3.5 space-y-1.5' : 'p-4 sm:p-5 space-y-2'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#1d1d1f]">
              المبادرات المنفذة
            </span>
            <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
          </div>

          <div className="pt-1">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-bold text-[#1d1d1f] font-mono tabular-nums tracking-tight">
                {executedInitiativesCount}
              </span>
              <span className="text-[12px] text-[#86868b]">مبادرة</span>
            </div>
            <span className="text-[11px] text-[#86868b] font-mono tabular-nums mt-0.5 block">
              {completedTasksCount} مهمة منجزة
            </span>
          </div>
        </div>

        {/* 4. الالتزام بالحضور */}
        <div
          className={`bg-[#f5f5f7] rounded-2xl border border-black/[0.04] flex flex-col justify-between hover:bg-[#efeff2] transition-colors ${
            compact ? 'p-3.5 space-y-1.5' : 'p-4 sm:p-5 space-y-2'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#1d1d1f]">
              الالتزام بالحضور
            </span>
            <Shield className="w-4 h-4 text-[#0071e3] shrink-0" />
          </div>

          <div className="pt-1">
            <span className="text-2xl sm:text-3xl font-bold text-[#0071e3] font-mono tabular-nums tracking-tight block">
              {attendanceCommitmentRate}%
            </span>
            <span className="text-[11px] text-[#86868b] font-mono tabular-nums mt-0.5 block">
              حضور {attendedOrCompletedCount} · غياب {absentCount}
            </span>
          </div>
        </div>

        {/* 5. رضا الطلاب */}
        <div
          className={`bg-gradient-to-br from-amber-50/70 via-white to-white rounded-2xl border border-amber-200/90 flex flex-col justify-between ${
            compact
              ? 'col-span-2 lg:col-span-1 p-3.5 space-y-1.5'
              : 'col-span-2 sm:col-span-1 p-4 sm:p-5 space-y-2'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-amber-900">
              رضا الطلاب
            </span>
            <Star className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0" />
          </div>

          <div className="pt-1">
            <div className="flex items-baseline gap-1">
              <span className="text-2xl sm:text-3xl font-bold text-amber-900 font-mono tabular-nums tracking-tight">
                {averageSatisfaction}
              </span>
              <span className="text-[12px] font-medium text-amber-700">/ 5</span>
            </div>
            <div className="flex items-center gap-0.5 mt-1 text-amber-400">
              {[1, 2, 3, 4, 5].map((i) => (
                <Star
                  key={i}
                  className={`w-3 h-3 ${
                    i <= Math.round(parseFloat(averageSatisfaction))
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-stone-300'
                  }`}
                />
              ))}
              <span className="text-[10.5px] text-amber-800 mr-1 font-mono tabular-nums">
                ({ratedRegistrations.length})
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
