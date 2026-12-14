import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { StudentReport } from '../../types';
import {
  countReportWords,
  normalizeMaxThreeWords,
  processLandscapePhoto,
  SHORT_REPORT_PRESETS,
} from '../../utils/imageProcessor';

interface StudentReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  registrationId: string;
  programId: string;
  programName: string;
  taskId: string;
  studentId: string;
  studentName: string;
  existingReport?: StudentReport;
  isAdminMode?: boolean;
  onSaveReport: (report: StudentReport) => Promise<boolean | void> | boolean | void;
}

export const StudentReportModal: React.FC<StudentReportModalProps> = ({
  isOpen,
  onClose,
  registrationId,
  programId,
  programName,
  taskId,
  studentId,
  studentName,
  existingReport,
  isAdminMode = false,
  onSaveReport,
}) => {
  const [reportText, setReportText] = useState(
    existingReport?.reportText || SHORT_REPORT_PRESETS[0]
  );
  const [photoDataUrl, setPhotoDataUrl] = useState(
    existingReport?.photoDataUrl || ''
  );
  const [photoSizeKB, setPhotoSizeKB] = useState<number | null>(null);
  const [showPhotoToVisitors, setShowPhotoToVisitors] = useState<boolean>(
    existingReport?.showPhotoToVisitors ?? false
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setReportText(existingReport?.reportText || SHORT_REPORT_PRESETS[0]);
      setPhotoDataUrl(existingReport?.photoDataUrl || '');
      setShowPhotoToVisitors(existingReport?.showPhotoToVisitors ?? false);
      setPhotoSizeKB(
        existingReport?.photoDataUrl
          ? Math.max(
              1,
              Math.round(((existingReport.photoDataUrl.length * 3) / 4) / 1024)
            )
          : null
      );
      setError(null);
    }
  }, [isOpen, existingReport]);

  if (!isOpen) return null;

  const wordCount = countReportWords(reportText);

  const handleTextChange = (val: string) => {
    setError(null);
    const words = val.trim().split(/\s+/).filter(Boolean);
    if (words.length > 3) {
      setReportText(normalizeMaxThreeWords(val));
      return;
    }
    setReportText(val);
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setIsProcessing(true);
    try {
      const result = await processLandscapePhoto(file);
      setPhotoDataUrl(result.dataUrl);
      setPhotoSizeKB(result.sizeKB);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر معالجة الصورة المختارة.'
      );
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || isProcessing) return;
    setError(null);

    const cleanedText = normalizeMaxThreeWords(reportText);
    if (!cleanedText) {
      setError('يرجى اختيار عبارة أو كتابة تقرير مختصر (حتى 3 كلمات).');
      return;
    }

    if (!photoDataUrl && !isAdminMode) {
      setError('يرجى إرفاق صورة واحدة للتوثيق.');
      return;
    }

    setIsSaving(true);
    try {
      const saved = await onSaveReport({
        id: registrationId,
        registrationId,
        programId,
        programName: programName.slice(0, 300),
        taskId,
        studentId,
        studentName: studentName.slice(0, 200),
        reportText: cleanedText.slice(0, 80),
        photoDataUrl,
        showPhotoToVisitors: photoDataUrl ? showPhotoToVisitors : false,
        updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      });

      if (saved === false) {
        setError('تعذر حفظ التقرير والصورة في السحابة، يرجى التحقق من الاتصال والمحاولة مرة أخرى.');
        return;
      }

      onClose();
    } catch {
      setError('حدث خطأ أثناء حفظ التقرير، يرجى المحاولة مرة أخرى.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
      <form
        onSubmit={handleSubmit}
        className="bg-[#ffffff] rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.16)] border border-black/[0.06] space-y-4 relative max-h-[92vh] overflow-y-auto"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 left-4 p-1.5 text-[#86868b] hover:text-[#1d1d1f] hover:bg-black/[0.05] rounded-full transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-0.5 pl-8">
          <h3 className="text-lg font-bold text-[#1d1d1f] tracking-tight">
            {isAdminMode ? 'تعديل التقرير والصورة (الإدارة)' : 'تقرير المشاركة والصورة'}
          </h3>
          <p className="text-[12px] text-[#86868b] truncate">
            {isAdminMode ? `${studentName} · ${programName}` : programName}
          </p>
        </div>

        {/* 1. Short Report: Presets or max 3 words */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[12.5px] font-semibold text-[#1d1d1f]">
              التقرير المختصر (اختر أو اكتب حتى 3 كلمات)
            </label>
            <span
              className={`text-[11px] font-mono tabular-nums ${
                wordCount > 3 ? 'text-rose-600 font-bold' : 'text-[#86868b]'
              }`}
            >
              {wordCount} / 3 كلمات
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SHORT_REPORT_PRESETS.map((preset) => {
              const isSelected = reportText.trim() === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setReportText(preset);
                    setError(null);
                  }}
                  className={`px-3 py-1.5 rounded-full text-[12px] font-medium border transition-all cursor-pointer flex items-center gap-1 ${
                    isSelected
                      ? 'bg-[#0071e3] text-white border-[#0071e3]'
                      : 'bg-[#f5f5f7] text-[#1d1d1f] border-black/[0.05] hover:bg-[#e8e8ed]'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3" />}
                  <span>{preset}</span>
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={reportText}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder="مثال: تم التنفيذ بنجاح"
            maxLength={60}
            className="w-full px-3.5 py-2.5 text-[13px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white font-medium"
          />
        </div>

        {/* 2. Single Landscape Photo Upload + Auto Compression */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[12.5px] font-semibold text-[#1d1d1f]">
              صورة التوثيق (عرضية · ضغط تلقائي)
            </label>
            {photoSizeKB !== null && (
              <span className="text-[11px] font-mono tabular-nums text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/80">
                16:9 · {photoSizeKB} KB
              </span>
            )}
          </div>

          {photoDataUrl ? (
            <div className="space-y-2">
              <div className="relative aspect-video w-full rounded-2xl overflow-hidden border border-black/[0.08] bg-[#f5f5f7]">
                <img
                  src={photoDataUrl}
                  alt="معاينة صورة التوثيق"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isProcessing}
                  className="flex-1 min-h-[40px] px-3 py-2 text-[12px] font-semibold text-[#1d1d1f] bg-[#f5f5f7] hover:bg-[#e8e8ed] rounded-2xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[#0071e3]" />
                  <span>تغيير الصورة</span>
                </button>
                {isAdminMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoDataUrl('');
                      setPhotoSizeKB(null);
                      setShowPhotoToVisitors(false);
                      setError(null);
                    }}
                    disabled={isProcessing}
                    className="min-h-[40px] px-3.5 py-2 text-[12px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-2xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    <span>حذف الصورة</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isProcessing}
              className="w-full aspect-video rounded-2xl border-2 border-dashed border-black/[0.12] hover:border-[#0071e3] bg-[#f5f5f7]/70 hover:bg-[#f0f7ff] transition-all flex flex-col items-center justify-center gap-2 p-4 cursor-pointer"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-6 h-6 text-[#0071e3] animate-spin" />
                  <span className="text-[12.5px] font-medium text-[#1d1d1f]">
                    جاري قص الصورة عرضياً وتقليل حجمها...
                  </span>
                </>
              ) : (
                <>
                  <div className="w-11 h-11 rounded-2xl bg-white border border-black/[0.06] flex items-center justify-center text-[#0071e3] shadow-2xs">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                  <span className="text-[13px] font-semibold text-[#1d1d1f]">
                    اضغط لاختيار صورة واحدة
                  </span>
                  <span className="text-[11px] text-[#86868b]">
                    تُضبط تلقائياً بشكل عرضي وحجم خفيف
                  </span>
                </>
              )}
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoSelect}
            className="hidden"
          />
        </div>

        {/* 3. Visitor Visibility Toggle (Always visible to Admin when photo exists) */}
        {photoDataUrl && (
          <div className="p-3.5 rounded-2xl bg-[#f5f5f7] border border-black/[0.05] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  showPhotoToVisitors
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-white text-[#86868b] border border-black/[0.06]'
                }`}
              >
                {showPhotoToVisitors ? (
                  <Eye className="w-4 h-4" />
                ) : (
                  <EyeOff className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <span className="text-[13px] font-semibold text-[#1d1d1f] block">
                  إظهار الصورة للزائرين
                </span>
                <span className="text-[11px] text-[#86868b] block">
                  {showPhotoToVisitors
                    ? 'الصورة ظاهرة للزائرين ولك وللإدارة'
                    : 'الوضع الافتراضي: مخفية عن الزائرين · ظاهرة لك وللإدارة فقط'}
                </span>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={showPhotoToVisitors}
              onClick={() => setShowPhotoToVisitors((prev) => !prev)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                showPhotoToVisitors ? 'bg-emerald-600' : 'bg-stone-300'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                  showPhotoToVisitors ? '-translate-x-6' : '-translate-x-1'
                }`}
              />
            </button>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-[12px] font-medium">
            {error}
          </div>
        )}

        <div className="flex items-center gap-2 pt-2 border-t border-black/[0.05]">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="flex-1 min-h-[44px] px-4 py-2 text-[13px] font-semibold text-[#1d1d1f] bg-[#f5f5f7] hover:bg-[#e8e8ed] disabled:opacity-50 rounded-2xl transition-colors cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={isProcessing || isSaving}
            className="flex-1 min-h-[44px] px-5 py-2 bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-50 text-white text-[13px] font-semibold rounded-2xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري الحفظ...</span>
              </>
            ) : (
              <span>حفظ التقرير</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
