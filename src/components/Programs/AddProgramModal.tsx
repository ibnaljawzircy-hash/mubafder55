import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ACTIVITY_DOMAINS } from '../../data/yanbuPlanData';
import { ActivityDomain, ActivityProgram, GradeStage } from '../../types';
import { deriveProgramDateMeta, getTodayProgramDateDefaults } from '../../utils/programHelpers';

interface AddProgramModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddProgram: (program: Omit<ActivityProgram, 'id'>) => void;
}

export const AddProgramModal: React.FC<AddProgramModalProps> = ({
  isOpen,
  onClose,
  onAddProgram,
}) => {
  const initialDate = getTodayProgramDateDefaults();

  const [name, setName] = useState('');
  const [domain, setDomain] = useState<ActivityDomain>('scouts');
  const [stage, setStage] = useState<GradeStage>('all');
  const [month, setMonth] = useState(initialDate.month);
  const [isoDate, setIsoDate] = useState(initialDate.isoDate);
  const [hijriDate, setHijriDate] = useState(initialDate.hijriDate);
  const [organizer, setOrganizer] = useState('إدارة التعليم العام بينبع');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'ongoing' | 'upcoming' | 'completed' | 'auto'>('auto');
  const [maxSeats, setMaxSeats] = useState('25');
  const [hours, setHours] = useState('2');

  // Refresh default date & month to today every time the modal opens
  useEffect(() => {
    if (isOpen) {
      const today = getTodayProgramDateDefaults();
      setMonth(today.month);
      setIsoDate(today.isoDate);
      setHijriDate(today.hijriDate);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDateChange = (nextIso: string) => {
    setIsoDate(nextIso);
    const derived = deriveProgramDateMeta(nextIso);
    if (derived) {
      setMonth(derived.month);
      setHijriDate(derived.hijriDate);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const domainMeta = ACTIVITY_DOMAINS.find((d) => d.id === domain) || ACTIVITY_DOMAINS[0];
    const domainName = domainMeta.name;

    const stageLabel =
      stage === 'all'
        ? 'جميع المراحل'
        : stage === 'primary'
        ? 'المرحلة الابتدائية'
        : 'المرحلة المتوسطة';

    const parsedSeats = parseInt(maxSeats, 10);
    const parsedHours = parseFloat(hours);
    const fallbackToday = getTodayProgramDateDefaults();
    const derived = deriveProgramDateMeta(isoDate);
    const finalGregorianDate = derived ? derived.gregorianDate : fallbackToday.gregorianDate;
    const finalMonth = month.trim() || derived?.month || fallbackToday.month;
    const finalHijriDate = hijriDate || derived?.hijriDate || fallbackToday.hijriDate;

    onAddProgram({
      name: name.trim(),
      domain: domainMeta.id,
      domainName,
      stage,
      stageLabel,
      month: finalMonth,
      gregorianDate: finalGregorianDate,
      hijriDate: finalHijriDate,
      organizer,
      description: description.trim() || 'برنامج ونشاط مدرسي ضمن خطة الأنشطة الطلابية.',
      status: status === 'auto' ? undefined : status,
      maxSeats: !isNaN(parsedSeats) && parsedSeats > 0 ? parsedSeats : undefined,
      hours: !isNaN(parsedHours) && parsedHours > 0 ? parsedHours : 2,
    });

    onClose();
    setName('');
    setDescription('');
    setStatus('auto');
    setMaxSeats('25');
    setHours('2');
    const resetToday = getTodayProgramDateDefaults();
    setMonth(resetToday.month);
    setIsoDate(resetToday.isoDate);
    setHijriDate(resetToday.hijriDate);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <form
        onSubmit={handleSubmit}
        className="bg-[#ffffff] rounded-3xl max-w-lg w-full p-7 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.12)] border border-black/[0.06] space-y-4 relative"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 left-5 p-1.5 text-[#86868b] hover:text-[#1d1d1f] hover:bg-black/[0.04] rounded-full transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <h3 className="text-xl font-semibold text-[#1d1d1f] tracking-tight">
          إضافة مبادرة جديدة
        </h3>

        <div>
          <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
            اسم المبادرة / البرنامج *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="مثال: مبادرة التشجير والعناية بالبيئة المدرسية"
            className="w-full px-4 py-2.5 text-[13px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white transition-all"
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
              تصنيف المبادرة *
            </label>
            <select
              value={domain}
              onChange={(e) => setDomain(e.target.value as ActivityDomain)}
              className="w-full px-3 py-2.5 text-[12px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] font-medium"
              required
            >
              {ACTIVITY_DOMAINS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
              المرحلة المستهدفة *
            </label>
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value as GradeStage)}
              className="w-full px-3 py-2.5 text-[12px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3]"
            >
              <option value="all">جميع المراحل</option>
              <option value="primary">المرحلة الابتدائية</option>
              <option value="intermediate">المرحلة المتوسطة</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
              الشهر
            </label>
            <input
              type="text"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              placeholder={initialDate.month}
              className="w-full px-4 py-2.5 text-[13px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white transition-all"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
              التاريخ
            </label>
            <input
              type="date"
              value={isoDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="w-full px-4 py-2.5 text-[13px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white font-mono tabular-nums transition-all"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
              عدد الساعات للمبادرة *
            </label>
            <input
              type="number"
              min={0.5}
              max={1000}
              step="0.5"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              placeholder="مثال: 2"
              className="w-full px-4 py-2.5 text-[13px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white font-mono tabular-nums"
              required
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
              المقاعد المخصصة للمبادرة
            </label>
            <input
              type="number"
              min={1}
              max={10000}
              value={maxSeats}
              onChange={(e) => setMaxSeats(e.target.value)}
              placeholder="مثال: 25"
              className="w-full px-4 py-2.5 text-[13px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white font-mono tabular-nums"
            />
            <span className="block text-[10px] text-[#86868b] mt-1">
              اتركه فارغاً لعدد مفتوح
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
              الجهة المنظمة / المدرسة
            </label>
            <input
              type="text"
              value={organizer}
              onChange={(e) => setOrganizer(e.target.value)}
              placeholder="مدرسة ابن الجوزي / مدرسة الإمام نافع"
              className="w-full px-4 py-2.5 text-[13px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
              حالة المبادرة
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as any)}
              className="w-full px-3 py-2.5 text-[12px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3]"
            >
              <option value="auto">تلقائي حسب التاريخ</option>
              <option value="ongoing">جاري تنفيذها الآن</option>
              <option value="upcoming">قادمة</option>
              <option value="completed">منتهية ومقفلة</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
            وصف موجز للبرنامج
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="أهداف البرنامج ومحتواه..."
            rows={2}
            className="w-full px-4 py-2.5 text-[13px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/[0.04]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-[13px] font-medium text-[#1d1d1f] bg-[#f5f5f7] hover:bg-[#e8e8ed] rounded-full transition-colors"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="px-5 py-2 bg-[#0071e3] hover:bg-[#0077ed] text-white text-[13px] font-medium rounded-full transition-colors shadow-none cursor-pointer"
          >
            إضافة المبادرة
          </button>
        </div>
      </form>
    </div>
  );
};
