import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, Phone, UserCheck, X } from 'lucide-react';
import { ActivityProgram, Student, VolunteerTask } from '../../types';
import {
  normalizeSaudiMobile,
  requiresFirstLoginPasswordChange,
  verifyStudentPassword,
} from '../../utils/studentAuth';

interface TaskRegistrationModalProps {
  task: VolunteerTask;
  program?: ActivityProgram;
  students: Student[];
  currentStudent: Student | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirmRegistration: (student: Student, taskId: string, enteredPassword?: string) => void;
}

export const TaskRegistrationModal: React.FC<TaskRegistrationModalProps> = ({
  task,
  students,
  currentStudent,
  isOpen,
  onClose,
  onConfirmRegistration,
}) => {
  const [mobile, setMobile] = useState(currentStudent?.mobile || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successStudent, setSuccessStudent] = useState<Student | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMobile(currentStudent?.mobile || '');
      setPassword('');
      setShowPassword(false);
      setError(null);
      setSuccessStudent(null);
    }
  }, [isOpen, task.id, currentStudent]);

  if (!isOpen) return null;

  const handleConfirmLoggedIn = () => {
    if (!currentStudent) return;
    setSuccessStudent(currentStudent);
    onConfirmRegistration(currentStudent, task.id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanMobile = normalizeSaudiMobile(mobile);
    const trimmedPassword = password.trim();

    if (!cleanMobile || !trimmedPassword) {
      setError('يرجى إدخال رقم الجوال وكلمة السر.');
      return;
    }

    // Match student by registered mobile number
    const matched = students.find((s) => normalizeSaudiMobile(s.mobile) === cleanMobile);

    if (!matched) {
      setError('عذراً، هذا الرقم غير مسجل. يرجى استخدام رقم الجوال المعتمد للتواصل في المدرسة.');
      return;
    }

    setIsSubmitting(true);
    try {
      const isValid = await verifyStudentPassword(matched, trimmedPassword);
      if (!isValid) {
        setError('كلمة السر غير صحيحة. للدخول لأول مرة استخدم آخر 5 أرقام من رقم جوالك.');
        return;
      }

      if (requiresFirstLoginPasswordChange(matched, trimmedPassword)) {
        onConfirmRegistration(matched, task.id, trimmedPassword);
        onClose();
        return;
      }

      setSuccessStudent(matched);
      onConfirmRegistration(matched, task.id, trimmedPassword);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-[#ffffff] rounded-3xl max-w-md w-full p-7 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.12)] border border-black/[0.06] relative">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 left-5 p-1.5 text-[#86868b] hover:text-[#1d1d1f] hover:bg-black/[0.04] rounded-full transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {successStudent ? (
          /* Success Screen */
          <div className="text-center py-4 space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wide">
                تم إرسال طلب الانضمام للمشرف بنجاح
              </span>
              <h3 className="text-xl font-semibold text-[#1d1d1f] tracking-tight">{successStudent.name}</h3>
              <p className="text-[13px] text-[#86868b]">
                {successStudent.stage === 'primary' ? 'المرحلة الابتدائية' : 'المرحلة المتوسطة'} · {successStudent.grade} ({successStudent.classroom})
              </p>
              <p className="text-[12px] text-amber-700 bg-amber-50 p-2.5 rounded-xl border border-amber-200 mt-2">
                وصل طلبك إلى المشرف للموافقة، وسيتم اعتماد وتوثيق ساعاتك التطوعية فور انتهاء المبادرة والتأكد من مشاركتك.
              </p>
            </div>

            <div className="bg-[#f5f5f7] rounded-2xl p-4 text-right space-y-2 text-[12px] text-[#1d1d1f]">
              <div className="flex justify-between items-center">
                <span className="text-[#86868b]">المهمة:</span>
                <span className="font-semibold">{task.title}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#86868b]">البرنامج:</span>
                <span className="text-[#86868b]">{task.programName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#86868b]">الساعات المعتمدة:</span>
                <span className="font-mono font-semibold text-[#0071e3]">{task.hours} ساعات</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#86868b]">رمز الحضور السريع:</span>
                <span className="font-mono font-semibold bg-white px-2 py-0.5 rounded border border-black/[0.06]">
                  {task.checkInCode}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 bg-[#0071e3] hover:bg-[#0077ed] text-white text-[13px] font-medium rounded-full transition-colors shadow-none cursor-pointer"
            >
              تم
            </button>
          </div>
        ) : (
          /* Form Screen */
          <div className="space-y-5">
            <div>
              <span className="text-[11px] font-semibold text-[#86868b] uppercase tracking-wide">
                التسجيل في مهمة تطوعية
              </span>
              <h3 className="text-lg font-semibold text-[#1d1d1f] tracking-tight mt-0.5 leading-snug">
                {task.title}
              </h3>
              <p className="text-[12px] text-[#86868b] mt-1">
                {task.programName} · <span className="font-mono">{task.hours}س</span>
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-2xl bg-red-50 text-[12px] text-red-600 leading-relaxed border border-red-100">
                {error}
              </div>
            )}

            {currentStudent ? (
              <div className="space-y-4">
                <div className="bg-[#f5f5f7] rounded-2xl p-4 border border-black/[0.05] flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#0071e3]/10 text-[#0071e3] flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-[#1d1d1f] truncate">
                      {currentStudent.name}
                    </p>
                    <p className="text-[12px] text-[#6e6e73] font-mono tabular-nums">
                      {currentStudent.mobile}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleConfirmLoggedIn}
                  className="w-full py-3 px-4 bg-[#0071e3] hover:bg-[#0077ed] text-white text-[13px] font-medium rounded-full shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تأكيد الانضمام للتطوع</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
                    رقم الجوال
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#86868b] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      value={mobile}
                      onChange={(e) => {
                        setMobile(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="0551234567"
                      autoComplete="tel"
                      className="w-full pr-10 pl-4 py-2.5 text-[13px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white text-right tabular-nums font-mono transition-all"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
                    كلمة السر
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#86868b] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="أدخل كلمة السر"
                      autoComplete="current-password"
                      className="w-full pr-10 pl-10 py-2.5 text-[13px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white text-right transition-all"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
                      className="absolute left-3 top-1/2 -translate-y-1/2 p-1 text-[#86868b] hover:text-[#1d1d1f] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <span className="block text-[11px] text-[#86868b] mt-1">
                    كلمة السر الافتراضية للدخول الأول هي آخر 5 أرقام من رقم جوالك.
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 px-4 bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-60 text-white text-[13px] font-medium rounded-full shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري التحقق...</span>
                    </>
                  ) : (
                    <span>تأكيد تسجيل الدخول والانضمام للتطوع</span>
                  )}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
