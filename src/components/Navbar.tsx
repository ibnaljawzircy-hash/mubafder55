import React from 'react';
import {
  BarChart3,
  ClipboardCheck,
  LayoutGrid,
  Lock,
  LogOut,
  User,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import { Student } from '../types';

interface NavbarProps {
  currentRole: 'student' | 'teacher';
  currentStudent: Student | null;
  activeTab: string;
  pendingRequestsCount?: number;
  nonParticipatingCount?: number;
  onTabChange: (tab: string) => void;
  onLogout: () => void;
  onRequestSupervisorAccess: () => void;
  onRequestStudentLogin: () => void;
  onSwitchToStudent: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentRole,
  currentStudent,
  activeTab,
  pendingRequestsCount = 0,
  nonParticipatingCount = 0,
  onTabChange,
  onLogout,
  onRequestSupervisorAccess,
  onRequestStudentLogin,
  onSwitchToStudent,
}) => {
  const supervisorTabs = [
    {
      id: 'approvals',
      label: 'القبول',
      shortLabel: 'القبول',
      icon: UserCheck,
      badge: pendingRequestsCount > 0 ? pendingRequestsCount : undefined,
      badgeVariant: 'urgent' as const,
    },
    {
      id: 'dashboard',
      label: 'لوحة الإنجازات',
      shortLabel: 'الإنجازات',
      icon: BarChart3,
    },
    {
      id: 'programs',
      label: 'المبادرات والمهام',
      shortLabel: 'المبادرات',
      icon: LayoutGrid,
    },
    {
      id: 'attendance',
      label: 'توثيق الساعات',
      shortLabel: 'التوثيق',
      icon: ClipboardCheck,
    },
    {
      id: 'students',
      label: 'سجل الطلاب',
      shortLabel: 'الطلاب',
      icon: Users,
    },
    {
      id: 'non-participating',
      label: 'غير المشاركين',
      shortLabel: 'غير المشاركين',
      icon: UserX,
      badge: nonParticipatingCount > 0 ? nonParticipatingCount : undefined,
      badgeVariant: 'muted' as const,
    },
  ];

  return (
    <header className="relative z-30 bg-[#ffffff] border-b border-black/[0.07] shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-all">
      <div className="max-w-6xl mx-auto px-3 sm:px-6">
        <div className="flex items-center justify-between h-16">
          {/* Brand */}
          <button
            onClick={() => onTabChange('programs')}
            className="flex items-center gap-3 text-right cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-xl bg-[#1d1d1f] text-white flex items-center justify-center text-sm font-bold shadow-xs">
              مـ
            </div>
            <div className="leading-snug">
              <span className="text-[15px] font-bold text-[#1d1d1f] group-hover:text-[#0071e3] transition-colors block">
                منصة مُبادر
              </span>
              <span className="text-[11px] text-[#6e6e73] block -mt-0.5">
                مدرسة ابن الجوزي للموهوبين
              </span>
            </div>
          </button>

          {/* Top Actions: تسجيل دخول للطلاب أو لوحة المشرف */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {currentRole === 'teacher' ? (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200/80">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>لوحة المشرف مفعلة</span>
                </span>
                <button
                  onClick={onSwitchToStudent}
                  className="min-h-[38px] px-4 py-1.5 text-[12.5px] font-semibold text-[#1d1d1f] bg-[#f5f6f8] hover:bg-[#e8eaee] rounded-full border border-black/[0.08] transition-colors cursor-pointer"
                >
                  استعراض كطالب
                </button>
              </div>
            ) : currentStudent ? (
              /* If Student is Logged in */
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  onClick={() => onTabChange('my-tasks')}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#1d1d1f] bg-[#f5f6f8] hover:bg-[#e8eaee] rounded-full border border-black/[0.06] transition-all cursor-pointer"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="max-w-[100px] sm:max-w-[140px] truncate">{currentStudent.name.split(' ')[0]}</span>
                  <span className="font-mono text-[#6e6e73] text-[11px]">({currentStudent.totalHours}س)</span>
                </button>

                <button
                  onClick={onRequestSupervisorAccess}
                  className="px-3 py-1.5 text-[12px] font-semibold text-[#1d1d1f] bg-black/[0.04] hover:bg-black/[0.08] rounded-full transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Lock className="w-3 h-3 text-[#6e6e73]" />
                  <span className="hidden sm:inline">لوحة المشرف</span>
                  <span className="sm:hidden">المشرف</span>
                </button>
              </div>
            ) : (
              /* If Not Logged In */
              <div className="flex items-center gap-2">
                <button
                  onClick={onRequestStudentLogin}
                  className="px-4 py-2 text-[12.5px] font-semibold text-white bg-[#0071e3] hover:bg-[#0077ed] rounded-full transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>تسجيل دخول للطلاب</span>
                </button>

                <button
                  onClick={onRequestSupervisorAccess}
                  className="px-4 py-2 text-[12.5px] font-semibold text-[#1d1d1f] bg-[#f5f6f8] hover:bg-[#e8eaee] rounded-full border border-black/[0.08] transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-[#6e6e73]" />
                  <span>لوحة المشرف</span>
                </button>
              </div>
            )}

            {currentStudent && (
              <button
                onClick={onLogout}
                title="تسجيل الخروج"
                className="p-2 text-[#6e6e73] hover:text-[#1d1d1f] hover:bg-black/[0.05] rounded-full transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Dedicated Supervisor Navigation Strip */}
      {currentRole === 'teacher' && (
        <div className="bg-[#f8f9fb] border-t border-black/[0.06]">
          <div className="max-w-6xl mx-auto px-3 sm:px-6">
            <nav
              aria-label="أقسام لوحة المشرف"
              className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2 py-2.5"
            >
              {supervisorTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onTabChange(tab.id)}
                    className={`min-h-[42px] sm:min-h-[38px] px-2.5 sm:px-4 py-1.5 rounded-xl sm:rounded-full text-[12px] sm:text-[13px] font-semibold transition-all flex items-center justify-center sm:justify-start gap-1.5 cursor-pointer border ${
                      isActive
                        ? 'bg-[#0071e3] text-white border-[#0071e3] shadow-xs'
                        : 'bg-[#ffffff] text-[#1d1d1f] border-black/[0.07] hover:border-[#0071e3]/40 hover:text-[#0071e3]'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive ? 'text-white' : 'text-[#0071e3]'
                      }`}
                    />
                    <span className="truncate sm:hidden">{tab.shortLabel}</span>
                    <span className="hidden sm:inline whitespace-nowrap">{tab.label}</span>
                    {tab.badge !== undefined && (
                      <span
                        className={`text-[10.5px] font-bold px-1.5 py-0.5 rounded-full leading-none font-mono tabular-nums shrink-0 ${
                          isActive
                            ? 'bg-white/25 text-white'
                            : tab.badgeVariant === 'urgent'
                            ? 'bg-amber-500 text-white'
                            : 'bg-amber-100 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
};
