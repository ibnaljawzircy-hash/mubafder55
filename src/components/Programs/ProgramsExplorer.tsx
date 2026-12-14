import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  GraduationCap,
  HeartHandshake,
  Image as ImageIcon,
  MapPin,
  Lock,
  Plus,
  FileSpreadsheet,
  Share2,
  Sliders,
  Tag,
  Trash2,
  UserPlus,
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
import {
  getProgramSeatStats,
  getProgramStatus,
  resolveActivityDomainMeta,
  resolveProgramDomainId,
  sortProgramsChronologically,
} from '../../utils/programHelpers';
import { AddProgramModal } from './AddProgramModal';
import { AddTaskModal } from './AddTaskModal';
import { EditProgramModal } from './EditProgramModal';
import { EditTaskModal } from './EditTaskModal';
import { WhatsAppShareModal } from './WhatsAppShareModal';
import { ImportProgramsModal } from './ImportProgramsModal';
import { TaskRegistrationModal } from '../StudentPortal/TaskRegistrationModal';
import { StudentReportModal } from '../StudentPortal/StudentReportModal';
import { VolunteerIndicators } from '../VolunteerIndicators';

interface ProgramsExplorerProps {
  programs: ActivityProgram[];
  tasks: VolunteerTask[];
  registrations: VolunteerRegistration[];
  students: Student[];
  reports?: StudentReport[];
  currentStudent: Student | null;
  isSupervisor?: boolean;
  onAddProgram: (program: Omit<ActivityProgram, 'id'>) => ActivityProgram | void;
  onBatchAddPrograms?: (programs: ActivityProgram[], tasks: VolunteerTask[]) => void;
  onUpdateProgram?: (program: ActivityProgram) => void;
  onDeleteProgram?: (programId: string) => void;
  onAddTask: (task: Omit<VolunteerTask, 'id' | 'checkInCode'>) => void;
  onUpdateTask?: (task: VolunteerTask) => void;
  onDeleteTask?: (taskId: string) => void;
  onConfirmRegistration: (student: Student, taskId: string, enteredPassword?: string) => void;
  onApproveRegistration?: (registrationId: string) => void;
  onRejectRegistration?: (registrationId: string) => void;
  onCertifyHours?: (registrationId: string, hours?: number) => void;
  onSaveReport?: (report: StudentReport) => Promise<boolean | void> | boolean | void;
  onDeleteReportPhoto?: (reportId: string) => void;
  onOpenCertificate?: () => void;
  onOpenMyTasks?: () => void;
  onRequestSupervisorAccess: () => void;
  onRequestStudentLogin: () => void;
}

export const ProgramsExplorer: React.FC<ProgramsExplorerProps> = ({
  programs,
  tasks,
  registrations,
  students,
  reports = [],
  currentStudent,
  isSupervisor = false,
  onAddProgram,
  onBatchAddPrograms,
  onUpdateProgram,
  onDeleteProgram,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onConfirmRegistration,
  onApproveRegistration,
  onRejectRegistration,
  onCertifyHours,
  onSaveReport,
  onDeleteReportPhoto,
  onOpenCertificate,
  onOpenMyTasks,
  onRequestSupervisorAccess,
  onRequestStudentLogin,
}) => {
  const [selectedProgramId, setSelectedProgramId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('program') || params.get('p') || null;
    }
    return null;
  });

  // Strict Permissions: A logged-in student NEVER receives supervisor powers.
  // Adding tasks, editing initiatives, and deleting are exclusively for the verified supervisor.
  const isEffectiveSupervisor = Boolean(isSupervisor && !currentStudent);

  // Modals state
  const [isAddProgramOpen, setIsAddProgramOpen] = useState(false);
  const [isImportExcelOpen, setIsImportExcelOpen] = useState(false);
  const [previewReport, setPreviewReport] = useState<StudentReport | null>(null);
  const [editingReport, setEditingReport] = useState<StudentReport | null>(null);
  const [studentReportModalTarget, setStudentReportModalTarget] = useState<{
    registrationId: string;
    programId: string;
    programName: string;
    taskId: string;
    existingReport?: StudentReport;
  } | null>(null);
  const [deletingPhotoReport, setDeletingPhotoReport] = useState<StudentReport | null>(null);
  const [isAddTaskOpen, setIsAddTaskOpen] = useState(false);
  const [programToEdit, setProgramToEdit] = useState<ActivityProgram | null>(null);
  const [taskToEdit, setTaskToEdit] = useState<VolunteerTask | null>(null);
  const [programForWhatsApp, setProgramForWhatsApp] = useState<ActivityProgram | null>(null);
  const [taskForRegistration, setTaskForRegistration] = useState<VolunteerTask | null>(null);
  const [programToDelete, setProgramToDelete] = useState<ActivityProgram | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<VolunteerTask | null>(null);
  const [isDescExpanded, setIsDescExpanded] = useState(false);
  // Status filter state: 'all' | 'ongoing' | 'upcoming' | 'completed'
  const [statusFilter, setStatusFilter] = useState<'all' | 'ongoing' | 'upcoming' | 'completed'>('all');

  // Chronologically sorted programs (التسلسل التاريخي: الأقدم ← الحالي ← القادم)
  const chronologicalPrograms = React.useMemo(() => {
    return sortProgramsChronologically(programs);
  }, [programs]);

  // Filtered initiatives according to user's selected status tab
  const filteredPrograms = React.useMemo(() => {
    if (statusFilter === 'all') return chronologicalPrograms;
    return chronologicalPrograms.filter((p) => getProgramStatus(p) === statusFilter);
  }, [chronologicalPrograms, statusFilter]);

  const getDefaultWheelIndex = React.useCallback((list: ActivityProgram[]): number => {
    if (list.length === 0) return 0;
    const ongoingIdx = list.findIndex((p) => getProgramStatus(p) === 'ongoing');
    if (ongoingIdx !== -1) return ongoingIdx;
    const upcomingIdx = list.findIndex((p) => getProgramStatus(p) === 'upcoming');
    if (upcomingIdx !== -1) return upcomingIdx;
    return Math.max(0, list.length - 1);
  }, []);

  const [activeWheelIndex, setActiveWheelIndex] = useState<number>(() =>
    getDefaultWheelIndex(filteredPrograms)
  );
  const [dragOffsetY, setDragOffsetY] = useState<number>(0);
  const [isWheelDragging, setIsWheelDragging] = useState<boolean>(false);

  const wheelContainerRef = React.useRef<HTMLDivElement | null>(null);
  const hasUserSpunRef = React.useRef<boolean>(false);
  const prevStatusFilterRef = React.useRef(statusFilter);
  const wheelCooldownRef = React.useRef<number>(0);
  const wheelAccumRef = React.useRef<number>(0);
  const suppressCardClickRef = React.useRef<boolean>(false);
  const pointerDragRef = React.useRef<{
    startY: number;
    lastDy: number;
    moved: boolean;
    pointerId: number;
  } | null>(null);

  const clampedWheelIndex =
    filteredPrograms.length > 0
      ? Math.min(Math.max(activeWheelIndex, 0), filteredPrograms.length - 1)
      : 0;

  React.useEffect(() => {
    const filterChanged = prevStatusFilterRef.current !== statusFilter;
    prevStatusFilterRef.current = statusFilter;

    if (filterChanged) {
      hasUserSpunRef.current = false;
      setActiveWheelIndex(getDefaultWheelIndex(filteredPrograms));
      return;
    }

    if (!hasUserSpunRef.current && filteredPrograms.length > 0) {
      setActiveWheelIndex(getDefaultWheelIndex(filteredPrograms));
      return;
    }

    if (filteredPrograms.length > 0 && activeWheelIndex >= filteredPrograms.length) {
      setActiveWheelIndex(filteredPrograms.length - 1);
    }
  }, [statusFilter, filteredPrograms, activeWheelIndex, getDefaultWheelIndex]);

  const stepWheel = React.useCallback(
    (delta: number) => {
      if (filteredPrograms.length <= 1) return;
      hasUserSpunRef.current = true;
      setActiveWheelIndex((prev) =>
        Math.min(filteredPrograms.length - 1, Math.max(0, prev + delta))
      );
    },
    [filteredPrograms.length]
  );

  // Non-passive touch & wheel gestures for smooth drum rotation:
  // Swipe/scroll UP -> upcoming (+1), swipe/scroll DOWN -> older/completed (-1)
  React.useEffect(() => {
    const el = wheelContainerRef.current;
    if (!el || filteredPrograms.length <= 1) return;

    let touchStartX = 0;
    let touchStartY = 0;
    let touchDy = 0;
    let touchMode: 'pending' | 'wheel' | 'scroll' = 'pending';

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchDy = 0;
      touchMode = 'pending';
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - touchStartX;
      const dy = e.touches[0].clientY - touchStartY;

      if (touchMode === 'pending') {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          touchMode = 'scroll';
          return;
        }
        const canGoNext = dy < 0 && clampedWheelIndex < filteredPrograms.length - 1;
        const canGoPrev = dy > 0 && clampedWheelIndex > 0;
        if (canGoNext || canGoPrev) {
          touchMode = 'wheel';
          setIsWheelDragging(true);
        } else {
          touchMode = 'scroll';
          return;
        }
      }

      if (touchMode === 'wheel') {
        e.preventDefault();
        touchDy = dy;
        const clampedDrag = Math.max(-84, Math.min(84, dy * 0.6));
        setDragOffsetY(clampedDrag);
      }
    };

    const onTouchEnd = () => {
      if (touchMode === 'wheel') {
        if (Math.abs(touchDy) >= 32) {
          suppressCardClickRef.current = true;
          window.setTimeout(() => {
            suppressCardClickRef.current = false;
          }, 120);
          stepWheel(touchDy < 0 ? 1 : -1);
        }
        setDragOffsetY(0);
        setIsWheelDragging(false);
      }
      touchMode = 'pending';
    };

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (e.deltaY === 0) return;

      const wantsNext = e.deltaY > 0;
      const canStep = wantsNext
        ? clampedWheelIndex < filteredPrograms.length - 1
        : clampedWheelIndex > 0;

      if (!canStep) return;

      e.preventDefault();
      const now = Date.now();
      if (now - wheelCooldownRef.current < 260) {
        wheelAccumRef.current = 0;
        return;
      }

      wheelAccumRef.current += e.deltaY;
      if (Math.abs(wheelAccumRef.current) >= 24) {
        stepWheel(wheelAccumRef.current > 0 ? 1 : -1);
        wheelCooldownRef.current = now;
        wheelAccumRef.current = 0;
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('wheel', onWheel);
    };
  }, [clampedWheelIndex, filteredPrograms.length, stepWheel]);

  const ongoingCount = React.useMemo(() => {
    return chronologicalPrograms.filter((p) => getProgramStatus(p) === 'ongoing').length;
  }, [chronologicalPrograms]);

  const upcomingCount = React.useMemo(() => {
    return chronologicalPrograms.filter((p) => getProgramStatus(p) === 'upcoming').length;
  }, [chronologicalPrograms]);

  const completedCount = React.useMemo(() => {
    return chronologicalPrograms.filter((p) => getProgramStatus(p) === 'completed').length;
  }, [chronologicalPrograms]);

  const handleSelectProgram = (id: string | null) => {
    setSelectedProgramId(id);
    setIsDescExpanded(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (id) {
        url.searchParams.set('program', id);
      } else {
        url.searchParams.delete('program');
        url.searchParams.delete('p');
      }
      window.history.replaceState({}, '', url.toString());
    }
  };

  const selectedProgram = programs.find((p) => p.id === selectedProgramId);
  const tasksForSelectedProgram = tasks.filter((t) => t.programId === selectedProgramId);

  const selectedProgramRegs = registrations.filter((r) => {
    if (!selectedProgramId) return false;
    return (
      r.programId === selectedProgramId ||
      r.taskId === `task-prog-${selectedProgramId}` ||
      tasks.some((t) => t.id === r.taskId && t.programId === selectedProgramId) ||
      (selectedProgram?.name && r.programName?.trim() === selectedProgram.name.trim())
    );
  });

  const currentStudentProgramReg = currentStudent
    ? selectedProgramRegs.find((r) => r.studentId === currentStudent.id)
    : null;

  const isStudentRegistered = (taskId: string) => {
    if (!currentStudent) return false;
    return registrations.some((r) => r.taskId === taskId && r.studentId === currentStudent.id);
  };

  const handleJoinInitiative = (targetProg?: ActivityProgram) => {
    const progToJoin = targetProg || selectedProgram;
    if (!progToJoin) return;

    if (getProgramStatus(progToJoin) === 'completed') {
      return;
    }

    const progTasks = tasks.filter((t) => t.programId === progToJoin.id);
    const seatStats = getProgramSeatStats(progToJoin, tasks, registrations);
    const alreadyActiveInProg = currentStudent
      ? registrations.some(
          (r) =>
            r.studentId === currentStudent.id &&
            (r.programId === progToJoin.id || progTasks.some((t) => t.id === r.taskId)) &&
            r.approvalStatus !== 'rejected' &&
            r.attendanceStatus !== 'absent'
        )
      : false;

    if (seatStats.isFull && !alreadyActiveInProg) {
      return;
    }

    let availableTask =
      progTasks.find((t) => !isStudentRegistered(t.id)) ||
      progTasks[0];

    // If program doesn't have an explicit task created yet, create a default volunteer task on the fly
    if (!availableTask) {
      availableTask = {
        id: `task-prog-${progToJoin.id}`,
        programId: progToJoin.id,
        programName: progToJoin.name,
        domain: resolveProgramDomainId(progToJoin),
        title: `المشاركة والتطوع في ${progToJoin.name}`,
        description: progToJoin.description,
        stage: progToJoin.stage,
        hours: progToJoin.hours && progToJoin.hours > 0 ? progToJoin.hours : 2,
        maxVolunteers: progToJoin.maxSeats && progToJoin.maxSeats > 0 ? progToJoin.maxSeats : 25,
        date: progToJoin.gregorianDate.replace(/\//g, '-'),
        time: '08:00 ص - 10:00 ص',
        location: 'مدرسة ابن الجوزي للموهوبين',
        supervisorName: 'رائد النشاط الطلابي',
        requiredSkills: ['المبادرة', 'التعاون', 'الالتزام'],
        status: 'open',
        checkInCode: `VOL-${Math.floor(100 + Math.random() * 900)}`,
      };
    }

    if (availableTask) {
      if (currentStudent) {
        onConfirmRegistration(currentStudent, availableTask.id);
      } else {
        setTaskForRegistration(availableTask);
      }
    }
  };

  return (
    <div className="space-y-3 sm:space-y-5">
      {/* If student is logged in: compact greeting banner */}
      {currentStudent && (
        <div className="bg-[#ffffff] rounded-2xl p-3 sm:p-4 border border-black/[0.04] shadow-[0_2px_8px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between sm:justify-start gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#f5f5f7] text-[#1d1d1f] font-semibold flex items-center justify-center text-xs sm:text-sm border border-black/[0.06] shrink-0">
                {currentStudent.name.charAt(0)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[13px] sm:text-[14px] font-semibold text-[#1d1d1f] truncate">
                    {currentStudent.name}
                  </span>
                  <span className="text-[10px] sm:text-[11px] text-[#86868b] bg-[#f5f5f7] px-2 py-0.5 rounded-full shrink-0">
                    {currentStudent.stage === 'primary' ? 'الابتدائية' : 'المتوسطة'}
                  </span>
                </div>
                <div className="text-[11px] sm:text-[12px] text-[#86868b] flex items-center gap-1.5 mt-0.5">
                  <span className="font-mono font-semibold text-[#0071e3] tabular-nums">
                    {currentStudent.totalHours} ساعات موثقة
                  </span>
                  <span>·</span>
                  <span>{currentStudent.badgeLevel}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {onOpenMyTasks && (
              <button
                onClick={onOpenMyTasks}
                className="px-3.5 py-1.5 text-[11.5px] sm:text-[12px] font-medium text-[#1d1d1f] bg-[#f5f5f7] hover:bg-[#e8e8ed] rounded-full transition-colors flex-1 sm:flex-none text-center cursor-pointer whitespace-nowrap"
              >
                سجل ساعاتي
              </button>
            )}
            {onOpenCertificate && (
              <button
                onClick={onOpenCertificate}
                className="px-3.5 py-1.5 text-[11.5px] sm:text-[12px] font-medium text-white bg-[#0071e3] hover:bg-[#0077ed] rounded-full transition-colors flex items-center justify-center gap-1.5 flex-1 sm:flex-none shadow-none cursor-pointer whitespace-nowrap"
              >
                <Award className="w-3.5 h-3.5" />
                <span>شهادة التطوع</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Content View */}
      {!selectedProgram ? (
        /* ================= FIRST PAGE: INITIATIVES WHEEL (MOBILE OPTIMIZED) ================= */
        <div className="space-y-3 sm:space-y-4">
          {/* Header Title & Subtitle + Supervisor Add Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 px-1">
            <div className="text-center sm:text-right">
              <h1 className="text-xl sm:text-2xl font-semibold text-[#1d1d1f] tracking-tight leading-snug">
                بادر بالتطوع واصنع الأثر
              </h1>
            </div>

            {isEffectiveSupervisor && (
              <div className="flex flex-wrap items-center gap-2 shrink-0 self-center sm:self-auto">
                <button
                  onClick={() => setIsImportExcelOpen(true)}
                  className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[12px] sm:text-[13px] font-medium rounded-full transition-colors flex items-center justify-center gap-1.5 border border-emerald-200/80 cursor-pointer shadow-2xs"
                  title="استيراد المبادرات من ملف إكسل"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  <span>استيراد من إكسل</span>
                </button>

                <button
                  onClick={() => setIsAddProgramOpen(true)}
                  className="px-4 sm:px-5 py-2 bg-[#0071e3] hover:bg-[#0077ed] text-white text-[12px] sm:text-[13px] font-medium rounded-full transition-colors flex items-center justify-center gap-1.5 shadow-none cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة مبادرة جديدة</span>
                </button>
              </div>
            )}
          </div>

          {/* Platform Strategic Indicators directly below the platform title */}
          <VolunteerIndicators
            programs={programs}
            students={students}
            tasks={tasks}
            registrations={registrations}
            compact
          />

          {/* Timeline & Status Filter Tabs - Single Row */}
          <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 pt-1 border-b border-black/[0.04] pb-3 overflow-x-auto">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-[12px] font-medium transition-all cursor-pointer flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 ${
                statusFilter === 'all'
                  ? 'bg-[#1d1d1f] text-white shadow-xs'
                  : 'bg-[#f5f5f7] text-[#1d1d1f] hover:bg-[#e8e8ed]'
              }`}
            >
              <span>جميع المبادرات</span>
              <span className={`text-[10px] sm:text-[11px] font-mono tabular-nums px-1.5 py-0.2 rounded-full ${
                statusFilter === 'all' ? 'bg-white/20 text-white' : 'bg-black/5 text-[#86868b]'
              }`}>
                {chronologicalPrograms.length}
              </span>
            </button>

            <button
              onClick={() => setStatusFilter('ongoing')}
              className={`px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-[12px] font-medium transition-all cursor-pointer flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 ${
                statusFilter === 'ongoing'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/60'
              }`}
            >
              <span>جاري تنفيذها</span>
              <span className={`text-[10px] sm:text-[11px] font-mono tabular-nums px-1.5 py-0.2 rounded-full ${
                statusFilter === 'ongoing' ? 'bg-white/25 text-white' : 'bg-emerald-200/60 text-emerald-900'
              }`}>
                {ongoingCount}
              </span>
            </button>

            <button
              onClick={() => setStatusFilter('upcoming')}
              className={`px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-[12px] font-medium transition-all cursor-pointer flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 ${
                statusFilter === 'upcoming'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200/60'
              }`}
            >
              <span>مبادرات قادمة</span>
              <span className={`text-[10px] sm:text-[11px] font-mono tabular-nums px-1.5 py-0.2 rounded-full ${
                statusFilter === 'upcoming' ? 'bg-white/25 text-white' : 'bg-amber-200/60 text-amber-900'
              }`}>
                {upcomingCount}
              </span>
            </button>

            <button
              onClick={() => setStatusFilter('completed')}
              className={`px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-[12px] font-medium transition-all cursor-pointer flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 ${
                statusFilter === 'completed'
                  ? 'bg-stone-700 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200 border border-stone-200/80'
              }`}
            >
              <span>مبادرات منتهية</span>
              <span className={`text-[10px] sm:text-[11px] font-mono tabular-nums px-1.5 py-0.2 rounded-full ${
                statusFilter === 'completed' ? 'bg-white/25 text-white' : 'bg-stone-200 text-stone-800'
              }`}>
                {completedCount}
              </span>
            </button>
          </div>

          {/* Vertical Initiatives Wheel (عجلة المبادرات: السحب للأعلى ← القادمة، السحب للأسفل ← القديمة، وفي المنتصف الحالية) */}
          {filteredPrograms.length > 0 ? (
            <div
              ref={wheelContainerRef}
              tabIndex={0}
              aria-label="عجلة المبادرات"
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  stepWheel(1);
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  stepWheel(-1);
                }
              }}
              onPointerDown={(e) => {
                if (e.pointerType !== 'mouse' || e.button !== 0) return;
                if ((e.target as HTMLElement).closest('button, a, input, select, textarea')) return;
                if (filteredPrograms.length <= 1) return;
                pointerDragRef.current = {
                  startY: e.clientY,
                  lastDy: 0,
                  moved: false,
                  pointerId: e.pointerId,
                };
              }}
              onPointerMove={(e) => {
                const drag = pointerDragRef.current;
                if (!drag || e.pointerId !== drag.pointerId) return;
                const dy = e.clientY - drag.startY;
                drag.lastDy = dy;
                if (!drag.moved && Math.abs(dy) >= 8) {
                  drag.moved = true;
                  setIsWheelDragging(true);
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore capture errors on synthetic events
                  }
                }
                if (drag.moved) {
                  setDragOffsetY(Math.max(-84, Math.min(84, dy * 0.6)));
                }
              }}
              onPointerUp={(e) => {
                const drag = pointerDragRef.current;
                if (!drag || e.pointerId !== drag.pointerId) return;
                pointerDragRef.current = null;
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // Ignore release errors
                }
                if (drag.moved) {
                  if (Math.abs(drag.lastDy) >= 32) {
                    suppressCardClickRef.current = true;
                    window.setTimeout(() => {
                      suppressCardClickRef.current = false;
                    }, 120);
                    stepWheel(drag.lastDy < 0 ? 1 : -1);
                  }
                }
                setDragOffsetY(0);
                setIsWheelDragging(false);
              }}
              onPointerCancel={() => {
                pointerDragRef.current = null;
                setDragOffsetY(0);
                setIsWheelDragging(false);
              }}
              className={`relative w-full overflow-hidden select-none outline-none touch-pan-y ${
                filteredPrograms.length === 1
                  ? 'h-[256px] sm:h-[280px]'
                  : 'h-[456px] sm:h-[516px]'
              } ${isWheelDragging ? 'cursor-grabbing' : filteredPrograms.length > 1 ? 'cursor-grab' : ''}`}
            >
              {/* Soft edge fade masks to blend wheel slots cleanly into #f5f5f7 */}
              {filteredPrograms.length > 1 && (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-8 sm:h-10 bg-gradient-to-b from-[#f5f5f7] via-[#f5f5f7]/65 to-transparent z-40"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-8 sm:h-10 bg-gradient-to-t from-[#f5f5f7] via-[#f5f5f7]/65 to-transparent z-40"
                  />
                </>
              )}

              {/* Subtle desktop/accessibility step arrows on left edge */}
              {filteredPrograms.length > 1 && (
                <div className="hidden sm:flex flex-col items-center gap-2 absolute left-3 top-1/2 -translate-y-1/2 z-40">
                  <button
                    type="button"
                    aria-label="المبادرة السابقة"
                    disabled={clampedWheelIndex === 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      stepWheel(-1);
                    }}
                    className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center border transition-all duration-150 ${
                      clampedWheelIndex === 0
                        ? 'bg-white/50 text-[#c7c7cc] border-black/[0.04] cursor-default opacity-45'
                        : 'bg-white/95 hover:bg-white text-[#1d1d1f] border-black/[0.08] shadow-sm cursor-pointer active:scale-95'
                    }`}
                  >
                    <ChevronUp className="w-5 h-5" />
                  </button>
                  <span className="text-[11px] font-mono tabular-nums text-[#86868b] bg-white/90 px-2 py-0.5 rounded-full border border-black/[0.05]">
                    {clampedWheelIndex + 1}/{filteredPrograms.length}
                  </span>
                  <button
                    type="button"
                    aria-label="المبادرة القادمة"
                    disabled={clampedWheelIndex >= filteredPrograms.length - 1}
                    onClick={(e) => {
                      e.stopPropagation();
                      stepWheel(1);
                    }}
                    className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center border transition-all duration-150 ${
                      clampedWheelIndex >= filteredPrograms.length - 1
                        ? 'bg-white/50 text-[#c7c7cc] border-black/[0.04] cursor-default opacity-45'
                        : 'bg-white/95 hover:bg-white text-[#1d1d1f] border-black/[0.08] shadow-sm cursor-pointer active:scale-95'
                    }`}
                  >
                    <ChevronDown className="w-5 h-5" />
                  </button>
                </div>
              )}

              <div className="relative w-full max-w-3xl mx-auto h-full px-1 sm:px-14">
                {filteredPrograms.map((prog, idx) => {
                  const offset = idx - clampedWheelIndex;
                  if (Math.abs(offset) > 2) return null;

                  const progTasks = tasks.filter((t) => t.programId === prog.id);
                  const hours =
                    progTasks.length > 0
                      ? Math.max(...progTasks.map((t) => t.hours))
                      : prog.hours && prog.hours > 0
                      ? prog.hours
                      : 2;
                  const progStatus = getProgramStatus(prog);
                  const isCompleted = progStatus === 'completed';
                  const isOngoing = progStatus === 'ongoing';
                  const isCenter = offset === 0;
                  const domainMeta = resolveActivityDomainMeta(prog.domain, prog.domainName);
                  const seatStats = getProgramSeatStats(prog, tasks, registrations);
                  const isLockedBySeats = seatStats.isFull;

                  // Current student's registration / acceptance state on this initiative
                  const studentProgReg = currentStudent
                    ? registrations.find(
                        (r) =>
                          r.studentId === currentStudent.id &&
                          (r.programId === prog.id || progTasks.some((t) => t.id === r.taskId))
                      )
                    : undefined;

                  const isRegAccepted = Boolean(
                    studentProgReg &&
                      (studentProgReg.attendanceStatus === 'completed' ||
                        studentProgReg.approvalStatus === 'approved' ||
                        studentProgReg.attendanceStatus === 'attended')
                  );
                  const isRegRejected = studentProgReg?.approvalStatus === 'rejected';
                  const isRegPending = Boolean(studentProgReg && !isRegAccepted && !isRegRejected);

                  let baseTranslateY = 0;
                  let scale = 1;
                  let opacity = 1;
                  let zIndex = 30;

                  if (offset === -2) {
                    baseTranslateY = -256;
                    scale = 0.84;
                    opacity = 0;
                    zIndex = 10;
                  } else if (offset === -1) {
                    baseTranslateY = -146;
                    scale = 0.91;
                    opacity = isCompleted ? 0.36 : 0.5;
                    zIndex = 20;
                  } else if (offset === 0) {
                    baseTranslateY = 0;
                    scale = 1;
                    opacity = 1;
                    zIndex = 30;
                  } else if (offset === 1) {
                    baseTranslateY = 168;
                    scale = 0.91;
                    opacity = isCompleted ? 0.36 : 0.5;
                    zIndex = 20;
                  } else if (offset === 2) {
                    baseTranslateY = 290;
                    scale = 0.84;
                    opacity = 0;
                    zIndex = 10;
                  }

                  const liveShift = Math.abs(offset) <= 1 ? dragOffsetY * (isCenter ? 0.85 : 0.45) : 0;

                  return (
                    <div
                      key={prog.id}
                      onClick={() => {
                        if (suppressCardClickRef.current) return;
                        if (isCenter) {
                          handleSelectProgram(prog.id);
                        } else {
                          hasUserSpunRef.current = true;
                          setActiveWheelIndex(idx);
                        }
                      }}
                      style={{
                        transform: `translate3d(0, calc(-50% + ${baseTranslateY + liveShift}px), 0) scale(${scale})`,
                        opacity,
                        zIndex,
                        isolation: 'isolate',
                        backfaceVisibility: 'hidden',
                        transition: isWheelDragging
                          ? 'none'
                          : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1), opacity 220ms cubic-bezier(0.16, 1, 0.3, 1)',
                        pointerEvents: Math.abs(offset) > 1 ? 'none' : 'auto',
                      }}
                      className={`absolute inset-x-1 sm:inset-x-14 top-1/2 h-[228px] sm:h-[252px] rounded-3xl p-4 sm:p-5 flex flex-col justify-between cursor-pointer group ${
                        isCenter
                          ? isOngoing && !isLockedBySeats
                            ? 'bg-[#ffffff] bg-gradient-to-br from-[#ffffff] via-[#f6fdf9] to-[#ecfdf5] border-2 border-emerald-400 shadow-[0_20px_48px_rgba(16,185,129,0.18)]'
                            : isCompleted || isLockedBySeats
                            ? 'bg-[#fafafa] border border-stone-300 shadow-[0_18px_40px_rgba(0,0,0,0.08)]'
                            : 'bg-[#ffffff] border border-black/[0.10] shadow-[0_20px_48px_rgba(0,0,0,0.10)]'
                          : isCompleted || isLockedBySeats
                          ? 'bg-[#f4f4f6] border border-stone-200 shadow-xs'
                          : isOngoing
                          ? 'bg-[#ffffff] border border-emerald-200 shadow-xs'
                          : 'bg-[#ffffff] border border-black/[0.06] shadow-xs'
                      }`}
                    >
                      <div className="space-y-1.5 sm:space-y-2 min-w-0">
                        {/* Metadata row */}
                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10.5px] sm:text-[12px]">
                          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full border shrink-0 ${domainMeta.bgColor} ${domainMeta.badgeColor}`}
                            >
                              <Tag className="w-3 h-3 shrink-0" />
                              <span>{domainMeta.name}</span>
                            </span>

                            <span className="text-[#0071e3] font-medium bg-[#f5f5f7] px-2 py-0.5 rounded-full shrink-0">
                              {prog.stageLabel}
                            </span>

                            <span className="text-[#86868b] font-mono tabular-nums shrink-0">
                              {hours} ساعات
                            </span>
                          </div>

                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1 text-[10.5px] sm:text-[11px] font-medium text-stone-600 bg-stone-100 px-2 py-0.5 rounded-full border border-stone-200 shrink-0">
                              <Lock className="w-3 h-3 text-stone-500" />
                              <span>منتهية</span>
                            </span>
                          ) : isLockedBySeats ? (
                            <span className="inline-flex items-center gap-1 text-[10.5px] sm:text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200 shrink-0">
                              <Lock className="w-3 h-3 text-rose-600" />
                              <span>اكتمل العدد</span>
                            </span>
                          ) : isOngoing ? (
                            <span className="inline-flex items-center gap-1 text-[10.5px] sm:text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 shrink-0">
                              جاري تنفيذها الآن
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10.5px] sm:text-[11px] font-medium text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/70 shrink-0">
                              قادمة
                            </span>
                          )}
                        </div>

                        {/* Title */}
                        <h3
                          className={`text-[15.5px] sm:text-[19px] font-bold tracking-tight leading-snug line-clamp-2 transition-colors ${
                            isOngoing
                              ? 'text-emerald-950 group-hover:text-emerald-700'
                              : isCompleted
                              ? 'text-stone-700'
                              : 'text-[#1d1d1f] group-hover:text-[#0071e3]'
                          }`}
                        >
                          {prog.name}
                        </h3>

                        {/* Brief Description */}
                        <p className="text-[12px] sm:text-[13px] text-[#6e6e73] leading-relaxed line-clamp-1">
                          {prog.description}
                        </p>

                        {/* Seat capacity summary: Live Available Seats (deducts immediately on registration) */}
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] sm:text-[12.5px] pt-0.5">
                          <span className="inline-flex items-center gap-1 text-[#6e6e73]">
                            <Users className="w-3.5 h-3.5 text-[#0071e3] shrink-0" />
                            <span>المقاعد المتاحة:</span>
                            {seatStats.maxSeats !== null ? (
                              <>
                                <strong
                                  className={`font-mono tabular-nums ${
                                    isLockedBySeats
                                      ? 'text-rose-600'
                                      : seatStats.remainingSeats !== null && seatStats.remainingSeats <= 3
                                      ? 'text-amber-700'
                                      : 'text-emerald-700'
                                  }`}
                                >
                                  {seatStats.remainingSeats}
                                </strong>
                                <span className="text-[#86868b] text-[11px] font-mono tabular-nums">
                                  من {seatStats.maxSeats}
                                </span>
                              </>
                            ) : (
                              <strong className="font-mono tabular-nums text-[#1d1d1f]">
                                مفتوح
                              </strong>
                            )}
                          </span>

                          <span aria-hidden="true" className="text-[#c7c7cc]">·</span>

                          <span className="inline-flex items-center gap-1 text-[#6e6e73]">
                            <span>المسجلون:</span>
                            <strong className="font-mono tabular-nums text-[#1d1d1f]">
                              {seatStats.occupiedSeats}
                            </strong>
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {/* Date & Organizer */}
                        <div className="flex items-center justify-between gap-2 text-[11px] sm:text-[12px] text-[#86868b]">
                          <div className="flex items-center gap-1.5 min-w-0 truncate">
                            <Calendar className="w-3.5 h-3.5 text-[#86868b] shrink-0" />
                            <span className="font-mono text-[#1d1d1f] tabular-nums shrink-0">
                              {prog.gregorianDate} ({prog.month})
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{prog.organizer}</span>
                          </div>

                          <button
                            type="button"
                            tabIndex={isCenter ? 0 : -1}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectProgram(prog.id);
                            }}
                            className="px-2.5 py-1 -ml-1 rounded-full text-[11.5px] sm:text-[12px] font-semibold text-[#0071e3] hover:bg-[#0071e3]/10 transition-colors flex items-center gap-0.5 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <span>التفاصيل</span>
                            <ChevronLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
                          </button>
                        </div>

                        {/* Actions row (اشتراك · تم قبول · واتس اب) */}
                        <div className="pt-2 border-t border-black/[0.05] flex items-center justify-between gap-1.5 sm:gap-2">
                          {/* Right side: اشتراك + حالة القبول (تم قبول / بانتظار القبول) + قفل عند اكتمال العدد */}
                          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                            {!isCompleted && !isLockedBySeats && !studentProgReg && (
                              <button
                                type="button"
                                tabIndex={isCenter ? 0 : -1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!isCenter) return;
                                  handleJoinInitiative(prog);
                                }}
                                className="px-3 sm:px-4 py-1.5 text-[11.5px] sm:text-[12px] font-semibold text-white bg-[#0071e3] hover:bg-[#0077ed] rounded-full transition-colors flex items-center gap-1 shadow-xs cursor-pointer whitespace-nowrap"
                              >
                                <UserPlus className="w-3.5 h-3.5 shrink-0" />
                                <span>اشتراك</span>
                              </button>
                            )}

                            {studentProgReg && (
                              <>
                                <span className="px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-[12px] font-medium text-[#1d1d1f] bg-[#f5f5f7] rounded-full border border-black/[0.06] inline-flex items-center gap-1 whitespace-nowrap">
                                  <Check className="w-3 h-3 text-[#0071e3] shrink-0" />
                                  <span>مشترك</span>
                                </span>

                                {isRegAccepted && (
                                  <span className="px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-[12px] font-semibold text-emerald-700 bg-emerald-50 rounded-full border border-emerald-200 inline-flex items-center gap-1 whitespace-nowrap">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    <span>تم قبول</span>
                                  </span>
                                )}

                                {isRegPending && (
                                  <span className="px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-[12px] font-medium text-amber-800 bg-amber-50 rounded-full border border-amber-200 inline-flex items-center gap-1 whitespace-nowrap">
                                    <Clock className="w-3 h-3 text-amber-600 shrink-0" />
                                    <span>بانتظار القبول</span>
                                  </span>
                                )}

                                {isRegRejected && (
                                  <span className="px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-[12px] font-medium text-rose-700 bg-rose-50 rounded-full border border-rose-200 inline-flex items-center gap-1 whitespace-nowrap">
                                    <span>معتذر</span>
                                  </span>
                                )}
                              </>
                            )}

                            {isLockedBySeats && !studentProgReg && !isCompleted && (
                              <span className="px-2.5 sm:px-3 py-1.5 text-[11px] font-semibold text-rose-700 bg-rose-50 rounded-full border border-rose-200 inline-flex items-center gap-1 whitespace-nowrap">
                                <Lock className="w-3 h-3 text-rose-600 shrink-0" />
                                <span>مقفلة · اكتمل العدد</span>
                              </span>
                            )}

                            {isCompleted && !studentProgReg && (
                              <span className="px-2.5 py-1.5 text-[11px] font-medium text-stone-500 bg-stone-100 rounded-full border border-stone-200 inline-flex items-center gap-1 whitespace-nowrap">
                                <Lock className="w-3 h-3 text-stone-400 shrink-0" />
                                <span>مقفلة</span>
                              </span>
                            )}
                          </div>

                          {/* Left side: Supervisor actions (if supervisor) + واتس اب */}
                          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                            {isEffectiveSupervisor && (
                              <>
                                <button
                                  type="button"
                                  tabIndex={isCenter ? 0 : -1}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (!isCenter) return;
                                    setProgramToEdit(prog);
                                  }}
                                  className="p-1.5 sm:p-2 text-[#86868b] hover:text-[#0071e3] bg-[#f5f5f7] hover:bg-[#e8e8ed] rounded-full transition-colors cursor-pointer border border-black/[0.04] shrink-0"
                                  title="تعديل بيانات وتصنيف المبادرة"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  tabIndex={isCenter ? 0 : -1}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (!isCenter) return;
                                    setProgramToDelete(prog);
                                  }}
                                  className="px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-[12px] font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-full transition-colors flex items-center gap-1 cursor-pointer border border-rose-200/80 shrink-0 whitespace-nowrap"
                                  title="حذف المبادرة"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                  <span>حذف</span>
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              tabIndex={isCenter ? 0 : -1}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!isCenter) return;
                                setProgramForWhatsApp(prog);
                              }}
                              className="px-3 sm:px-3.5 py-1.5 text-[11.5px] sm:text-[12px] font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-full transition-colors flex items-center gap-1.5 cursor-pointer border border-emerald-200/60 shrink-0 whitespace-nowrap"
                              title="إرسال المبادرة للطلاب عبر واتساب"
                            >
                              <Share2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>واتس اب</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : programs.length === 0 ? (
            <div className="text-center py-14 bg-[#ffffff] rounded-3xl border border-black/[0.04] p-8 space-y-3">
              <BookOpen className="w-10 h-10 text-[#86868b] mx-auto opacity-40" />
              <h3 className="text-base font-semibold text-[#1d1d1f]">لا توجد مبادرات حالياً</h3>
              {isEffectiveSupervisor && (
                <button
                  onClick={() => setIsAddProgramOpen(true)}
                  className="px-4 py-2 bg-[#0071e3] text-white text-[13px] rounded-full cursor-pointer"
                >
                  + إضافة مبادرة جديدة
                </button>
              )}
            </div>
          ) : (
            <div className="text-center py-12 bg-[#ffffff] rounded-3xl border border-black/[0.04] p-6">
              <BookOpen className="w-9 h-9 text-[#86868b] mx-auto mb-2 opacity-40" />
              <h3 className="text-[15px] font-semibold text-[#1d1d1f]">
                {statusFilter === 'ongoing' && 'لا توجد مبادرات جاري تنفيذها حالياً'}
                {statusFilter === 'upcoming' && 'لا توجد مبادرات قادمة حالياً'}
                {statusFilter === 'completed' && 'لا توجد مبادرات منتهية حالياً'}
              </h3>
            </div>
          )}
        </div>
      ) : (
        /* ================= SECOND VIEW: INITIATIVE TASKS & REGISTRATION ================= */
        <div className="space-y-5">
          {/* Back button */}
          <div>
            <button
              type="button"
              onClick={() => handleSelectProgram(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-black/[0.06] text-[13px] font-semibold text-[#1d1d1f] hover:bg-[#f5f5f7] transition-colors cursor-pointer"
            >
              <span>← العودة للمبادرات</span>
            </button>
          </div>

          {/* Clean, Concise Initiative Card (Single Lock Badge, Zero Redundancy) */}
          {(() => {
            const selectedProgStatus = getProgramStatus(selectedProgram);
            const isSelectedProgCompleted = selectedProgStatus === 'completed';
            const isSelectedProgOngoing = selectedProgStatus === 'ongoing';
            const isSelectedProgUpcoming = selectedProgStatus === 'upcoming';
            const selectedDomainMeta = resolveActivityDomainMeta(selectedProgram.domain, selectedProgram.domainName);
            const selectedSeatStats = getProgramSeatStats(selectedProgram, tasks, registrations);
            const isSelectedLockedBySeats = selectedSeatStats.isFull;
            const isLongDesc = (selectedProgram.description || '').trim().length > 135;
            const selectedHours =
              tasksForSelectedProgram.reduce((sum, t) => sum + (t.hours || 0), 0) ||
              (selectedProgram.hours && selectedProgram.hours > 0 ? selectedProgram.hours : 2);

            return (
              <div
                className={`rounded-3xl p-5 sm:p-7 border shadow-[0_2px_10px_rgba(0,0,0,0.02)] space-y-4 transition-all ${
                  isSelectedProgCompleted || isSelectedLockedBySeats
                    ? 'bg-[#ffffff] border-black/[0.07]'
                    : isSelectedProgOngoing
                    ? 'bg-[#ffffff] bg-gradient-to-br from-[#ffffff] via-[#f7fef9] to-[#ecfdf5] border-2 border-emerald-400 shadow-[0_8px_24px_rgba(16,185,129,0.08)]'
                    : 'bg-[#ffffff] border-black/[0.06]'
                }`}
              >
                {/* Top compact badges row */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-1 text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full border ${selectedDomainMeta.bgColor} ${selectedDomainMeta.badgeColor}`}>
                    <Tag className="w-3 h-3 shrink-0" />
                    <span>{selectedDomainMeta.name}</span>
                  </span>
                  <span className="text-[11.5px] font-medium text-[#0071e3] bg-[#f5f5f7] px-2.5 py-0.5 rounded-full">
                    {selectedProgram.stageLabel}
                  </span>
                  <span className="text-[11.5px] font-semibold text-[#6e6e73] bg-[#f5f5f7] px-2.5 py-0.5 rounded-full font-mono tabular-nums">
                    {selectedHours} ساعات
                  </span>
                  {isSelectedProgOngoing && !isSelectedLockedBySeats && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                      جاري تنفيذها
                    </span>
                  )}
                  {isSelectedProgUpcoming && !isSelectedLockedBySeats && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                      قادمة
                    </span>
                  )}
                </div>

                {/* Title & concise expandable description */}
                <div className="space-y-2">
                  <h1 className="text-xl sm:text-2xl font-bold text-[#1d1d1f] leading-snug">
                    {selectedProgram.name}
                  </h1>

                  {selectedProgram.description && (
                    <div className="space-y-1 max-w-3xl">
                      <p
                        className={`text-[13.5px] text-[#52525b] leading-relaxed ${
                          !isDescExpanded && isLongDesc ? 'line-clamp-2' : ''
                        }`}
                      >
                        {selectedProgram.description}
                      </p>
                      {isLongDesc && (
                        <button
                          type="button"
                          onClick={() => setIsDescExpanded((prev) => !prev)}
                          className="text-[12px] font-semibold text-[#0071e3] hover:underline cursor-pointer"
                        >
                          {isDescExpanded ? 'عرض أقل' : 'قراءة المزيد'}
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#86868b] pt-0.5">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-mono text-[#1d1d1f]">{selectedProgram.gregorianDate}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedProgram.organizer}</span>
                  </div>
                </div>

                {/* Unified Bottom Bar: Seats on Right + Concise Actions & Single Lock Badge on Left */}
                <div className="pt-3.5 border-t border-black/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[12.5px] sm:text-[13px]">
                    <span className="inline-flex items-center gap-1.5 text-[#6e6e73]">
                      <Users className="w-4 h-4 text-[#0071e3] shrink-0" />
                      <span>المقاعد المتاحة:</span>
                      {selectedSeatStats.maxSeats !== null ? (
                        <>
                          <strong
                            className={`font-mono tabular-nums ${
                              isSelectedLockedBySeats
                                ? 'text-rose-600'
                                : selectedSeatStats.remainingSeats !== null && selectedSeatStats.remainingSeats <= 3
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {selectedSeatStats.remainingSeats}
                          </strong>
                          <span className="text-[#86868b] text-[12px] font-mono tabular-nums">
                            من {selectedSeatStats.maxSeats}
                          </span>
                        </>
                      ) : (
                        <strong className="font-mono tabular-nums text-[#1d1d1f]">مفتوح</strong>
                      )}
                    </span>
                    <span aria-hidden="true" className="text-[#c7c7cc]">·</span>
                    <span className="inline-flex items-center gap-1.5 text-[#6e6e73]">
                      <span>المسجلون:</span>
                      <strong className="font-mono tabular-nums text-[#1d1d1f]">
                        {selectedSeatStats.occupiedSeats}
                      </strong>
                    </span>
                  </div>

                  <div className="shrink-0 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setProgramForWhatsApp(selectedProgram)}
                      className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[12px] font-semibold rounded-full transition-colors flex items-center justify-center gap-1.5 border border-emerald-200/80 cursor-pointer"
                      title="إرسال المبادرة عبر واتساب"
                    >
                      <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>واتساب</span>
                    </button>

                    {isEffectiveSupervisor ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setProgramToEdit(selectedProgram)}
                          className="px-3.5 py-2 bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] text-[12px] font-semibold rounded-full transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#0071e3]" />
                          <span>تعديل</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setProgramToDelete(selectedProgram)}
                          className="px-3.5 py-2 text-rose-700 bg-rose-50 hover:bg-rose-100 text-[12px] font-semibold rounded-full transition-colors flex items-center gap-1.5 border border-rose-200/80 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                          <span>حذف</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setIsAddTaskOpen(true)}
                          className="px-3.5 py-2 bg-[#0071e3] hover:bg-[#0077ed] text-white text-[12px] font-semibold rounded-full transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة مهمة</span>
                        </button>
                      </>
                    ) : isSelectedProgCompleted || (isSelectedLockedBySeats && !currentStudentProgramReg) ? (
                      <span className="px-4 py-2 bg-rose-50 text-rose-700 text-[12.5px] font-semibold rounded-full inline-flex items-center gap-1.5 border border-rose-200">
                        <Lock className="w-3.5 h-3.5 text-rose-600" />
                        <span>مقفلة</span>
                      </span>
                    ) : currentStudentProgramReg ? (
                      <span className="px-4 py-2 bg-[#f5f5f7] text-[#1d1d1f] text-[12.5px] font-semibold rounded-full inline-flex items-center gap-1.5 border border-black/[0.06]">
                        <Check className="w-4 h-4 text-[#0071e3]" />
                        <span>مشترك</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleJoinInitiative(selectedProgram)}
                        className={`px-4 py-2 text-white text-[12.5px] font-semibold rounded-full transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                          isSelectedProgOngoing
                            ? 'bg-emerald-600 hover:bg-emerald-700'
                            : 'bg-[#0071e3] hover:bg-[#0077ed]'
                        }`}
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>اشتراك</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* If Logged-in Student has joined: show their status banner + direct report/photo action */}
          {currentStudentProgramReg && (() => {
            const isApprovedOrCompleted =
              currentStudentProgramReg.attendanceStatus === 'completed' ||
              currentStudentProgramReg.approvalStatus === 'approved' ||
              currentStudentProgramReg.attendanceStatus === 'attended';
            const myReport = reports.find(
              (rep) =>
                rep.registrationId === currentStudentProgramReg.id ||
                rep.id === currentStudentProgramReg.id ||
                (rep.studentId === currentStudent?.id && rep.programId === selectedProgram.id)
            );

            return (
              <div className="animate-in fade-in duration-200">
                {currentStudentProgramReg.attendanceStatus === 'completed' ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Award className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="font-semibold text-[13px]">
                        تم اعتماد ساعاتك ({currentStudentProgramReg.hoursAwarded} ساعات)
                      </span>
                    </div>
                    {onSaveReport && currentStudent && (
                      <button
                        type="button"
                        onClick={() =>
                          setStudentReportModalTarget({
                            registrationId: currentStudentProgramReg.id,
                            programId: selectedProgram.id,
                            programName: selectedProgram.name,
                            taskId: currentStudentProgramReg.taskId,
                            existingReport: myReport,
                          })
                        }
                        className="px-3.5 py-1.5 bg-white hover:bg-emerald-100/70 text-emerald-800 border border-emerald-300/80 text-[12px] font-semibold rounded-full transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Camera className="w-3.5 h-3.5 text-emerald-700" />
                        <span>{myReport ? 'تعديل تقريري وصورتي' : 'رفع تقرير مختصر وصورة'}</span>
                      </button>
                    )}
                  </div>
                ) : isApprovedOrCompleted ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-sky-50 border border-sky-200 text-sky-900 rounded-2xl px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-sky-600 shrink-0" />
                      <span className="font-semibold text-[13px]">
                        تمت موافقة المشرف على انضمامك
                      </span>
                    </div>
                    {onSaveReport && currentStudent && (
                      <button
                        type="button"
                        onClick={() =>
                          setStudentReportModalTarget({
                            registrationId: currentStudentProgramReg.id,
                            programId: selectedProgram.id,
                            programName: selectedProgram.name,
                            taskId: currentStudentProgramReg.taskId,
                            existingReport: myReport,
                          })
                        }
                        className="px-3.5 py-1.5 bg-white hover:bg-sky-100/70 text-sky-800 border border-sky-300/80 text-[12px] font-semibold rounded-full transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Camera className="w-3.5 h-3.5 text-sky-700" />
                        <span>{myReport ? 'تعديل تقريري وصورتي' : 'رفع تقرير مختصر وصورة'}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                      <span className="font-semibold text-[13px]">
                        طلب انضمامك بانتظار موافقة المشرف
                      </span>
                    </div>
                    <span className="text-[11.5px] text-amber-800/80">
                      يتاح رفع التقرير والصورة فور الموافقة
                    </span>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Participants & Reports Section (Horizontal Layout: Large Name + Phrase + Initiative Name beside Photo) */}
          {(() => {
            const programReports = reports.filter(
              (rep) =>
                rep.programId === selectedProgram.id ||
                selectedProgramRegs.some((r) => r.id === rep.registrationId) ||
                (rep.programName && rep.programName.trim() === selectedProgram.name.trim())
            );

            const acceptedRegs = selectedProgramRegs.filter(
              (r) =>
                r.approvalStatus !== 'rejected' &&
                r.attendanceStatus !== 'absent' &&
                (r.approvalStatus === 'approved' ||
                  r.attendanceStatus === 'attended' ||
                  r.attendanceStatus === 'completed')
            );

            type ParticipantEntry = {
              key: string;
              studentName: string;
              gradeLabel: string;
              isCompleted: boolean;
              hoursAwarded: number;
              report?: StudentReport;
              isOwner: boolean;
              canViewPhoto: boolean;
            };

            const participantMap = new Map<string, ParticipantEntry>();

            acceptedRegs.forEach((reg) => {
              const stu = students.find(
                (s) =>
                  s.id === reg.studentId ||
                  (reg.studentMobile && s.mobile === reg.studentMobile)
              );
              const matchedReport =
                programReports.find((rep) => rep.registrationId === reg.id) ||
                programReports.find((rep) => rep.studentId === reg.studentId);

              const gradeLabel =
                [stu?.grade, stu?.classroom]
                  .filter((v) => v && v.trim() !== '')
                  .join(' · ') ||
                ((stu?.stage || reg.studentStage) === 'primary'
                  ? 'الابتدائية'
                  : (stu?.stage || reg.studentStage) === 'intermediate'
                  ? 'المتوسطة'
                  : '');

              const existing = participantMap.get(reg.studentId);
              const isCompleted = reg.attendanceStatus === 'completed';
              const hoursAwarded = isCompleted ? reg.hoursAwarded || 0 : 0;
              const isOwner = Boolean(
                currentStudent &&
                  (currentStudent.id === reg.studentId ||
                    (currentStudent.mobile &&
                      (reg.studentMobile === currentStudent.mobile || stu?.mobile === currentStudent.mobile)))
              );

              if (!existing) {
                participantMap.set(reg.studentId, {
                  key: reg.studentId || reg.id,
                  studentName: stu?.name || reg.studentName || 'طالب مشارك',
                  gradeLabel,
                  isCompleted,
                  hoursAwarded,
                  report: matchedReport,
                  isOwner,
                  canViewPhoto: Boolean(
                    matchedReport &&
                      matchedReport.photoDataUrl &&
                      (isEffectiveSupervisor || isOwner || matchedReport.showPhotoToVisitors)
                  ),
                });
              } else {
                const mergedReport = existing.report || matchedReport;
                const mergedOwner = existing.isOwner || isOwner;
                participantMap.set(reg.studentId, {
                  ...existing,
                  isCompleted: existing.isCompleted || isCompleted,
                  hoursAwarded: existing.hoursAwarded + hoursAwarded,
                  report: mergedReport,
                  isOwner: mergedOwner,
                  canViewPhoto: Boolean(
                    mergedReport &&
                      mergedReport.photoDataUrl &&
                      (isEffectiveSupervisor || mergedOwner || mergedReport.showPhotoToVisitors)
                  ),
                });
              }
            });

            programReports.forEach((rep) => {
              if (!participantMap.has(rep.studentId)) {
                const stu = students.find((s) => s.id === rep.studentId);
                const gradeLabel =
                  [stu?.grade, stu?.classroom]
                    .filter((v) => v && v.trim() !== '')
                    .join(' · ') ||
                  (stu?.stage === 'primary'
                    ? 'الابتدائية'
                    : stu?.stage === 'intermediate'
                    ? 'المتوسطة'
                    : '');
                const isOwner = Boolean(
                  currentStudent &&
                    (currentStudent.id === rep.studentId ||
                      (stu?.mobile && currentStudent.mobile === stu.mobile))
                );
                participantMap.set(rep.studentId, {
                  key: rep.studentId || rep.id,
                  studentName: stu?.name || rep.studentName || 'طالب مشارك',
                  gradeLabel,
                  isCompleted: true,
                  hoursAwarded: 0,
                  report: rep,
                  isOwner,
                  canViewPhoto: Boolean(
                    rep.photoDataUrl && (isEffectiveSupervisor || isOwner || rep.showPhotoToVisitors)
                  ),
                });
              }
            });

            const participants = Array.from(participantMap.values()).sort((a, b) => {
              const rankA = a.canViewPhoto ? 0 : a.report ? 1 : 2;
              const rankB = b.canViewPhoto ? 0 : b.report ? 1 : 2;
              if (rankA !== rankB) return rankA - rankB;
              return a.studentName.localeCompare(b.studentName, 'ar');
            });

            return (
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-base sm:text-lg font-bold text-[#1d1d1f] flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#0071e3] shrink-0" />
                    <span>المشاركون ({participants.length})</span>
                  </h2>
                </div>

                {participants.length === 0 ? (
                  <div className="bg-[#ffffff] rounded-3xl p-8 text-center border border-black/[0.05] text-[13px] text-[#86868b]">
                    لا يوجد مشاركون معتمدون حتى الآن.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                    {participants.map((item) => (
                      <div
                        key={item.key}
                        className="bg-[#ffffff] rounded-3xl p-4 sm:p-5 border border-black/[0.06] shadow-[0_2px_10px_rgba(0,0,0,0.025)] hover:shadow-[0_6px_18px_rgba(0,0,0,0.05)] transition-shadow flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4"
                      >
                        {/* Right side (RTL): Large Student Name -> Report Phrase -> Initiative Name */}
                        <div className="flex-1 min-w-0 flex flex-col justify-center space-y-2">
                          {/* 1. Large Student Name */}
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-[17px] sm:text-[19px] font-bold text-[#1d1d1f] leading-snug">
                              {item.studentName}
                            </h4>
                            {item.isCompleted && item.hoursAwarded > 0 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 font-mono tabular-nums shrink-0">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>{item.hoursAwarded}س</span>
                              </span>
                            )}
                          </div>

                          {/* 2. Concise Report Phrase directly beneath Name */}
                          {item.report ? (
                            <p className="text-[14.5px] sm:text-[15.5px] font-semibold text-[#0071e3] leading-snug">
                              «{item.report.reportText}»
                            </p>
                          ) : (
                            <p className="text-[13px] text-[#86868b]">
                              {item.gradeLabel || 'مشارك في المبادرة'}
                            </p>
                          )}

                          {/* 3. Initiative Name cleanly styled beneath the phrase */}
                          <div className="pt-0.5 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#52525b] bg-[#f5f5f7] border border-black/[0.05] px-2.5 py-1 rounded-xl max-w-full">
                              <Award className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span className="truncate">
                                {item.report?.programName || selectedProgram.name}
                              </span>
                            </span>
                            {item.report && item.gradeLabel && (
                              <span className="text-[11px] text-[#86868b]">
                                {item.gradeLabel}
                              </span>
                            )}
                          </div>

                          {/* Administration controls: Edit / Delete Photo */}
                          {isEffectiveSupervisor && item.report && (
                            <div className="pt-1.5 flex flex-wrap items-center gap-1.5">
                              {onSaveReport && (
                                <button
                                  type="button"
                                  onClick={() => setEditingReport(item.report!)}
                                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border border-black/[0.06] transition-colors inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3 text-[#0071e3]" />
                                  <span>{item.report.photoDataUrl ? 'تعديل الصورة' : 'إضافة صورة'}</span>
                                </button>
                              )}
                              {item.report.photoDataUrl && onDeleteReportPhoto && (
                                <button
                                  type="button"
                                  onClick={() => setDeletingPhotoReport(item.report!)}
                                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80 transition-colors inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3 text-rose-600" />
                                  <span>حذف الصورة</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Left side (RTL): Landscape Photo beside Name (ONLY for Admin, Student Owner, or Visitors when explicitly allowed) */}
                        {item.report && item.report.photoDataUrl && item.canViewPhoto && (
                          <button
                            type="button"
                            onClick={() => setPreviewReport(item.report!)}
                            className="relative w-full sm:w-44 md:w-48 aspect-video rounded-2xl bg-[#f5f5f7] overflow-hidden shrink-0 border border-black/[0.07] group cursor-pointer block"
                          >
                            <img
                              src={item.report.photoDataUrl}
                              alt={`توثيق ${item.studentName}`}
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                            />
                            {(isEffectiveSupervisor || item.isOwner) && !item.report.showPhotoToVisitors && (
                              <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/75 text-white">
                                <EyeOff className="w-2.5 h-2.5" />
                                <span>{isEffectiveSupervisor ? 'مخفية عن الزائرين' : 'مخفية (ظاهرة لك وللإدارة)'}</span>
                              </span>
                            )}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Tasks List (concise, shown when tasks exist or for supervisor) */}
          {(tasksForSelectedProgram.length > 0 || isEffectiveSupervisor) && (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-base sm:text-lg font-bold text-[#1d1d1f]">
                  المهام ({tasksForSelectedProgram.length})
                </h2>
              </div>

              {tasksForSelectedProgram.length === 0 ? (
                <div className="text-center py-8 bg-[#ffffff] rounded-3xl border border-black/[0.05] p-6 space-y-3">
                  <HeartHandshake className="w-7 h-7 text-[#86868b] mx-auto opacity-40" />
                  <h3 className="text-sm font-semibold text-[#1d1d1f]">لا توجد مهام فرعية</h3>
                  {isEffectiveSupervisor && (
                    <button
                      type="button"
                      onClick={() => setIsAddTaskOpen(true)}
                      className="px-4 py-2 bg-[#0071e3] text-white text-[12.5px] font-semibold rounded-full cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة مهمة</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {tasksForSelectedProgram.map((task) => {
                    const taskRegs = registrations.filter(
                      (r) => r.taskId === task.id && r.approvalStatus !== 'rejected' && r.attendanceStatus !== 'absent'
                    );
                    const programSeatStats = getProgramSeatStats(selectedProgram, tasks, registrations);
                    const isFull = taskRegs.length >= task.maxVolunteers || programSeatStats.isFull;
                    const alreadyRegistered = isStudentRegistered(task.id);

                    return (
                      <div
                        key={task.id}
                        className="bg-[#ffffff] rounded-3xl p-5 border border-black/[0.05] shadow-[0_2px_8px_rgba(0,0,0,0.02)] flex flex-col justify-between space-y-3.5"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between text-[11px] text-[#86868b]">
                            <span>
                              {task.stage === 'all'
                                ? 'جميع المراحل'
                                : task.stage === 'primary'
                                ? 'الابتدائية'
                                : 'المتوسطة'}
                            </span>

                            <div className="flex items-center gap-1.5">
                              {isEffectiveSupervisor && (
                                <div className="flex items-center gap-0.5">
                                  <button
                                    type="button"
                                    onClick={() => setTaskToEdit(task)}
                                    className="p-1 text-[#86868b] hover:text-[#0071e3] hover:bg-[#f5f5f7] rounded-full transition-colors cursor-pointer"
                                    title="تعديل المهمة"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setTaskToDelete(task)}
                                    className="p-1 text-[#86868b] hover:text-red-600 hover:bg-red-50 rounded-full transition-colors cursor-pointer"
                                    title="حذف المهمة"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}

                              <span className="font-mono text-[#0071e3] font-semibold bg-[#f5f5f7] px-2.5 py-0.5 rounded-full">
                                {task.hours} ساعات
                              </span>
                            </div>
                          </div>

                          <h3 className="text-[15px] font-bold text-[#1d1d1f] leading-snug">
                            {task.title}
                          </h3>

                          {task.description && (
                            <p className="text-[12.5px] text-[#6e6e73] leading-relaxed line-clamp-2">
                              {task.description}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#86868b] pt-1">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 shrink-0" />
                              <span>{task.date}</span>
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>{task.time}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{task.location}</span>
                            </span>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-black/[0.05] flex items-center justify-between gap-2">
                          {(() => {
                            const taskRemaining = Math.max(0, task.maxVolunteers - taskRegs.length);
                            const effectiveRemaining =
                              programSeatStats.remainingSeats !== null
                                ? Math.min(taskRemaining, programSeatStats.remainingSeats)
                                : taskRemaining;
                            return (
                              <div className="text-[12px] text-[#6e6e73] flex flex-wrap items-center gap-x-2">
                                <span>
                                  المقاعد المتاحة:{' '}
                                  <strong
                                    className={`font-mono tabular-nums ${
                                      isFull || effectiveRemaining === 0
                                        ? 'text-rose-600'
                                        : effectiveRemaining <= 3
                                        ? 'text-amber-700'
                                        : 'text-emerald-700'
                                    }`}
                                  >
                                    {effectiveRemaining}
                                  </strong>{' '}
                                  <span className="text-[#86868b] text-[11px] font-mono tabular-nums">
                                    من {task.maxVolunteers}
                                  </span>
                                </span>
                                <span aria-hidden="true" className="text-[#c7c7cc]">·</span>
                                <span>
                                  المسجلون:{' '}
                                  <strong className="font-mono tabular-nums text-[#1d1d1f]">
                                    {taskRegs.length}
                                  </strong>
                                </span>
                              </div>
                            );
                          })()}

                          {alreadyRegistered ? (
                            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full">
                              <Check className="w-3.5 h-3.5" />
                              <span>مسجل</span>
                            </span>
                          ) : getProgramStatus(selectedProgram) === 'completed' || isFull ? (
                            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-full">
                              <Lock className="w-3.5 h-3.5 text-rose-600" />
                              <span>مقفلة</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                currentStudent
                                  ? onConfirmRegistration(currentStudent, task.id)
                                  : setTaskForRegistration(task)
                              }
                              className="px-3.5 py-1.5 bg-[#0071e3] hover:bg-[#0077ed] text-white text-[12px] font-semibold rounded-full transition-all flex items-center gap-1 cursor-pointer"
                            >
                              <span>اشتراك</span>
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Supervisor View: Students who Requested to Join this Initiative */}
          {isEffectiveSupervisor && (
            <div className="bg-[#ffffff] rounded-3xl p-6 sm:p-7 border border-black/[0.04] shadow-[0_2px_8px_rgba(0,0,0,0.02)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-black/[0.04] pb-4">
                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-[#1d1d1f]">
                    طلبات الانضمام ({selectedProgramRegs.length})
                  </h3>
                  {(() => {
                    const supervisorSeats = getProgramSeatStats(selectedProgram, tasks, registrations);
                    return (
                      <p className="text-[12px] text-[#6e6e73] mt-1 flex flex-wrap items-center gap-x-2.5">
                        <span>
                          المقاعد المتاحة:{' '}
                          {supervisorSeats.maxSeats !== null ? (
                            <>
                              <strong className={`font-mono tabular-nums ${supervisorSeats.isFull ? 'text-rose-600' : 'text-emerald-700'}`}>
                                {supervisorSeats.remainingSeats}
                              </strong>{' '}
                              <span className="text-[#86868b] font-mono tabular-nums">
                                من {supervisorSeats.maxSeats}
                              </span>
                            </>
                          ) : (
                            <strong className="font-mono tabular-nums text-[#1d1d1f]">مفتوح</strong>
                          )}
                        </span>
                        <span aria-hidden="true" className="text-[#c7c7cc]">·</span>
                        <span>
                          المسجلون:{' '}
                          <strong className="font-mono tabular-nums text-[#1d1d1f]">
                            {supervisorSeats.occupiedSeats}
                          </strong>
                        </span>
                      </p>
                    );
                  })()}
                </div>

                {selectedProgramRegs.filter((r) => r.approvalStatus === 'pending' || (r.attendanceStatus === 'registered' && !r.approvalStatus)).length > 0 && onApproveRegistration && (
                  <button
                    onClick={() => {
                      selectedProgramRegs
                        .filter((r) => r.approvalStatus === 'pending' || (r.attendanceStatus === 'registered' && !r.approvalStatus))
                        .forEach((r) => onApproveRegistration(r.id));
                    }}
                    className="px-4 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[12px] font-medium rounded-full border border-emerald-200 transition-colors flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>موافقة على جميع الطلبات</span>
                  </button>
                )}
              </div>

              {selectedProgramRegs.length === 0 ? (
                <div className="text-center py-10 text-[13px] text-[#86868b]">
                  لم يتقدم أي طالب بطلب انضمام لهذه المبادرة حتى الآن.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-[12px]">
                    <thead className="bg-[#f5f5f7] text-[#86868b] font-medium border-b border-black/[0.04]">
                      <tr>
                        <th className="p-3 w-10 text-center">م</th>
                        <th className="p-3">اسم الطالب</th>
                        <th className="p-3">رقم الجوال</th>
                        <th className="p-3">الصف</th>
                        <th className="p-3">حالة الطلب</th>
                        <th className="p-3 text-center">الإجراءات والاعتماد</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.04]">
                      {selectedProgramRegs.map((reg, idx) => {
                        const isRejected = reg.approvalStatus === 'rejected';
                        const isCompleted = !isRejected && reg.attendanceStatus === 'completed';
                        const isPending =
                          !isRejected &&
                          !isCompleted &&
                          (reg.approvalStatus === 'pending' ||
                            (reg.attendanceStatus === 'registered' && !reg.approvalStatus));
                        const student = students.find((s) => s.id === reg.studentId);
                        const mobile = reg.studentMobile || student?.mobile || '-';
                        const targetTask = tasks.find((t) => t.id === reg.taskId);
                        const taskHours =
                          targetTask?.hours ||
                          (selectedProgram.hours && selectedProgram.hours > 0
                            ? selectedProgram.hours
                            : 2);

                        return (
                          <tr
                            key={reg.id}
                            className={`transition-colors ${
                              isPending
                                ? 'bg-amber-50/25 hover:bg-amber-50/40'
                                : isRejected
                                ? 'bg-rose-50/20 hover:bg-rose-50/35'
                                : isCompleted
                                ? 'bg-emerald-50/15 hover:bg-emerald-50/30'
                                : 'hover:bg-[#f5f5f7]/50'
                            }`}
                          >
                            <td className="p-3 text-center font-mono text-[#86868b]">{idx + 1}</td>
                            <td className="p-3 font-semibold text-[#1d1d1f]">
                              {reg.studentName}
                            </td>
                            <td className="p-3 font-mono tabular-nums text-[#1d1d1f]">{mobile}</td>
                            <td className="p-3 text-[#86868b]">
                              {student?.grade || (reg.studentStage === 'primary' ? 'ابتدائي' : 'متوسط')}
                            </td>
                            <td className="p-3">
                              {isPending ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-800 border border-amber-200">
                                  <Clock className="w-3 h-3" />
                                  <span>بانتظار الموافقة</span>
                                </span>
                              ) : isRejected ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                                  <X className="w-3 h-3" />
                                  <span>مرفوض / معتذر</span>
                                </span>
                              ) : isCompleted ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>تم اعتماد الساعات ({reg.hoursAwarded}س)</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-sky-100 text-sky-800 border border-sky-200">
                                  <Check className="w-3 h-3" />
                                  <span>تم قبول الانضمام</span>
                                </span>
                              )}
                            </td>
                            <td className="p-3 text-center">
                              <div className="flex items-center justify-center gap-2 flex-wrap">
                                {/* زر موافق */}
                                {(isPending || isRejected) && onApproveRegistration && (
                                  <button
                                    type="button"
                                    onClick={() => onApproveRegistration(reg.id)}
                                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-medium rounded-full transition-colors flex items-center gap-1 cursor-pointer"
                                    title="الموافقة على انضمام الطالب في المبادرة"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>موافق</span>
                                  </button>
                                )}

                                {/* زر رفض */}
                                {isPending && onRejectRegistration && (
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

                                {/* زر اعتماد الساعات */}
                                {isCompleted ? (
                                  <span className="text-emerald-700 text-[11px] font-medium flex items-center gap-1 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
                                    <Award className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>معتمد وموثق</span>
                                  </span>
                                ) : !isRejected && onCertifyHours ? (
                                  <button
                                    type="button"
                                    onClick={() => onCertifyHours(reg.id, taskHours)}
                                    className="px-3.5 py-1.5 bg-[#0071e3] hover:bg-[#0077ed] text-white text-[11px] font-medium rounded-full transition-colors flex items-center gap-1 cursor-pointer"
                                    title="اعتماد الساعات بعد انتهاء المبادرة والتأكد من مشاركة الطالب"
                                  >
                                    <Award className="w-3.5 h-3.5" />
                                    <span>اعتماد الساعات ({taskHours}س)</span>
                                  </button>
                                ) : null}
                              </div>
                              <span className="block text-[10px] text-[#86868b] mt-0.5">
                                {isCompleted
                                  ? 'تم توثيق الساعات'
                                  : isRejected
                                  ? 'تم رفض الطلب · يمكنك إعادة القبول'
                                  : 'بعد انتهاء المبادرة والتأكد من مشاركته'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Landscape Photo Lightbox */}
      {previewReport && (
        <div
          onClick={() => setPreviewReport(null)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#ffffff] rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl space-y-3 relative"
          >
            <button
              type="button"
              onClick={() => setPreviewReport(null)}
              className="absolute top-4 left-4 p-1.5 text-[#86868b] hover:text-[#1d1d1f] hover:bg-black/[0.05] rounded-full transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="pl-8">
              <h4 className="text-base font-bold text-[#1d1d1f]">
                {previewReport.studentName}
              </h4>
              <p className="text-[12px] text-[#86868b]">{previewReport.programName}</p>
            </div>

            <div className="aspect-video w-full rounded-2xl overflow-hidden border border-black/[0.08] bg-[#f5f5f7]">
              <img
                src={previewReport.photoDataUrl}
                alt={`توثيق ${previewReport.studentName}`}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13.5px] font-bold text-[#1d1d1f] bg-[#f5f5f7] px-3.5 py-1.5 rounded-full">
                  «{previewReport.reportText}»
                </span>
                {previewReport.updatedAt && (
                  <span className="text-[11px] text-[#86868b] font-mono tabular-nums">
                    {previewReport.updatedAt}
                  </span>
                )}
              </div>
              {(isEffectiveSupervisor ||
                (currentStudent && currentStudent.id === previewReport.studentId)) && (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                    previewReport.showPhotoToVisitors
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {previewReport.showPhotoToVisitors ? (
                    <>
                      <Eye className="w-3 h-3" />
                      <span>ظاهرة للزائرين</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3 h-3" />
                      <span>
                        {isEffectiveSupervisor
                          ? 'مخفية عن الزائرين · ظاهرة للإدارة'
                          : 'مخفية عن الزائرين · ظاهرة لك وللإدارة'}
                      </span>
                    </>
                  )}
                </span>
              )}
            </div>

            {/* Administration Photo Actions inside Lightbox */}
            {isEffectiveSupervisor && (onSaveReport || onDeleteReportPhoto) && (
              <div className="pt-3 border-t border-black/[0.06] flex flex-wrap items-center justify-end gap-2">
                {onSaveReport && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewReport;
                      setPreviewReport(null);
                      setEditingReport(target);
                    }}
                    className="px-4 py-2 bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] text-[12px] font-semibold rounded-full transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#0071e3]" />
                    <span>تعديل الصورة والتقرير</span>
                  </button>
                )}
                {previewReport.photoDataUrl && onDeleteReportPhoto && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewReport;
                      setPreviewReport(null);
                      setDeletingPhotoReport(target);
                    }}
                    className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[12px] font-semibold rounded-full transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    <span>حذف الصورة</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Administration Edit Student Photo & Report Modal */}
      {isEffectiveSupervisor && editingReport && onSaveReport && (
        <StudentReportModal
          isOpen={!!editingReport}
          onClose={() => setEditingReport(null)}
          registrationId={editingReport.registrationId}
          programId={editingReport.programId}
          programName={editingReport.programName || selectedProgram?.name || 'مبادرة تطوعية'}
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

      {/* Logged-in Student Direct Report & Photo Upload Modal inside Initiative Details */}
      {!isEffectiveSupervisor && currentStudent && studentReportModalTarget && onSaveReport && (
        <StudentReportModal
          isOpen={!!studentReportModalTarget}
          onClose={() => setStudentReportModalTarget(null)}
          registrationId={studentReportModalTarget.registrationId}
          programId={studentReportModalTarget.programId}
          programName={studentReportModalTarget.programName}
          taskId={studentReportModalTarget.taskId}
          studentId={currentStudent.id}
          studentName={currentStudent.name}
          existingReport={studentReportModalTarget.existingReport}
          onSaveReport={async (updated) => {
            const ok = await onSaveReport(updated);
            if (ok !== false) {
              setStudentReportModalTarget(null);
            }
            return ok;
          }}
        />
      )}

      {/* Administration Delete Photo Confirmation Modal */}
      {isEffectiveSupervisor && deletingPhotoReport && onDeleteReportPhoto && (
        <div
          onClick={() => setDeletingPhotoReport(null)}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#ffffff] rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-black/[0.06] space-y-4 text-center"
          >
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#1d1d1f]">تأكيد حذف الصورة</h3>
              <p className="text-[13px] text-[#6e6e73] leading-relaxed">
                سيتم حذف صورة الطالب <strong className="text-[#1d1d1f]">«{deletingPhotoReport.studentName}»</strong> مع الإبقاء على نص التقرير المختصر.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeletingPhotoReport(null)}
                className="flex-1 py-2.5 text-[13px] font-semibold text-[#1d1d1f] bg-[#f5f5f7] hover:bg-[#e8e8ed] rounded-full transition-colors cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteReportPhoto(deletingPhotoReport.id);
                  setDeletingPhotoReport(null);
                }}
                className="flex-1 py-2.5 text-[13px] font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-full transition-colors cursor-pointer"
              >
                نعم، حذف الصورة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Program Modal */}
      {isEffectiveSupervisor && (
        <AddProgramModal
          isOpen={isAddProgramOpen}
          onClose={() => setIsAddProgramOpen(false)}
          onAddProgram={onAddProgram}
        />
      )}

      {/* Add Task Modal for Selected Program */}
      {selectedProgram && isEffectiveSupervisor && (
        <AddTaskModal
          program={selectedProgram}
          isOpen={isAddTaskOpen}
          onClose={() => setIsAddTaskOpen(false)}
          onAddTask={onAddTask}
        />
      )}

      {/* Task Registration Modal (Mobile + Password) */}
      {taskForRegistration && (
        <TaskRegistrationModal
          task={taskForRegistration}
          program={programs.find((p) => p.id === taskForRegistration.programId)}
          students={students}
          currentStudent={currentStudent}
          isOpen={!!taskForRegistration}
          onClose={() => setTaskForRegistration(null)}
          onConfirmRegistration={(student, taskId, enteredPassword) => {
            onConfirmRegistration(student, taskId, enteredPassword);
            setTaskForRegistration(null);
          }}
        />
      )}

      {/* Edit Program Modal */}
      {programToEdit && isEffectiveSupervisor && (
        <EditProgramModal
          program={programToEdit}
          isOpen={!!programToEdit}
          onClose={() => setProgramToEdit(null)}
          onUpdateProgram={(updated) => {
            if (onUpdateProgram) onUpdateProgram(updated);
            setProgramToEdit(null);
          }}
          onDeleteProgram={(progId) => {
            if (onDeleteProgram) onDeleteProgram(progId);
            if (selectedProgramId === progId) setSelectedProgramId(null);
            setProgramToEdit(null);
          }}
        />
      )}

      {/* Edit Task Modal */}
      {taskToEdit && isEffectiveSupervisor && (
        <EditTaskModal
          task={taskToEdit}
          isOpen={!!taskToEdit}
          onClose={() => setTaskToEdit(null)}
          onUpdateTask={(updated) => {
            if (onUpdateTask) onUpdateTask(updated);
            setTaskToEdit(null);
          }}
          onDeleteTask={(taskId) => {
            if (onDeleteTask) onDeleteTask(taskId);
            setTaskToEdit(null);
          }}
        />
      )}

      {/* WhatsApp Share Modal */}
      {programForWhatsApp && (
        <WhatsAppShareModal
          program={programForWhatsApp}
          tasks={tasks}
          isOpen={!!programForWhatsApp}
          onClose={() => setProgramForWhatsApp(null)}
        />
      )}

      {/* Import Programs from Excel Modal */}
      {isImportExcelOpen && isEffectiveSupervisor && (
        <ImportProgramsModal
          isOpen={isImportExcelOpen}
          onClose={() => setIsImportExcelOpen(false)}
          onBatchAddPrograms={(importedProgs, importedTasks) => {
            if (onBatchAddPrograms) {
              onBatchAddPrograms(importedProgs, importedTasks);
            }
          }}
        />
      )}

      {/* In-App Delete Confirmation Modal for Initiatives */}
      {programToDelete && isEffectiveSupervisor && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-[#ffffff] rounded-3xl max-w-sm w-full p-6 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.12)] border border-black/[0.06] space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#1d1d1f]">
                تأكيد الحذف النهائي للمبادرة
              </h3>
              <p className="text-[13px] text-[#86868b] mt-1 leading-relaxed">
                هل أنت متأكد من رغبتك في حذف مبادرة «{programToDelete.name}»؟ سيتم حذف جميع المهام التابعة لها.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProgramToDelete(null)}
                className="flex-1 py-2.5 text-[13px] font-medium text-[#1d1d1f] bg-[#f5f5f7] hover:bg-[#e8e8ed] rounded-full transition-colors cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteProgram) onDeleteProgram(programToDelete.id);
                  if (selectedProgramId === programToDelete.id) {
                    setSelectedProgramId(null);
                  }
                  setProgramToDelete(null);
                }}
                className="flex-1 py-2.5 text-[13px] font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-full transition-colors cursor-pointer shadow-none"
              >
                نعم، احذف نهائياً
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-App Delete Confirmation Modal for Tasks */}
      {taskToDelete && isEffectiveSupervisor && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-[#ffffff] rounded-3xl max-w-sm w-full p-6 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.12)] border border-black/[0.06] space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#1d1d1f]">
                تأكيد حذف المهمة التطوعية
              </h3>
              <p className="text-[13px] text-[#86868b] mt-1 leading-relaxed">
                هل أنت متأكد من رغبتك في حذف مهمة «{taskToDelete.title}»؟
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTaskToDelete(null)}
                className="flex-1 py-2.5 text-[13px] font-medium text-[#1d1d1f] bg-[#f5f5f7] hover:bg-[#e8e8ed] rounded-full transition-colors cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteTask) onDeleteTask(taskToDelete.id);
                  setTaskToDelete(null);
                }}
                className="flex-1 py-2.5 text-[13px] font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-full transition-colors cursor-pointer shadow-none"
              >
                نعم، احذف المهمة
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
