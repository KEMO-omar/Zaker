import React, { useState, useEffect } from 'react';
import { Subject, ExamRecord, WeeklyTask, Lecture, LecturePart, LectureSubPart, OfficialExam } from '../types';
import { compressImageFile } from '../services/imageUtils';
import { formatPct, getExamPct, isPendingExam } from '../services/reportEngine';
import {
  LECTURE_TRACKS,
  getLectureTrack,
  getLectureRankInTrack,
  getLecturePartDuration,
  getLecturePartsTotals,
  isHomeworkPartItem,
  isLectureHomeworkDone,
  isPlatformLecture,
  syncHomeworkPartOnLecture,
  getDayIdFromYmd,
  getYmdForWeekDay,
  getWeekStartSaturdayKey,
  getWeekStartSaturdayKeyFromYmd,
  toLocalYmd,
  formatYmdShort,
  diffDaysYmd
} from '../utils/scheduleEngine';
import {
  Coffee,
  FileText,
  FilePlus,
  Award,
  AlertTriangle,
  Volume2,
  Calendar,
  Clock,
  Zap,
  Trash2,
  Pencil,
  BookOpen,
  Sparkles,
  RefreshCw,
  Sliders,
  CheckCircle2,
  XCircle
} from 'lucide-react';

// ================= BREAK MODAL =================
interface BreakModalProps {
  isOpen: boolean;
  onClose: () => void;
  onResumeStudy?: () => void;
  breakDurationMinutes?: number;
}

export const BreakModal: React.FC<BreakModalProps> = ({
  isOpen,
  onClose,
  onResumeStudy,
  breakDurationMinutes = 5
}) => {
  const [secondsLeft, setSecondsLeft] = useState(breakDurationMinutes * 60);

  useEffect(() => {
    if (!isOpen) {
      setSecondsLeft(breakDurationMinutes * 60);
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, breakDurationMinutes]);

  if (!isOpen) return null;

  const m = Math.floor(secondsLeft / 60);
  const s = secondsLeft % 60;
  const timeFormatted = `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;

  return (
    <div className="break-modal show">
      <div style={{ color: 'var(--accent-primary)', marginBottom: 16 }}>
        <Coffee size={48} />
      </div>
      <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-main)', marginBottom: 6 }}>
        استراحة ذكية (بومودورو)
      </h2>
      <p style={{ color: 'var(--text-muted)', fontSize: 14, maxWidth: 440, lineHeight: 1.6 }}>
        تنفس بعمق، تحرك قليلاً، اشرب ماءً، وتجنب الشاشات حتى يعود تركيزك في أعلى مستوياته.
      </p>
      <div style={{
        margin: '10px 0',
        padding: '6px 14px',
        borderRadius: 20,
        background: 'rgba(16, 185, 129, 0.12)',
        color: 'var(--success)',
        fontSize: 12,
        fontWeight: 700
      }}>
        ⏱️ مؤقت المذاكرة متوقف ومجمد تماماً — وقت الاستراحة لا يُحسب ضمن وقت المذاكرة
      </div>
      <div className="break-clock tabular">{timeFormatted}</div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button
          className="btn btn-primary"
          onClick={() => {
            onClose();
            if (onResumeStudy) onResumeStudy();
          }}
          style={{ padding: '10px 20px', fontWeight: 700 }}
        >
          إنهاء الاستراحة واستئناف المذاكرة فوراً ⚡
        </button>
        <button
          className="btn"
          onClick={onClose}
          style={{ padding: '10px 18px', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
        >
          إغلاق (إبقاء المؤقت متوقفاً)
        </button>
      </div>
    </div>
  );
};

// ================= CERTIFICATE VIEWER MODAL =================
export interface CertificateViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  exam: ExamRecord | null;
}

export const CertificateViewerModal: React.FC<CertificateViewerModalProps> = ({ isOpen, onClose, exam }) => {
  if (!isOpen || !exam) return null;
  const imageSrc = exam.certificateImage || exam.certificateUrl;

  return (
    <div className="modal-overlay show" onClick={onClose} style={{ zIndex: 1100 }}>
      <div
        className="modal-box"
        style={{ maxWidth: 680, width: '92%', maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Award size={20} style={{ color: 'var(--warning)' }} />
            <span>شهادة التكريم والتقدير 🏆</span>
          </div>
          <button className="btn btn-sm" onClick={onClose} style={{ padding: '4px 10px' }}>
            ✕ إغلاق
          </button>
        </div>

        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <h3 style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-main)', margin: '4px 0' }}>
            {exam.certificateTitle || `شهادة تفوق: ${exam.topic}`}
          </h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            الطالب: <strong>كريم عمر سيد</strong> • المدرس: <strong>{exam.teacher}</strong> • التاريخ: <span className="tabular">{exam.date}</span>
          </p>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 8, background: 'rgba(16, 185, 129, 0.12)', padding: '4px 14px', borderRadius: 20 }}>
            <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--success)' }}>
              الدرجة المحققة: {isPendingExam(exam) ? 'لسه ما اترصدتش' : `${exam.score} من ${exam.total} (${formatPct(getExamPct(exam))})`}
            </span>
          </div>
        </div>

        {imageSrc ? (
          <div style={{ textAlign: 'center', background: '#070b0b', padding: 12, borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', marginBottom: 16 }}>
            <img
              src={imageSrc}
              alt="شهادة التقدير"
              style={{ maxWidth: '100%', maxHeight: '60vh', objectFit: 'contain', borderRadius: 4, boxShadow: '0 4px 20px rgba(0,0,0,0.5)' }}
            />
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: 30, background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)', color: 'var(--text-muted)' }}>
            لم يتم رفع صورة للشهادة، ولكن تم توثيقها بالاسم والدرجة ضمن سجل الأوائل.
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          {exam.certificateUrl && (
            <a
              href={exam.certificateUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm"
              style={{ color: 'var(--accent-primary)', borderColor: 'var(--border-subtle)' }}
            >
              فتح الرابط الأصلي للشهادة ↗
            </a>
          )}
          {exam.certificateImage && (
            <a
              href={exam.certificateImage}
              download={`shahada_karim_${exam.subjId}_${exam.date}.png`}
              className="btn btn-sm btn-primary"
            >
              تحميل صورة الشهادة ⬇
            </a>
          )}
          <button className="btn btn-sm" onClick={onClose} style={{ marginRight: 'auto' }}>
            تم الاطلاع
          </button>
        </div>
      </div>
    </div>
  );
};

// ================= NEW EXAM MODAL =================
interface ExamModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  onSave: (exam: Omit<ExamRecord, 'id' | 'pct'>) => Promise<void> | void;
}

const getTodayLocalDate = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getDefaultTeacherForSubj = (s: string) => {
  if (s === 'physics') return 'أ. محمد عبد المعبود (منصة أونلاين)';
  if (s === 'arabic') return 'أ. محمد صلاح / مس تقوى';
  if (s === 'english') return 'مستر أيمن عبد العاطي';
  if (s === 'history') return 'مستر أحمد سمير';
  return 'أستاذ المادة';
};

export const ExamModal: React.FC<ExamModalProps> = ({ isOpen, onClose, subjects, onSave }) => {
  const [subjId, setSubjId] = useState('physics');
  const [teacher, setTeacher] = useState('أ. محمد عبد المعبود (منصة أونلاين)');
  const [topic, setTopic] = useState('');
  const [score, setScore] = useState<number | ''>(48);
  const [total, setTotal] = useState<number | ''>(50);
  const [examType, setExamType] = useState('امتحان شامل');
  const [date, setDate] = useState(getTodayLocalDate);
  const [notes, setNotes] = useState('');
  const [isPending, setIsPending] = useState(false);

  // Certificate fields
  const [hasCert, setHasCert] = useState(false);
  const [certificateTitle, setCertificateTitle] = useState('');
  const [certificateUrl, setCertificateUrl] = useState('');
  const [certificateImage, setCertificateImage] = useState<string>('');
  const [isCompressingImg, setIsCompressingImg] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (isOpen) {
      const initialSubj = subjects[0]?.id ? (subjects.some(s => s.id === 'physics') ? 'physics' : subjects[0].id) : 'physics';
      setSubjId(initialSubj);
      setTeacher(getDefaultTeacherForSubj(initialSubj));
      setTopic('');
      setScore(48);
      setTotal(50);
      setExamType('امتحان شامل');
      setDate(getTodayLocalDate());
      setNotes('');
      setIsPending(false);
      setHasCert(false);
      setCertificateTitle('');
      setCertificateUrl('');
      setCertificateImage('');
      setIsCompressingImg(false);
      setIsSaving(false);
      setFormError('');
    }
  }, [isOpen, subjects]);

  if (!isOpen) return null;

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFormError('');
    setIsCompressingImg(true);
    try {
      const compressed = await compressImageFile(file, 1100, 1100, 0.78);
      setCertificateImage(compressed);
      setHasCert(true);
      setIsCompressingImg(false);
    } catch (err) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setCertificateImage(reader.result);
          setHasCert(true);
        }
        setIsCompressingImg(false);
      };
      reader.onerror = () => {
        setFormError('تعذر قراءة ملف الصورة المختار. جرب صورة أخرى.');
        setIsCompressingImg(false);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCompressingImg || isSaving) return;

    const cleanTopic = topic.trim();
    const numScore = Number(score);
    const numTotal = Number(total);

    if (!cleanTopic) {
      setFormError('من فضلك اكتب موضوع أو اسم الامتحان.');
      return;
    }
    if (!isPending) {
      if (score === '' || total === '' || Number.isNaN(numScore) || Number.isNaN(numTotal) || numTotal <= 0) {
        setFormError('تأكد من إدخال الدرجة المحققة والدرجة الكلية بشكل صحيح، أو اختر «لسه ماخدتش الدرجة».');
        return;
      }
      if (numScore < 0) {
        setFormError('الدرجة المحققة لا يمكن أن تكون أقل من صفر.');
        return;
      }
    }

    setFormError('');
    const finalHasCert = hasCert || Boolean(certificateImage) || Boolean(certificateUrl.trim()) || Boolean(certificateTitle.trim());

    try {
      setIsSaving(true);
      await onSave({
        subjId,
        teacher: teacher.trim() || 'أستاذ المادة',
        topic: cleanTopic,
        score: isPending ? undefined : numScore,
        total: isPending ? undefined : numTotal,
        status: isPending ? 'pending' : 'graded',
        examType,
        date: date || getTodayLocalDate(),
        notes: notes.trim(),
        certificateTitle: finalHasCert ? (certificateTitle.trim() || `شهادة تفوق في ${cleanTopic}`) : undefined,
        certificateUrl: finalHasCert && certificateUrl.trim() ? certificateUrl.trim() : undefined,
        certificateImage: finalHasCert && certificateImage ? certificateImage : undefined
      });
      onClose();
    } catch (err) {
      setFormError('حدث خطأ أثناء حفظ الامتحان. حاول مرة أخرى.');
    } finally {
      setIsSaving(false);
    }
  };

  const calculatedPct = !isPending && score !== '' && total !== '' && Number(total) > 0
    ? Math.round((Number(score) / Number(total)) * 100)
    : null;

  return (
    <div className="modal-overlay show" onClick={() => { if (!isSaving) onClose(); }}>
      <div className="modal-box" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <FilePlus size={18} style={{ color: 'var(--accent-primary)' }} />
          <span>تسجيل نتيجة امتحان جديد</span>
        </div>
        <form onSubmit={handleSubmit} noValidate>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>المادة الدراسية:</label>
            <select
              className="input-field"
              value={subjId}
              onChange={(e) => {
                const s = e.target.value;
                setSubjId(s);
                if (s === 'physics') setTeacher('أ. محمد عبد المعبود (منصة أونلاين)');
                else if (s === 'arabic') setTeacher('أ. محمد صلاح / مس تقوى');
                else if (s === 'english') setTeacher('مستر أيمن عبد العاطي');
                else if (s === 'history') setTeacher('مستر أحمد سمير');
              }}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>المدرس / السنتر:</label>
              <input
                type="text"
                className="input-field"
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
                required
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>نوع الامتحان:</label>
              <select className="input-field" value={examType} onChange={(e) => setExamType(e.target.value)}>
                <option value="امتحان شامل">امتحان شامل</option>
                <option value="امتحان شهر">امتحان شهر</option>
                <option value="كويز حصة">كويز حصة</option>
                <option value="واجب مقيم">واجب مقيم</option>
              </select>
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>موضوع / تفاصيل الامتحان:</label>
            <input
              type="text"
              className="input-field"
              placeholder="مثال: الفصل الأول كمية التحرك والمقذوفات"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              required
            />
          </div>

          <div style={{
            marginTop: 4,
            marginBottom: 12,
            padding: '10px 12px',
            borderRadius: 'var(--radius-sm)',
            border: `1px solid ${isPending ? 'rgba(56,189,248,0.45)' : 'var(--border-subtle)'}`,
            background: isPending ? 'rgba(56,189,248,0.10)' : 'var(--bg-elevated)'
          }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', margin: 0 }}>
              <input
                type="checkbox"
                checked={isPending}
                onChange={(e) => setIsPending(e.target.checked)}
                style={{ width: 18, height: 18, marginTop: 2, accentColor: 'var(--accent-primary)' }}
              />
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-main)', lineHeight: 1.6 }}>
                لسه ماخدتش الدرجة
                <span style={{ display: 'block', fontSize: 11.5, fontWeight: 500, color: 'var(--text-muted)' }}>
                  سجّل الامتحان دلوقتي عشان ميتنسيش، وارجع اكتب الدرجة لما تطلع. مش هيتحسب في المتوسط ولا في قاعدة الـ 95%.
                </span>
              </span>
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, alignItems: 'center' }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>الدرجة المحققة:</label>
              <input
                type="number"
                step="any"
                min={0}
                className="input-field tabular"
                value={score}
                onChange={(e) => setScore(e.target.value === '' ? '' : Number(e.target.value))}
                disabled={isPending}
                style={isPending ? { opacity: 0.45 } : undefined}
                required={!isPending}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>الدرجة الكلية:</label>
              <input
                type="number"
                step="any"
                min={1}
                className="input-field tabular"
                value={total}
                onChange={(e) => setTotal(e.target.value === '' ? '' : Number(e.target.value))}
                disabled={isPending}
                style={isPending ? { opacity: 0.45 } : undefined}
                required={!isPending}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>النسبة المئوية:</label>
              <div
                className="input-field tabular"
                style={{
                  fontWeight: 800,
                  color: calculatedPct === null ? 'var(--text-muted)' : calculatedPct >= 95 ? 'var(--success)' : 'var(--danger)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'var(--bg-primary)'
                }}
              >
                {calculatedPct === null ? 'لم تُرصد' : `${calculatedPct}% ${calculatedPct >= 95 ? 'أوائل' : 'نقص'}`}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>تاريخ الامتحان:</label>
              <input
                type="date"
                className="input-field tabular"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>ملاحظات / أين ضاعت الدرجات؟</label>
              <input
                type="text"
                className="input-field"
                placeholder="تسرع، عدم مراجعة، فكرة جديدة..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          {/* Certificate Attachment Section */}
          <div style={{
            marginTop: 14,
            padding: 12,
            background: hasCert ? 'rgba(245, 158, 11, 0.08)' : 'var(--bg-elevated)',
            border: `1px solid ${hasCert ? 'rgba(245, 158, 11, 0.3)' : 'var(--border-subtle)'}`,
            borderRadius: 'var(--radius-sm)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: hasCert ? 10 : 0 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', margin: 0 }}>
                <input
                  type="checkbox"
                  checked={hasCert}
                  onChange={(e) => setHasCert(e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: 'var(--warning)' }}
                />
                <Award size={16} style={{ color: 'var(--warning)' }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-main)' }}>
                  إرفاق شهادة تقدير / تفوق لهذا الامتحان 🏆
                </span>
              </label>
            </div>

            {hasCert && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
                <div>
                  <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>عنوان الشهادة (اختياري):</label>
                  <input
                    type="text"
                    className="input-field"
                    style={{ margin: 0, fontSize: 12 }}
                    placeholder="مثال: شهادة المركز الأول في كويز الفيزياء الشامل"
                    value={certificateTitle}
                    onChange={(e) => setCertificateTitle(e.target.value)}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>رفع صورة الشهادة من جهازك:</label>
                    <input
                      type="file"
                      accept="image/*"
                      className="input-field"
                      style={{ margin: 0, padding: 4, fontSize: 11 }}
                      onChange={handleImageFile}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>أو رابط الشهادة المباشر:</label>
                    <input
                      type="text"
                      className="input-field"
                      style={{ margin: 0, fontSize: 12 }}
                      placeholder="https://..."
                      value={certificateUrl}
                      onChange={(e) => setCertificateUrl(e.target.value)}
                    />
                  </div>
                </div>

                {isCompressingImg && (
                  <div style={{ fontSize: 12, color: 'var(--accent-primary)', fontWeight: 700 }}>
                    ⏳ جاري ضغط وتجهيز صورة الشهادة...
                  </div>
                )}

                {certificateImage && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
                    <img
                      src={certificateImage}
                      alt="معاينة الشهادة"
                      style={{ width: 60, height: 45, objectFit: 'cover', borderRadius: 4, border: '1px solid var(--border-subtle)' }}
                    />
                    <span style={{ fontSize: 11, color: 'var(--success)' }}>✓ تم تجهيز صورة الشهادة بنجاح</span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setCertificateImage('')}
                      style={{ padding: '2px 8px', fontSize: 10, color: 'var(--danger)' }}
                    >
                      إزالة الصورة
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {formError && (
            <div style={{
              marginTop: 12,
              padding: '8px 12px',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(239, 83, 80, 0.12)',
              border: '1px solid rgba(239, 83, 80, 0.4)',
              color: 'var(--danger)',
              fontSize: 12,
              fontWeight: 700
            }}>
              ⚠️ {formError}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
            <button type="button" className="btn" onClick={onClose} disabled={isSaving}>إلغاء</button>
            <button type="submit" className="btn btn-primary" disabled={isCompressingImg || isSaving}>
              {isCompressingImg ? 'جاري تجهيز الصورة...' : isSaving ? 'جاري الحفظ...' : 'حفظ الامتحان وتحليل المراقب'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ================= EDIT EXAM MODAL =================
interface EditExamModalProps {
  isOpen: boolean;
  onClose: () => void;
  exam: ExamRecord | null;
  subjects: Subject[];
  onUpdate: (updatedExam: ExamRecord) => void;
  onDelete: (id: string) => void;
}

export const EditExamModal: React.FC<EditExamModalProps> = ({
  isOpen,
  onClose,
  exam,
  subjects,
  onUpdate,
  onDelete
}) => {
  const [subjId, setSubjId] = useState('');
  const [teacher, setTeacher] = useState('');
  const [topic, setTopic] = useState('');
  const [score, setScore] = useState<number | ''>(0);
  const [total, setTotal] = useState<number | ''>(50);
  const [examType, setExamType] = useState('امتحان شامل');
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');

  // Certificate fields
  const [hasCert, setHasCert] = useState(false);
  const [certificateTitle, setCertificateTitle] = useState('');
  const [certificateUrl, setCertificateUrl] = useState('');
  const [certificateImage, setCertificateImage] = useState<string>('');

  useEffect(() => {
    if (exam) {
      setSubjId(exam.subjId);
      setTeacher(exam.teacher);
      setTopic(exam.topic);
      setScore(exam.score);
      setTotal(exam.total);
      setExamType(exam.examType || 'امتحان شامل');
      setDate(exam.date);
      setNotes(exam.notes || '');

      const certExists = Boolean(exam.certificateImage || exam.certificateUrl || exam.certificateTitle);
      setHasCert(certExists);
      setCertificateTitle(exam.certificateTitle || '');
      setCertificateUrl(exam.certificateUrl || '');
      setCertificateImage(exam.certificateImage || '');
    }
  }, [exam]);

  const [isCompressingImg, setIsCompressingImg] = useState(false);

  if (!isOpen || !exam) return null;

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsCompressingImg(true);
    try {
      const compressed = await compressImageFile(file, 1100, 1100, 0.78);
      setCertificateImage(compressed);
      setHasCert(true);
      setIsCompressingImg(false);
    } catch (err) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setCertificateImage(reader.result);
          setHasCert(true);
        }
        setIsCompressingImg(false);
      };
      reader.onerror = () => {
        setIsCompressingImg(false);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isCompressingImg || score === '' || total === '' || !topic.trim() || Number(total) <= 0) return;

    const numScore = Number(score);
    const numTotal = Number(total);
    const pct = numTotal > 0 ? Math.round((numScore / numTotal) * 100) : 0;

    const finalHasCert = hasCert || Boolean(certificateImage) || Boolean(certificateUrl.trim()) || Boolean(certificateTitle.trim());

    onUpdate({
      ...exam,
      subjId,
      teacher: teacher.trim() || 'أستاذ المادة',
      topic: topic.trim(),
      score: numScore,
      total: numTotal,
      pct,
      examType,
      date: date || getTodayLocalDate(),
      notes: notes.trim(),
      certificateTitle: finalHasCert ? (certificateTitle.trim() || `شهادة تفوق في ${topic.trim()}`) : undefined,
      certificateUrl: finalHasCert && certificateUrl.trim() ? certificateUrl.trim() : undefined,
      certificateImage: finalHasCert && certificateImage ? certificateImage : undefined
    });
    onClose();
  };

  const calculatedPct = score !== '' && total !== '' && Number(total) > 0
    ? Math.round((Number(score) / Number(total)) * 100)
    : 0;

  return (
    <div className="modal-overlay show" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Pencil size={18} style={{ color: 'var(--accent-primary)' }} />
            <span>تعديل بيانات الامتحان والشهادة</span>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onDelete(exam.id);
              onClose();
            }}
            style={{ color: 'var(--danger)', borderColor: 'var(--danger)', fontSize: 11 }}
          >
            <Trash2 size={12} />
            <span>حذف الامتحان</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>المادة الدراسية:</label>
            <select
              className="input-field"
              value={subjId}
              onChange={(e) => setSubjId(e.target.value)}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>المدرس / السنتر:</label>
              <input
                type="text"
                className="input-field"
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
                required
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>نوع الامتحان:</label>
              <select className="input-field" value={examType} onChange={(e) => setExamType(e.target.value)}>
                <option value="امتحان شامل">امتحان شامل</option>
                <option value="امتحان شهر">امتحان شهر</option>
                <option value="كويز حصة">كويز حصة</option>
                <option value="واجب مقيم">واجب مقيم</option>
              </select>
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>موضوع / تفاصيل الامتحان:</label>
            <input
              type="text"
              className="input-field"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, alignItems: 'center' }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>الدرجة المحققة:</label>
              <input
                type="number"
                step="any"
                min={0}
                className="input-field tabular"
                value={score}
                onChange={(e) => setScore(e.target.value === '' ? '' : Number(e.target.value))}
                required
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>الدرجة الكلية:</label>
              <input
                type="number"
                step="any"
                min={1}
                className="input-field tabular"
                value={total}
                onChange={(e) => setTotal(e.target.value === '' ? '' : Number(e.target.value))}
                required
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>النسبة المئوية:</label>
              <div
                className="input-field tabular"
                style={{
                  fontWeight: 800,
                  color: calculatedPct >= 95 ? 'var(--success)' : 'var(--danger)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'var(--bg-primary)'
                }}
              >
                {calculatedPct}% {calculatedPct >= 95 ? 'أوائل' : 'نقص'}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>تاريخ الامتحان:</label>
              <input
                type="date"
                className="input-field tabular"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>الملاحظات:</label>
              <input
                type="text"
                className="input-field"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          {/* Certificate Attachment Section in Edit */}
          <div style={{
            marginTop: 14,
            padding: 12,
            background: hasCert ? 'rgba(245, 158, 11, 0.08)' : 'var(--bg-elevated)',
            border: `1px solid ${hasCert ? 'rgba(245, 158, 11, 0.3)' : 'var(--border-subtle)'}`,
            borderRadius: 'var(--radius-sm)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: hasCert ? 10 : 0 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', margin: 0 }}>
                <input
                  type="checkbox"
                  checked={hasCert}
                  onChange={(e) => setHasCert(e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: 'var(--warning)' }}
                />
                <Award size={16} style={{ color: 'var(--warning)' }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-main)' }}>
                  إرفاق شهادة تقدير / تفوق لهذا الامتحان 🏆
                </span>
              </label>
            </div>

            {hasCert && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
                <div>
                  <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>عنوان الشهادة (اختياري):</label>
                  <input
                    type="text"
                    className="input-field"
                    style={{ margin: 0, fontSize: 12 }}
                    placeholder="مثال: شهادة المركز الأول في كويز الفيزياء الشامل"
                    value={certificateTitle}
                    onChange={(e) => setCertificateTitle(e.target.value)}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>رفع صورة الشهادة من جهازك:</label>
                    <input
                      type="file"
                      accept="image/*"
                      className="input-field"
                      style={{ margin: 0, padding: 4, fontSize: 11 }}
                      onChange={handleImageFile}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>أو رابط الشهادة المباشر:</label>
                    <input
                      type="text"
                      className="input-field"
                      style={{ margin: 0, fontSize: 12 }}
                      placeholder="https://..."
                      value={certificateUrl}
                      onChange={(e) => setCertificateUrl(e.target.value)}
                    />
                  </div>
                </div>

                {certificateImage && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
                    <img
                      src={certificateImage}
                      alt="معاينة الشهادة"
                      style={{ width: 60, height: 45, objectFit: 'cover', borderRadius: 4, border: '1px solid var(--border-subtle)' }}
                    />
                    <span style={{ fontSize: 11, color: 'var(--success)' }}>✓ توجد صورة شهادة مرفقة</span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setCertificateImage('')}
                      style={{ padding: '2px 8px', fontSize: 10, color: 'var(--danger)' }}
                    >
                      إزالة الصورة
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
            <button type="button" className="btn" onClick={onClose}>إلغاء</button>
            <button type="submit" className="btn btn-primary">
              حفظ التعديلات
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ================= EXAM REACTION MODAL =================
interface ExamReactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  exam: ExamRecord | null;
  reactionText: string;
  onSpeak: () => void;
}

export const ExamReactionModal: React.FC<ExamReactionModalProps> = ({
  isOpen,
  onClose,
  exam,
  reactionText,
  onSpeak
}) => {
  if (!isOpen || !exam) return null;
  const examPct = getExamPct(exam);
  const examPending = isPendingExam(exam);
  const isHigh = examPct !== null && examPct >= 95;

  return (
    <div className="modal-overlay show" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
            {isHigh ? (
              <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(16, 185, 129, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--success)' }}>
                <Award size={32} />
              </div>
            ) : (
              <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(239, 83, 80, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger)' }}>
                <AlertTriangle size={32} />
              </div>
            )}
          </div>
          <h3 style={{ fontSize: 20, fontWeight: 800, color: isHigh ? 'var(--success)' : 'var(--danger)', marginTop: 6 }}>
            {isHigh ? 'تقييم مشرف لأوائل الجمهورية!' : 'وقفة محاسبة فورية من المراقب الأكاديمي'}
          </h3>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            {examPending ? (
              <span>الامتحان اتسجل قبل ما الدرجة تطلع — مش هيتحسب في أي متوسط لحد ما تترصد.</span>
            ) : (
              <>
                الدرجة: <strong className="tabular" style={{ color: 'var(--text-main)', fontSize: 16 }}>{exam.score} / {exam.total}</strong> ({formatPct(examPct)})
              </>
            )}
          </div>
        </div>

        <div style={{
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
          padding: 16,
          fontSize: 14,
          lineHeight: 1.8,
          color: 'var(--text-main)',
          whiteSpace: 'pre-wrap'
        }}>
          {reactionText || 'جاري استدعاء تعليق المراقب...'}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
          <button className="btn btn-sm btn-speak" onClick={onSpeak}>
            <Volume2 size={14} />
            <span>استمع لرد المراقب</span>
          </button>
          <button className="btn btn-primary btn-sm" onClick={onClose}>
            فهمت ومستمر في المذاكرة
          </button>
        </div>
      </div>
    </div>
  );
};

// ================= TASK CATEGORY DEFINITIONS =================
const TASK_CATEGORIES: Array<{
  id: NonNullable<WeeklyTask['category']>;
  label: string;
  emoji: string;
  color: string;
  bg: string;
}> = [
  { id: 'manual', label: 'مهمة خاصة / طارئة', emoji: '⚡', color: '#f97316', bg: 'rgba(249, 115, 22, 0.14)' },
  { id: 'study', label: 'مذاكرة وحل شيت', emoji: '📖', color: '#10b981', bg: 'rgba(16, 185, 129, 0.14)' },
  { id: 'platform', label: 'محاضرة للإنجاز', emoji: '💻', color: '#fbbf24', bg: 'rgba(245, 158, 11, 0.14)' },
  { id: 'review', label: 'مراجعة وتثبيت', emoji: '🔄', color: '#14b8a6', bg: 'rgba(20, 184, 166, 0.14)' },
  { id: 'center', label: 'سنتر / درس حضوري', emoji: '🏢', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)' },
  { id: 'exam', label: 'امتحان / كويز', emoji: '🏆', color: '#a78bfa', bg: 'rgba(167, 139, 250, 0.14)' }
];

const TASK_DAY_OPTIONS = [
  { id: 'sat', label: 'السبت' },
  { id: 'sun', label: 'الأحد' },
  { id: 'mon', label: 'الاثنين' },
  { id: 'tue', label: 'الثلاثاء' },
  { id: 'wed', label: 'الأربعاء' },
  { id: 'thu', label: 'الخميس' },
  { id: 'fri', label: 'الجمعة' },
  { id: 'backlog', label: 'المتراكم' }
];

// ================= NEW TASK MODAL =================
interface NewTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  defaultWeekStartKey?: string;
  initialDate?: string;
  onSave: (task: {
    dayId: string;
    date?: string;
    subjId: string;
    text: string;
    priority: WeeklyTask['priority'];
    category?: WeeklyTask['category'];
    teacher?: string;
    time?: string;
    slotIndex?: number;
    isUserAdded?: boolean;
  }) => void;
}

export const NewTaskModal: React.FC<NewTaskModalProps> = ({
  isOpen,
  onClose,
  subjects,
  defaultWeekStartKey,
  initialDate,
  onSave
}) => {
  const [dayId, setDayId] = useState('sat');
  const [date, setDate] = useState<string>(() => toLocalYmd());
  const [subjId, setSubjId] = useState('physics');
  const [category, setCategory] = useState<NonNullable<WeeklyTask['category']>>('manual');
  const [text, setText] = useState('');
  const [teacher, setTeacher] = useState('');
  const [time, setTime] = useState('');
  const [priority, setPriority] = useState<WeeklyTask['priority']>('high');
  const [placeInBottomSlot, setPlaceInBottomSlot] = useState<boolean>(true);

  useEffect(() => {
    if (!isOpen) return;
    const baseDate = initialDate || toLocalYmd();
    setDate(baseDate);
    setDayId(getDayIdFromYmd(baseDate));
    setText('');
    setTeacher('');
    setTime('');
    setCategory('manual');
    setPriority('high');
    setPlaceInBottomSlot(true);
  }, [isOpen, initialDate]);

  if (!isOpen) return null;

  const selectedSubject = subjects.find(s => s.id === subjId);
  const selectedCatObj = TASK_CATEGORIES.find(c => c.id === category);
  const resolvedWeekKey = date
    ? getWeekStartSaturdayKeyFromYmd(date)
    : (defaultWeekStartKey || getWeekStartSaturdayKey());

  const handleDateChange = (nextDate: string) => {
    setDate(nextDate);
    if (nextDate && dayId !== 'backlog') {
      setDayId(getDayIdFromYmd(nextDate));
    } else if (nextDate && dayId === 'backlog') {
      setDayId(getDayIdFromYmd(nextDate));
    }
  };

  const handleDaySelect = (nextDayId: string) => {
    setDayId(nextDayId);
    if (nextDayId === 'backlog') {
      return;
    }
    const weekAnchor = date ? getWeekStartSaturdayKeyFromYmd(date) : (defaultWeekStartKey || getWeekStartSaturdayKey());
    setDate(getYmdForWeekDay(weekAnchor, nextDayId));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSave({
      dayId,
      date: dayId === 'backlog' ? undefined : (date || undefined),
      subjId,
      text: text.trim(),
      priority: category === 'exam' ? 'exam' : category === 'center' ? 'class' : priority,
      category,
      teacher: teacher.trim() || undefined,
      time: time.trim() || undefined,
      slotIndex: placeInBottomSlot ? 9 : undefined,
      isUserAdded: true
    });
    setText('');
    setTeacher('');
    setTime('');
    onClose();
  };

  return (
    <div className="modal-overlay show" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calendar size={18} style={{ color: 'var(--accent-primary)' }} />
            <span>إضافة مهمة جديدة للجدول الأسبوعي</span>
          </div>
          {selectedSubject && selectedCatObj && (
            <span style={{
              fontSize: 11,
              padding: '3px 10px',
              borderRadius: 8,
              background: selectedCatObj.bg,
              color: selectedCatObj.color,
              border: `1px solid ${selectedCatObj.color}40`,
              fontWeight: 700
            }}>
              {selectedCatObj.emoji} {selectedSubject.name}
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Visual Subject Selector */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
              1. اختر المادة الدراسية (ستظهر بلونها واسمها على البوستر):
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
              {subjects.map((s) => {
                const active = subjId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSubjId(s.id)}
                    style={{
                      padding: '8px 6px',
                      borderRadius: 10,
                      border: `2px solid ${active ? s.color : 'var(--border-subtle)'}`,
                      background: active ? `${s.color}22` : 'var(--bg-elevated)',
                      color: active ? s.color : 'var(--text-main)',
                      fontWeight: active ? 800 : 600,
                      fontSize: 12,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 4
                    }}
                  >
                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: s.color }} />
                    <span>{s.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visual Category Selector */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
              2. تصنيف المهمة (يظهر كشارة مميزة على الجدول):
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {TASK_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    style={{
                      padding: '8px 6px',
                      borderRadius: 8,
                      border: `1.5px solid ${active ? cat.color : 'var(--border-subtle)'}`,
                      background: active ? cat.bg : 'var(--bg-elevated)',
                      color: active ? cat.color : 'var(--text-muted)',
                      fontWeight: active ? 800 : 600,
                      fontSize: 11,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5
                    }}
                  >
                    <span>{cat.emoji}</span>
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Day Chips + Exact Date YYYY-MM-DD */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
              3. التاريخ الدقيق واليوم المستهدف (يمكن الإضافة لأي أسبوع قادم أو سابق):
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '190px 1fr', gap: 10, alignItems: 'center', marginBottom: 8 }}>
              <input
                type="date"
                className="input-field tabular"
                value={dayId === 'backlog' ? '' : date}
                disabled={dayId === 'backlog'}
                onChange={(e) => handleDateChange(e.target.value)}
                style={{ margin: 0, fontSize: 12.5, fontWeight: 700 }}
              />
              <div className="tabular" style={{ fontSize: 11.5, color: 'var(--accent-primary)', fontWeight: 700 }}>
                {dayId === 'backlog'
                  ? 'سيتم الحفظ في قائمة المتراكم لإدارتها لاحقاً'
                  : `أسبوع السبت ${formatYmdShort(resolvedWeekKey)}`}
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {TASK_DAY_OPTIONS.map((d) => {
                const active = dayId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleDaySelect(d.id)}
                    className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
                    style={{ fontSize: 11, padding: '4px 10px' }}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Task Text */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
              4. عنوان وتفاصيل المهمة:
            </label>
            <input
              type="text"
              className="input-field"
              placeholder="مثال: حل شيت الفيزياء على كمية التحرك أو مراجعة Unit 3"
              value={text}
              onChange={(e) => setText(e.target.value)}
              required
              style={{ margin: 0 }}
            />
          </div>

          {/* Priority + Optional Details */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>الأولوية:</label>
              <select className="input-field" value={priority} onChange={(e) => setPriority(e.target.value as any)} style={{ margin: 0, fontSize: 12 }}>
                <option value="urgent">عاجل جداً 🚨</option>
                <option value="high">هام ومطلوب ⭐</option>
                <option value="normal">عادي</option>
                <option value="exam">امتحان / كويز 🏆</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>المدرس (اختياري):</label>
              <input
                type="text"
                className="input-field"
                placeholder="مثال: أ. عبد المعبود"
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
                style={{ margin: 0, fontSize: 12 }}
              />
            </div>
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>الموعد (اختياري):</label>
              <input
                type="text"
                className="input-field"
                placeholder="مثال: 6:00 مساءً"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                style={{ margin: 0, fontSize: 12 }}
              />
            </div>
          </div>

          {/* Placement option: Bottom dedicated manual slot vs auto slot */}
          {dayId !== 'backlog' && (
            <label style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 12px',
              borderRadius: 8,
              background: 'rgba(249, 115, 22, 0.08)',
              border: '1px solid rgba(249, 115, 22, 0.25)',
              cursor: 'pointer',
              fontSize: 12
            }}>
              <input
                type="checkbox"
                checked={placeInBottomSlot}
                onChange={(e) => setPlaceInBottomSlot(e.target.checked)}
                style={{ width: 16, height: 16, accentColor: '#f97316' }}
              />
              <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                وضع المهمة في الخانة الأخيرة أسفل البوستر (أو أول خانة متاحة حتى 15) ⚡
              </span>
            </label>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
            <button type="button" className="btn" onClick={onClose}>إلغاء</button>
            <button type="submit" className="btn btn-primary">
              حفظ وإظهار على الجدول ✓
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ================= EDIT TASK MODAL =================
interface EditTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: WeeklyTask | null;
  subjects: Subject[];
  onUpdate: (updatedTask: WeeklyTask) => void;
  onDelete: (taskId: string | number) => void;
}

export const EditTaskModal: React.FC<EditTaskModalProps> = ({
  isOpen,
  onClose,
  task,
  subjects,
  onUpdate,
  onDelete
}) => {
  const [dayId, setDayId] = useState('sat');
  const [date, setDate] = useState('');
  const [subjId, setSubjId] = useState('arabic');
  const [category, setCategory] = useState<NonNullable<WeeklyTask['category']>>('study');
  const [text, setText] = useState('');
  const [teacher, setTeacher] = useState('');
  const [time, setTime] = useState('');
  const [priority, setPriority] = useState<WeeklyTask['priority']>('normal');

  useEffect(() => {
    if (task) {
      setDayId(task.dayId);
      setDate(task.dayId === 'backlog' ? '' : (task.date || getYmdForWeekDay(getWeekStartSaturdayKey(), task.dayId)));
      setSubjId(task.subjId);
      setCategory(task.category || 'study');
      setText(task.text);
      setTeacher(task.teacher || '');
      setTime(task.time || '');
      setPriority(task.priority || 'normal');
    }
  }, [task]);

  if (!isOpen || !task) return null;

  const handleDateChange = (nextDate: string) => {
    setDate(nextDate);
    if (nextDate) {
      setDayId(getDayIdFromYmd(nextDate));
    }
  };

  const handleDayDropdownChange = (nextDayId: string) => {
    setDayId(nextDayId);
    if (nextDayId === 'backlog') {
      setDate('');
    } else {
      const weekAnchor = date ? getWeekStartSaturdayKeyFromYmd(date) : getWeekStartSaturdayKey();
      setDate(getYmdForWeekDay(weekAnchor, nextDayId));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;

    onUpdate({
      ...task,
      dayId,
      date: dayId === 'backlog' ? undefined : (date || undefined),
      subjId,
      category,
      text: text.trim(),
      teacher: teacher.trim() || undefined,
      time: time.trim() || undefined,
      priority
    });
    onClose();
  };

  return (
    <div className="modal-overlay show" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Pencil size={18} style={{ color: 'var(--accent-primary)' }} />
            <span>تعديل بيانات وتاريخ وتصنيف المهمة</span>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onDelete(task.id);
              onClose();
            }}
            style={{ color: 'var(--danger)', borderColor: 'var(--danger)', fontSize: 11 }}
          >
            <Trash2 size={12} />
            <span>حذف</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Visual Subject Selector */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
              المادة الدراسية:
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
              {subjects.map((s) => {
                const active = subjId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSubjId(s.id)}
                    style={{
                      padding: '8px 6px',
                      borderRadius: 10,
                      border: `2px solid ${active ? s.color : 'var(--border-subtle)'}`,
                      background: active ? `${s.color}22` : 'var(--bg-elevated)',
                      color: active ? s.color : 'var(--text-main)',
                      fontWeight: active ? 800 : 600,
                      fontSize: 12,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 4
                    }}
                  >
                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: s.color }} />
                    <span>{s.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visual Category Selector */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
              تصنيف المهمة:
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {TASK_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    style={{
                      padding: '8px 6px',
                      borderRadius: 8,
                      border: `1.5px solid ${active ? cat.color : 'var(--border-subtle)'}`,
                      background: active ? cat.bg : 'var(--bg-elevated)',
                      color: active ? cat.color : 'var(--text-muted)',
                      fontWeight: active ? 800 : 600,
                      fontSize: 11,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5
                    }}
                  >
                    <span>{cat.emoji}</span>
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>التاريخ (YYYY-MM-DD):</label>
              <input
                type="date"
                className="input-field tabular"
                value={dayId === 'backlog' ? '' : date}
                disabled={dayId === 'backlog'}
                onChange={(e) => handleDateChange(e.target.value)}
                style={{ margin: 0, fontSize: 12 }}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>اليوم المستهدف:</label>
              <select className="input-field" value={dayId} onChange={(e) => handleDayDropdownChange(e.target.value)} style={{ margin: 0 }}>
                {TASK_DAY_OPTIONS.map(d => (
                  <option key={d.id} value={d.id}>{d.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>مستوى الأولوية:</label>
              <select className="input-field" value={priority} onChange={(e) => setPriority(e.target.value as any)} style={{ margin: 0 }}>
                <option value="normal">عادي</option>
                <option value="high">هام ومطلوب</option>
                <option value="urgent">عاجل جداً 🚨</option>
                <option value="class">موعد حصة / سنتر</option>
                <option value="exam">امتحان أو كويز</option>
              </select>
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>نص المهمة:</label>
            <input
              type="text"
              className="input-field"
              value={text}
              onChange={(e) => setText(e.target.value)}
              required
              style={{ margin: 0 }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>المدرس:</label>
              <input
                type="text"
                className="input-field"
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
                style={{ margin: 0, fontSize: 12 }}
              />
            </div>
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>الموعد:</label>
              <input
                type="text"
                className="input-field"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                style={{ margin: 0, fontSize: 12 }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
            <button type="button" className="btn" onClick={onClose}>إلغاء</button>
            <button type="submit" className="btn btn-primary">حفظ التعديلات</button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ================= NEW LECTURE MODAL =================
interface NewLectureModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  onSave: (lecture: Omit<Lecture, 'id' | 'isDone'>) => void;
}

export const LECTURE_AUTOMATION_PRESETS = [
  {
    key: 'english',
    label: 'إنجليزي (أ. أيمن عبد العاطي - سنتر السبت والثلاثاء 7:00 م)',
    subjId: 'english',
    teacher: 'أ. أيمن عبد العاطي (سنتر)',
    dueDay: 'السبت والثلاثاء (الساعة 7:00 مساءً - سنتر)',
    tag: 'سنتر',
    type: 'center'
  },
  {
    key: 'arabic_center',
    label: 'عربي سنتر (أ. تقوى مرزوق - سنتر السبت والثلاثاء 4:00 ع)',
    subjId: 'arabic',
    teacher: 'أ. تقوى مرزوق (سنتر)',
    dueDay: 'السبت والثلاثاء (الساعة 4:00 مساءً - سنتر)',
    tag: 'سنتر',
    type: 'center'
  },
  {
    key: 'history',
    label: 'تاريخ (أ. أحمد سمير - سنتر الإثنين والخميس 1:00 ظ)',
    subjId: 'history',
    teacher: 'أ. أحمد سمير (سنتر)',
    dueDay: 'الإثنين والخميس (الساعة 1:00 ظهراً - سنتر)',
    tag: 'سنتر',
    type: 'center'
  },
  {
    key: 'physics',
    label: 'فيزياء (أ. محمد عبد المعبود - منصة الأحد والأربعاء)',
    subjId: 'physics',
    teacher: 'أ. محمد عبد المعبود (منصة)',
    dueDay: 'الأحد والأربعاء',
    tag: 'منصة',
    type: 'platform'
  },
  {
    key: 'arabic_platform',
    label: 'عربي منصة (أ. محمد صلاح - منصة السبت والثلاثاء)',
    subjId: 'arabic',
    teacher: 'أ. محمد صلاح (منصة)',
    dueDay: 'السبت والثلاثاء',
    tag: 'منصة',
    type: 'platform'
  }
];

interface LecturePartsEditorProps {
  parts: LecturePart[];
  onChange: (next: LecturePart[]) => void;
  hasHomework?: boolean;
  homeworkDone?: boolean;
  onToggleHomeworkDone?: (done: boolean) => void;
  homeworkLabel?: string;
}

const sanitizeLectureParts = (parts: LecturePart[]): LecturePart[] =>
  parts
    .filter((p) => !isHomeworkPartItem(p))
    .map((p, pIdx) => {
      const subs = (Array.isArray(p.subParts) ? p.subParts : [])
        .filter((s) => !isHomeworkPartItem(s) && (s.title.trim() || (Number(s.durationMinutes) || 0) > 0))
        .map((s, sIdx) => ({
          id: s.id || `sub_${Date.now()}_${pIdx}_${sIdx}`,
          title: s.title.trim() || `جزء فرعي ${sIdx + 1}`,
          durationMinutes: Math.max(1, Number(s.durationMinutes) || 15),
          isDone: Boolean(s.isDone)
        }));
      const partDuration = subs.length > 0
        ? subs.reduce((acc, s) => acc + s.durationMinutes, 0)
        : Math.max(1, Number(p.durationMinutes) || 20);
      return {
        id: p.id || `part_${Date.now()}_${pIdx}`,
        title: p.title.trim() || `الجزء ${pIdx + 1}`,
        durationMinutes: partDuration,
        isDone: subs.length > 0 ? subs.every((s) => s.isDone) : Boolean(p.isDone),
        ...(subs.length > 0 ? { subParts: subs } : {})
      };
    });

const LecturePartsEditor: React.FC<LecturePartsEditorProps> = ({
  parts,
  onChange,
  hasHomework = false,
  homeworkDone = false,
  onToggleHomeworkDone,
  homeworkLabel
}) => {
  const videoParts = parts.filter((p) => !isHomeworkPartItem(p));
  const totals = getLecturePartsTotals(videoParts);

  const handleAddPart = () => {
    const idx = videoParts.length + 1;
    onChange([
      ...videoParts,
      {
        id: `part_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        title: `الجزء ${idx}`,
        durationMinutes: 30,
        isDone: false,
        subParts: []
      }
    ]);
  };

  const handleUpdatePart = (partId: string, patch: Partial<LecturePart>) => {
    onChange(videoParts.map((p) => (p.id === partId ? { ...p, ...patch } : p)));
  };

  const handleDeletePart = (partId: string) => {
    onChange(videoParts.filter((p) => p.id !== partId));
  };

  const handleAddSubPart = (partId: string) => {
    onChange(
      videoParts.map((p) => {
        if (p.id !== partId) return p;
        const subs = (Array.isArray(p.subParts) ? p.subParts : []).filter((s) => !isHomeworkPartItem(s));
        const newSub: LectureSubPart = {
          id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          title: `تقسيمة ${subs.length + 1}`,
          durationMinutes: 15,
          isDone: Boolean(p.isDone)
        };
        return { ...p, subParts: [...subs, newSub] };
      })
    );
  };

  const handleUpdateSubPart = (partId: string, subId: string, patch: Partial<LectureSubPart>) => {
    onChange(
      videoParts.map((p) => {
        if (p.id !== partId) return p;
        const subs = (Array.isArray(p.subParts) ? p.subParts : [])
          .filter((s) => !isHomeworkPartItem(s))
          .map((s) => (s.id === subId ? { ...s, ...patch } : s));
        return { ...p, subParts: subs };
      })
    );
  };

  const handleDeleteSubPart = (partId: string, subId: string) => {
    onChange(
      videoParts.map((p) => {
        if (p.id !== partId) return p;
        const subs = (Array.isArray(p.subParts) ? p.subParts : [])
          .filter((s) => !isHomeworkPartItem(s) && s.id !== subId);
        return { ...p, subParts: subs };
      })
    );
  };

  return (
    <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
        <div>
          <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--accent-primary)' }}>
            تقسيم المحاضرة إلى أجزاء وأجزاء فرعية (منصات أ. عبد المعبود و أ. صلاح):
          </div>
          {videoParts.length > 0 && (
            <div className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
              إجمالي وقت الأجزاء: <strong style={{ color: 'var(--text-main)' }}>{totals.totalMins} دقيقة</strong> ({(totals.totalMins / 60).toFixed(1)} ساعة) · يُعتمد تلقائياً كمدة المحاضرة
            </div>
          )}
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={handleAddPart}
          style={{ fontSize: 11, padding: '4px 10px', borderColor: 'var(--accent-primary)', color: 'var(--accent-primary)', whiteSpace: 'nowrap' }}
        >
          + إضافة جزء
        </button>
      </div>

      {videoParts.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 240, overflowY: 'auto', paddingLeft: 2 }}>
          {videoParts.map((part, pIdx) => {
            const pMeta = getLecturePartDuration(part);
            const subs = (Array.isArray(part.subParts) ? part.subParts : []).filter((s) => !isHomeworkPartItem(s));
            const isLastPart = pIdx === videoParts.length - 1;
            return (
              <div
                key={part.id}
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(part.isDone)}
                    onChange={(e) => {
                      const nextDone = e.target.checked;
                      handleUpdatePart(part.id, {
                        isDone: nextDone,
                        subParts: subs.map((s) => ({ ...s, isDone: nextDone }))
                      });
                    }}
                    title="تم إنجاز الجزء"
                    style={{ width: 14, height: 14, accentColor: 'var(--accent-primary)', flexShrink: 0 }}
                  />
                  <input
                    type="text"
                    className="input-field"
                    placeholder={`اسم الجزء ${pIdx + 1}...`}
                    value={part.title}
                    onChange={(e) => handleUpdatePart(part.id, { title: e.target.value })}
                    style={{ flex: '1 1 150px', margin: 0, fontSize: 12, padding: '5px 8px' }}
                  />
                  {subs.length > 0 ? (
                    <span
                      className="tabular"
                      title="يُحسب تلقائياً من مجموع الأجزاء الفرعية"
                      style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-secondary)', padding: '0 6px', whiteSpace: 'nowrap' }}
                    >
                      = {pMeta.totalMins} د
                    </span>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <input
                        type="number"
                        min={1}
                        max={480}
                        className="input-field tabular"
                        value={part.durationMinutes}
                        onChange={(e) => handleUpdatePart(part.id, { durationMinutes: Math.max(0, Number(e.target.value) || 0) })}
                        style={{ width: 64, margin: 0, fontSize: 12, padding: '5px 6px', textAlign: 'center' }}
                      />
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>د</span>
                    </div>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => handleAddSubPart(part.id)}
                    style={{ fontSize: 10.5, padding: '3px 7px', color: 'var(--accent-secondary)', whiteSpace: 'nowrap' }}
                    title="إضافة جزء فرعي داخل هذا الجزء"
                  >
                    + جزء فرعي
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => handleDeletePart(part.id)}
                    style={{ padding: '4px 6px', color: 'var(--danger)' }}
                    title="حذف الجزء"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>

                {/* Nested Sub-parts (+ automatic 'الواجب' zero-time checkable sub-item when hasHomework is enabled) */}
                {(subs.length > 0 || (isLastPart && hasHomework)) && (
                  <div
                    style={{
                      marginRight: 16,
                      paddingRight: 10,
                      borderRight: '2px solid var(--accent-secondary)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5
                    }}
                  >
                    {subs.map((sub, sIdx) => (
                      <div key={sub.id} style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(sub.isDone)}
                          onChange={(e) => handleUpdateSubPart(part.id, sub.id, { isDone: e.target.checked })}
                          style={{ width: 13, height: 13, accentColor: 'var(--accent-secondary)', flexShrink: 0 }}
                        />
                        <input
                          type="text"
                          className="input-field"
                          placeholder={`جزء فرعي ${sIdx + 1}...`}
                          value={sub.title}
                          onChange={(e) => handleUpdateSubPart(part.id, sub.id, { title: e.target.value })}
                          style={{ flex: '1 1 130px', margin: 0, fontSize: 11.5, padding: '4px 8px' }}
                        />
                        <input
                          type="number"
                          min={1}
                          max={480}
                          className="input-field tabular"
                          value={sub.durationMinutes}
                          onChange={(e) => handleUpdateSubPart(part.id, sub.id, { durationMinutes: Math.max(0, Number(e.target.value) || 0) })}
                          style={{ width: 58, margin: 0, fontSize: 11.5, padding: '4px 6px', textAlign: 'center' }}
                        />
                        <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>د</span>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => handleDeleteSubPart(part.id, sub.id)}
                          style={{ padding: '3px 5px', color: 'var(--danger)' }}
                          title="حذف الجزء الفرعي"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    ))}

                    {isLastPart && hasHomework && (
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: '4px 8px',
                          borderRadius: 6,
                          background: 'rgba(56, 189, 248, 0.08)',
                          border: '1px dashed rgba(56, 189, 248, 0.35)',
                          cursor: onToggleHomeworkDone ? 'pointer' : 'default',
                          fontSize: 11.5
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <input
                            type="checkbox"
                            checked={Boolean(homeworkDone)}
                            onChange={(e) => onToggleHomeworkDone?.(e.target.checked)}
                            disabled={!onToggleHomeworkDone}
                            style={{ width: 13, height: 13, accentColor: 'var(--accent-secondary)', flexShrink: 0 }}
                          />
                          <strong style={{ color: homeworkDone ? 'var(--text-faint)' : 'var(--text-main)', textDecoration: homeworkDone ? 'line-through' : 'none' }}>
                            الواجب {homeworkLabel ? `(${homeworkLabel})` : ''}
                          </strong>
                        </span>
                        <span style={{ fontSize: 10.5, color: 'var(--accent-secondary)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                          بدون وقت · تلقائي
                        </span>
                      </label>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const NewLectureModal: React.FC<NewLectureModalProps> = ({ isOpen, onClose, subjects, onSave }) => {
  const [selectedPreset, setSelectedPreset] = useState<string>('physics');
  const [code, setCode] = useState('المحاضرة (01)');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [dueDay, setDueDay] = useState('الأحد والأربعاء');
  const [subjId, setSubjId] = useState('physics');
  const [packageName, setPackageName] = useState('باقة الفيزياء (أ. محمد عبد المعبود)');
  const [tag, setTag] = useState('منصة');
  const [durationMinutes, setDurationMinutes] = useState('90');
  const [parts, setParts] = useState<LecturePart[]>([]);
  const [hasHomework, setHasHomework] = useState(true);
  const [homeworkUnit, setHomeworkUnit] = useState<'pages' | 'questions'>('pages');
  const [homeworkAmount, setHomeworkAmount] = useState('10');
  const [autoFilledNotice, setAutoFilledNotice] = useState<string>('تم تطبيق قاعدة الأتمتة للفيزياء (أ. محمد عبد المعبود)');

  useEffect(() => {
    if (!isOpen) return;
    setTitle('');
    setDetails('');
    setDurationMinutes('90');
    setParts([]);
    setHasHomework(true);
    setHomeworkUnit('pages');
    setHomeworkAmount('10');
  }, [isOpen]);

  if (!isOpen) return null;

  const currentTrackHint =
    selectedPreset === 'arabic_platform'
      ? 'arabic_salah'
      : selectedPreset === 'arabic_center'
      ? 'arabic_taqwa'
      : selectedPreset;

  const isPlatform = isPlatformLecture({
    subjId,
    packageName,
    tag,
    type: tag === 'سنتر' ? 'center' : 'platform',
    trackKey: currentTrackHint
  });

  const partsTotals = getLecturePartsTotals(parts);
  const hasDefinedParts = isPlatform && parts.length > 0;
  const effectivePlatformDuration = hasDefinedParts
    ? Math.max(1, partsTotals.totalMins)
    : Math.max(5, Number(durationMinutes) || 90);

  const handleApplyPreset = (key: string) => {
    setSelectedPreset(key);
    const preset = LECTURE_AUTOMATION_PRESETS.find(p => p.key === key);
    if (preset) {
      setSubjId(preset.subjId);
      setPackageName(preset.teacher);
      setDueDay(preset.dueDay);
      setTag(preset.tag);
      setAutoFilledNotice(`تم التعرف التلقائي: ${preset.teacher} | ${preset.dueDay}`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const resolvedTrackKey =
      selectedPreset === 'arabic_platform'
        ? 'arabic_salah'
        : selectedPreset === 'arabic_center'
        ? 'arabic_taqwa'
        : getLectureTrack({
            id: 'new',
            subjId,
            code,
            title: title.trim(),
            details: details.trim(),
            dueDay,
            packageName,
            tag,
            type: isPlatform ? 'platform' : 'center',
            isDone: false
          }).id;
    const cleanedParts = isPlatform && parts.length > 0 ? sanitizeLectureParts(parts) : undefined;
    const finalDuration = isPlatform
      ? (cleanedParts && cleanedParts.length > 0 ? getLecturePartsTotals(cleanedParts).totalMins : Math.max(5, Number(durationMinutes) || 90))
      : 0;

    const prepared = syncHomeworkPartOnLecture({
      id: 'new',
      isDone: false,
      code,
      title: title.trim(),
      details: details.trim(),
      dueDay,
      subjId,
      packageName,
      tag: isPlatform ? 'منصة' : 'سنتر',
      type: isPlatform ? 'platform' : 'center',
      trackKey: resolvedTrackKey,
      durationMinutes: finalDuration,
      ...(cleanedParts && cleanedParts.length > 0 ? { parts: cleanedParts } : {}),
      hasHomework,
      homeworkDone: false,
      homeworkUnit,
      homeworkAmount: hasHomework ? Math.max(1, Number(homeworkAmount) || 1) : 0,
      homeworkMinutes: 0
    });

    onSave({
      code: prepared.code,
      title: prepared.title,
      details: prepared.details,
      dueDay: prepared.dueDay,
      subjId: prepared.subjId,
      packageName: prepared.packageName,
      tag: prepared.tag,
      type: prepared.type,
      trackKey: prepared.trackKey,
      durationMinutes: prepared.durationMinutes,
      ...(prepared.parts && prepared.parts.length > 0 ? { parts: prepared.parts } : {}),
      hasHomework: prepared.hasHomework,
      homeworkDone: prepared.homeworkDone,
      homeworkUnit: prepared.homeworkUnit,
      homeworkAmount: prepared.homeworkAmount,
      homeworkMinutes: 0
    });
    onClose();
  };

  return (
    <div className="modal-overlay show" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
        <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <BookOpen size={18} style={{ color: 'var(--accent-primary)' }} />
          <span>إضافة محاضرة منصة أو سنتر (أتمتة ذكية)</span>
        </div>
        <form onSubmit={handleSubmit}>
          {/* Smart Automation Rule Picker */}
          <div style={{ marginBottom: 14, padding: 12, borderRadius: 10, background: 'rgba(86, 194, 166, 0.08)', border: '1px solid rgba(86, 194, 166, 0.25)' }}>
            <label style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent-primary)', display: 'block', marginBottom: 6 }}>
              ⚡ اختيار القاعدة الذكية للأتمتة التلقائية:
            </label>
            <select
              className="input-field"
              value={selectedPreset}
              onChange={(e) => handleApplyPreset(e.target.value)}
              style={{ fontWeight: 700, margin: 0 }}
            >
              {LECTURE_AUTOMATION_PRESETS.map(p => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
            {autoFilledNotice && (
              <div style={{ fontSize: 11, color: 'var(--accent-secondary)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                <Sparkles size={13} />
                <span>{autoFilledNotice}</span>
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>المادة المقترنة:</label>
              <select className="input-field" value={subjId} onChange={(e) => setSubjId(e.target.value)}>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>كود المحاضرة:</label>
              <input type="text" className="input-field" value={code} onChange={(e) => setCode(e.target.value)} required />
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>عنوان المحاضرة:</label>
            <input
              type="text"
              className="input-field"
              placeholder="مثال: كمية التحرك والدفع وقوانين الحركة"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>التفاصيل والمحاور:</label>
            <textarea
              className="input-field"
              rows={2}
              placeholder="ملخص محتوى المحاضرة..."
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>مواعيد التنزيل / الحضور (تلقائي):</label>
              <input type="text" className="input-field" value={dueDay} onChange={(e) => setDueDay(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>المدرس / الباقة (تلقائي):</label>
              <input type="text" className="input-field" value={packageName} onChange={(e) => setPackageName(e.target.value)} />
            </div>
          </div>

          {/* Lecture Duration (Platform Only) & Homework (Pages or Questions) */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              padding: 12,
              borderRadius: 10,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              marginTop: 6
            }}
          >
            {isPlatform ? (
              <>
                <div>
                  <label style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-primary)', display: 'block', marginBottom: 4 }}>
                    مدة محاضرة المنصة (بالدقائق — أ. محمد صلاح / أ. عبد المعبود):
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={600}
                    step={5}
                    className="input-field tabular"
                    disabled={hasDefinedParts}
                    value={hasDefinedParts ? String(effectivePlatformDuration) : durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    style={{ margin: 0, opacity: hasDefinedParts ? 0.75 : 1 }}
                  />
                </div>
                <LecturePartsEditor
                  parts={parts}
                  onChange={setParts}
                  hasHomework={hasHomework}
                  homeworkDone={false}
                  homeworkLabel={
                    hasHomework && Number(homeworkAmount) > 0
                      ? `${Number(homeworkAmount)} ${homeworkUnit === 'questions' ? 'سؤال' : 'صفحة'}`
                      : undefined
                  }
                />
              </>
            ) : (
              <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700, padding: '4px 0' }}>
                حصة سنتر حضوري — لا يوجد وقت فيديو للمحاضرة (الوقت والأجزاء لمنصتي أ. محمد صلاح و أ. عبد المعبود فقط)
              </div>
            )}

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 8 }}>
              <label style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-secondary)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: hasHomework ? 8 : 0, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={hasHomework}
                  onChange={(e) => setHasHomework(e.target.checked)}
                  style={{ width: 15, height: 15, accentColor: 'var(--accent-secondary)' }}
                />
                <span>يوجد واجب / شيت للدرس؟</span>
              </label>

              {hasHomework && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                      قياس الواجب بـ:
                    </label>
                    <select
                      className="input-field"
                      value={homeworkUnit}
                      onChange={(e) => setHomeworkUnit(e.target.value === 'questions' ? 'questions' : 'pages')}
                      style={{ margin: 0, fontSize: 12 }}
                    >
                      <option value="pages">عدد الصفحات</option>
                      <option value="questions">عدد الأسئلة</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                      {homeworkUnit === 'questions' ? 'عدد الأسئلة:' : 'عدد الصفحات:'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={2000}
                      className="input-field tabular"
                      placeholder={homeworkUnit === 'questions' ? 'مثال: 40 سؤال' : 'مثال: 10 صفحات'}
                      value={homeworkAmount}
                      onChange={(e) => setHomeworkAmount(e.target.value)}
                      style={{ margin: 0 }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
            <button type="button" className="btn" onClick={onClose}>إلغاء</button>
            <button type="submit" className="btn btn-primary">إضافة المحاضرة وحفظها</button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ================= EDIT LECTURE MODAL =================
interface EditLectureModalProps {
  isOpen: boolean;
  onClose: () => void;
  lecture: Lecture | null;
  allLectures?: Lecture[];
  subjects: Subject[];
  onUpdate: (updatedLecture: Lecture, desiredTrackOrder?: number) => void;
  onDelete: (id: string) => void;
}

export const EditLectureModal: React.FC<EditLectureModalProps> = ({
  isOpen,
  onClose,
  lecture,
  allLectures = [],
  subjects,
  onUpdate,
  onDelete
}) => {
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [dueDay, setDueDay] = useState('');
  const [subjId, setSubjId] = useState('');
  const [packageName, setPackageName] = useState('');
  const [tag, setTag] = useState('');
  const [trackKey, setTrackKey] = useState('');
  const [trackOrder, setTrackOrder] = useState<number>(1);
  const [totalInTrack, setTotalInTrack] = useState<number>(1);
  const [isDone, setIsDone] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState('90');
  const [parts, setParts] = useState<LecturePart[]>([]);
  const [hasHomework, setHasHomework] = useState(true);
  const [homeworkDone, setHomeworkDone] = useState(false);
  const [homeworkUnit, setHomeworkUnit] = useState<'pages' | 'questions'>('pages');
  const [homeworkAmount, setHomeworkAmount] = useState('10');

  useEffect(() => {
    if (lecture) {
      setCode(lecture.code);
      setTitle(lecture.title);
      setDetails(lecture.details || '');
      setDueDay(lecture.dueDay || '');
      setSubjId(lecture.subjId);
      setPackageName(lecture.packageName || '');
      setTag(lecture.tag || '');
      setIsDone(lecture.isDone);
      setDurationMinutes(String(lecture.durationMinutes && lecture.durationMinutes > 0 ? lecture.durationMinutes : 90));
      setParts(
        Array.isArray(lecture.parts)
          ? lecture.parts
              .filter((p) => !isHomeworkPartItem(p))
              .map((p) => ({
                ...p,
                subParts: Array.isArray(p.subParts)
                  ? p.subParts.filter((s) => !isHomeworkPartItem(s)).map((s) => ({ ...s }))
                  : []
              }))
          : []
      );
      const hwEnabled = lecture.hasHomework !== undefined
        ? lecture.hasHomework
        : (lecture.homeworkAmount ?? 0) > 0 || (lecture.homeworkMinutes ?? 0) > 0;
      setHasHomework(hwEnabled);
      setHomeworkDone(hwEnabled ? isLectureHomeworkDone(lecture) : false);
      setHomeworkUnit(lecture.homeworkUnit === 'questions' ? 'questions' : 'pages');
      setHomeworkAmount(String(lecture.homeworkAmount && lecture.homeworkAmount > 0 ? lecture.homeworkAmount : 10));

      const resolvedTrack = getLectureTrack(lecture);
      setTrackKey(resolvedTrack.id);

      const rankInfo = getLectureRankInTrack(allLectures, lecture.id);
      if (rankInfo) {
        setTrackOrder(rankInfo.rank);
        setTotalInTrack(rankInfo.totalInTrack);
      } else {
        const sameTrackCount = allLectures.filter((l) => getLectureTrack(l).id === resolvedTrack.id).length;
        setTrackOrder(1);
        setTotalInTrack(Math.max(1, sameTrackCount));
      }
    }
  }, [lecture, allLectures]);

  if (!isOpen || !lecture) return null;

  const isPlatform = isPlatformLecture({
    ...lecture,
    subjId,
    packageName,
    tag,
    trackKey,
    type: tag === 'سنتر' ? 'center' : 'platform'
  });

  const partsTotals = getLecturePartsTotals(parts);
  const hasDefinedParts = isPlatform && parts.length > 0;
  const effectivePlatformDuration = hasDefinedParts
    ? Math.max(1, partsTotals.totalMins)
    : Math.max(5, Number(durationMinutes) || 90);

  const availableTracksForSubj = LECTURE_TRACKS.filter((t) =>
    subjId === 'arabic' ? t.subjId === 'arabic' : t.subjId === subjId || t.id === trackKey
  );

  const handleTrackChange = (nextTrackId: string) => {
    setTrackKey(nextTrackId);
    const matching = allLectures.filter((l) => getLectureTrack(l).id === nextTrackId);
    setTotalInTrack(Math.max(1, matching.length + (getLectureTrack(lecture).id === nextTrackId ? 0 : 1)));
    const preset = LECTURE_TRACKS.find((t) => t.id === nextTrackId);
    if (preset) {
      setSubjId(preset.subjId);
      if (nextTrackId === 'arabic_salah') {
        setTag('منصة');
        if (!packageName || packageName.includes('تقوى')) setPackageName('أ. محمد صلاح (منصة)');
      } else if (nextTrackId === 'arabic_taqwa') {
        setTag('سنتر');
        if (!packageName || packageName.includes('صلاح')) setPackageName('أ. تقوى مرزوق (سنتر)');
      } else if (nextTrackId === 'history' || nextTrackId === 'english') {
        setTag('سنتر');
      } else if (nextTrackId === 'physics') {
        setTag('منصة');
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const cleanedParts = isPlatform && parts.length > 0 ? sanitizeLectureParts(parts) : undefined;
    const finalDuration = isPlatform
      ? (cleanedParts && cleanedParts.length > 0 ? getLecturePartsTotals(cleanedParts).totalMins : Math.max(5, Number(durationMinutes) || 90))
      : 0;

    const updatedLecture = syncHomeworkPartOnLecture({
      ...lecture,
      code,
      title: title.trim(),
      details: details.trim(),
      dueDay,
      subjId,
      packageName,
      tag: isPlatform ? 'منصة' : 'سنتر',
      type: isPlatform ? 'platform' : 'center',
      trackKey: trackKey || getLectureTrack({ ...lecture, subjId, packageName, tag }).id,
      durationMinutes: finalDuration,
      parts: cleanedParts,
      hasHomework,
      homeworkDone: hasHomework ? Boolean(isDone || homeworkDone) : false,
      homeworkUnit,
      homeworkAmount: hasHomework ? Math.max(1, Number(homeworkAmount) || 1) : 0,
      homeworkMinutes: 0,
      isDone
    });

    onUpdate(updatedLecture, Math.max(1, Number(trackOrder) || 1));
    onClose();
  };

  return (
    <div className="modal-overlay show" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
        <div className="modal-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Pencil size={18} style={{ color: 'var(--accent-primary)' }} />
            <span>تعديل المحاضرة وترتيبها في المسار</span>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onDelete(lecture.id);
              onClose();
            }}
            style={{ color: 'var(--danger)', borderColor: 'var(--danger)', fontSize: 11 }}
          >
            <Trash2 size={12} />
            <span>حذف</span>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Quick Preset Selector */}
          <div style={{ marginBottom: 12, padding: 8, borderRadius: 8, background: 'rgba(86, 194, 166, 0.08)', border: '1px solid rgba(86, 194, 166, 0.2)' }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-primary)', display: 'block', marginBottom: 4 }}>
              ⚡ تطبيق قاعدة أتمتة المدرس والمواعيد:
            </span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {LECTURE_AUTOMATION_PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setSubjId(p.subjId);
                    setPackageName(p.teacher);
                    setDueDay(p.dueDay);
                    setTag(p.tag);
                    if (p.key === 'arabic_platform') handleTrackChange('arabic_salah');
                    else if (p.key === 'arabic_center') handleTrackChange('arabic_taqwa');
                    else handleTrackChange(p.subjId);
                  }}
                  style={{ fontSize: 10, padding: '2px 8px' }}
                >
                  {p.label.split(' - ')[0]}
                </button>
              ))}
            </div>
          </div>

          {/* Track + Editable Order Rank Box */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1.5fr 1fr',
            gap: 10,
            marginBottom: 12,
            padding: 10,
            borderRadius: 10,
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)'
          }}>
            <div>
              <label style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--accent-secondary)', display: 'block', marginBottom: 4 }}>
                المسار المستقل (خصوصاً العربي):
              </label>
              <select
                className="input-field"
                value={trackKey}
                onChange={(e) => handleTrackChange(e.target.value)}
                style={{ margin: 0, fontSize: 12, fontWeight: 700 }}
              >
                {(availableTracksForSubj.length > 0 ? availableTracksForSubj : LECTURE_TRACKS).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--accent-primary)', display: 'block', marginBottom: 4 }}>
                ترتيبها في المسار (1 ← {totalInTrack}):
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, totalInTrack)}
                className="input-field tabular"
                value={trackOrder}
                onChange={(e) => setTrackOrder(Math.max(1, Number(e.target.value) || 1))}
                style={{ margin: 0, fontWeight: 800, textAlign: 'center' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>المادة:</label>
              <select className="input-field" value={subjId} onChange={(e) => setSubjId(e.target.value)}>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>كود المحاضرة:</label>
              <input type="text" className="input-field" value={code} onChange={(e) => setCode(e.target.value)} required />
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>عنوان المحاضرة:</label>
            <input
              type="text"
              className="input-field"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>التفاصيل والمحاور:</label>
            <textarea
              className="input-field"
              rows={2}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>مواعيد التنزيل / الحضور:</label>
              <input type="text" className="input-field" value={dueDay} onChange={(e) => setDueDay(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>الباقة / المدرس:</label>
              <input type="text" className="input-field" value={packageName} onChange={(e) => setPackageName(e.target.value)} />
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              padding: 12,
              borderRadius: 10,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              marginTop: 4
            }}
          >
            {isPlatform ? (
              <>
                <div>
                  <label style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-primary)', display: 'block', marginBottom: 4 }}>
                    مدة محاضرة المنصة (بالدقائق — أ. محمد صلاح / أ. عبد المعبود):
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={600}
                    step={5}
                    className="input-field tabular"
                    disabled={hasDefinedParts}
                    value={hasDefinedParts ? String(effectivePlatformDuration) : durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    style={{ margin: 0, opacity: hasDefinedParts ? 0.75 : 1 }}
                  />
                </div>
                <LecturePartsEditor
                  parts={parts}
                  onChange={setParts}
                  hasHomework={hasHomework}
                  homeworkDone={homeworkDone}
                  onToggleHomeworkDone={setHomeworkDone}
                  homeworkLabel={
                    hasHomework && Number(homeworkAmount) > 0
                      ? `${Number(homeworkAmount)} ${homeworkUnit === 'questions' ? 'سؤال' : 'صفحة'}`
                      : undefined
                  }
                />
              </>
            ) : (
              <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700, padding: '2px 0' }}>
                حصة سنتر حضوري — المحاضرة ملهاش وقت فيديو أو أجزاء منصة
              </div>
            )}

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 8 }}>
              <label style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-secondary)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: hasHomework ? 8 : 0, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={hasHomework}
                  onChange={(e) => setHasHomework(e.target.checked)}
                  style={{ width: 15, height: 15, accentColor: 'var(--accent-secondary)' }}
                />
                <span>يوجد واجب / شيت؟</span>
              </label>

              {hasHomework && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                      نوع الواجب:
                    </label>
                    <select
                      className="input-field"
                      value={homeworkUnit}
                      onChange={(e) => setHomeworkUnit(e.target.value === 'questions' ? 'questions' : 'pages')}
                      style={{ margin: 0, fontSize: 12 }}
                    >
                      <option value="pages">عدد الصفحات</option>
                      <option value="questions">عدد الأسئلة</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                      {homeworkUnit === 'questions' ? 'عدد الأسئلة:' : 'عدد الصفحات:'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={2000}
                      className="input-field tabular"
                      value={homeworkAmount}
                      onChange={(e) => setHomeworkAmount(e.target.value)}
                      style={{ margin: 0 }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="checkbox"
              id="lectureDoneCheckbox"
              checked={isDone}
              onChange={(e) => setIsDone(e.target.checked)}
              style={{ width: 18, height: 18, accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
            />
            <label htmlFor="lectureDoneCheckbox" style={{ fontSize: 13, color: 'var(--text-main)', cursor: 'pointer' }}>
              تم استماع المحاضرة وإنجازها بالكامل
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
            <button type="button" className="btn" onClick={onClose}>إلغاء</button>
            <button type="submit" className="btn btn-primary">حفظ التعديلات والترتيب ✓</button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ================= EDIT SUBJECTS MODAL =================
interface EditSubjectsModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  onSave: (updatedSubjects: Subject[]) => void;
}

export const EditSubjectsModal: React.FC<EditSubjectsModalProps> = ({
  isOpen,
  onClose,
  subjects,
  onSave
}) => {
  const [localSubjects, setLocalSubjects] = useState<Subject[]>([]);

  useEffect(() => {
    if (subjects) {
      setLocalSubjects(JSON.parse(JSON.stringify(subjects)));
    }
  }, [subjects, isOpen]);

  if (!isOpen) return null;

  const handleMinutesChange = (index: number, mins: number) => {
    setLocalSubjects((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], targetMinutes: Math.max(mins, 15) };
      return copy;
    });
  };

  const handleNotebookChange = (index: number, url: string) => {
    setLocalSubjects((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], notebookUrl: url.trim() };
      return copy;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(localSubjects);
    onClose();
  };

  return (
    <div className="modal-overlay show" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sliders size={18} style={{ color: 'var(--accent-primary)' }} />
          <span>تعديل الأهداف اليومية وروابط نوت بوك المواد</span>
        </div>
        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
          حدد دقائق المذاكرة اليومية وروابط Google NotebookLM المساعدة لكل مادة.
        </p>

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {localSubjects.map((s, idx) => {
              const hours = (s.targetMinutes / 60).toFixed(1);
              return (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    padding: '12px 14px',
                    background: 'var(--bg-elevated)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ width: 10, height: 10, borderRadius: '50%', background: s.color }} />
                      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-main)' }}>{s.name}</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <input
                        type="number"
                        step="15"
                        min="15"
                        max="360"
                        className="input-field tabular"
                        style={{ width: 85, margin: 0, padding: '4px 8px', textAlign: 'center' }}
                        value={s.targetMinutes}
                        onChange={(e) => handleMinutesChange(idx, Number(e.target.value))}
                      />
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        دقيقة ({hours}h)
                      </span>
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 2 }}>
                      رابط دفتر المادة في Google NotebookLM:
                    </label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        type="url"
                        className="input-field"
                        style={{ margin: 0, fontSize: 11, padding: '4px 8px' }}
                        value={s.notebookUrl || ''}
                        onChange={(e) => handleNotebookChange(idx, e.target.value)}
                        placeholder="https://notebook.google.com/notebook/..."
                      />
                      {s.notebookUrl && (
                        <a
                          href={s.notebookUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm"
                          style={{ fontSize: 11, padding: '4px 10px', flexShrink: 0, color: 'var(--accent-primary)' }}
                        >
                          فتح ↗
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
            <button type="button" className="btn" onClick={onClose}>إلغاء</button>
            <button type="submit" className="btn btn-primary">حفظ الأهداف والروابط</button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ================= EXEMPTION MODAL =================
interface ExemptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (exemption: { title: string; minutes: number }) => void;
}

export const ExemptionModal: React.FC<ExemptionModalProps> = ({ isOpen, onClose, onSave }) => {
  const [title, setTitle] = useState('مدرسة');
  const [hours, setHours] = useState('3');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.round(Number(hours) * 60);
    if (!title.trim() || isNaN(mins) || mins <= 0) return;
    onSave({ title: title.trim(), minutes: mins });
    onClose();
  };

  return (
    <div className="modal-overlay show" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Clock size={18} style={{ color: 'var(--accent-primary)' }} />
          <span>تسجيل إعفاء وقت (دروس سنتر / مدرسة / نوم)</span>
        </div>
        <form onSubmit={handleSubmit}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>سبب الإعفاء:</label>
            <input
              type="text"
              className="input-field"
              placeholder="مثال: سنتر التاريخ، المدرسة، مشوار عائلي..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>المدة بالساعات:</label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              max="16"
              className="input-field tabular"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              required
            />
          </div>

          <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: '8px 0' }}>
            * يتم خصم ساعات الإعفاء تلقائياً من معادلة حساب الوقت الضائع لليوم (الـ 24 ساعة).
          </p>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
            <button type="button" className="btn" onClick={onClose}>إلغاء</button>
            <button type="submit" className="btn btn-primary">حفظ الإعفاء</button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ================= AI SCHEDULE MODAL =================
interface AiScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerate: (hours: string, bedtime: string, focusLevel: string) => void;
  isLoading: boolean;
  generatedSchedule: string | null;
}

export const AiScheduleModal: React.FC<AiScheduleModalProps> = ({
  isOpen,
  onClose,
  onGenerate,
  isLoading,
  generatedSchedule
}) => {
  const [hours, setHours] = useState('4');
  const [bedtime, setBedtime] = useState('23:30');
  const [focusLevel, setFocusLevel] = useState('عالي جداً');

  if (!isOpen) return null;

  return (
    <div className="modal-overlay show" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 600 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={18} style={{ color: 'var(--accent-primary)' }} />
          <span>توليد جدول ذكي بالدقائق للساعات المتبقية</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 14 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>الساعات المتاحة:</label>
            <input
              type="number"
              min="1"
              max="12"
              className="input-field tabular"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
            />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>موعد النوم المستهدف:</label>
            <input
              type="text"
              className="input-field tabular"
              value={bedtime}
              onChange={(e) => setBedtime(e.target.value)}
            />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>مستوى التركيز:</label>
            <select className="input-field" value={focusLevel} onChange={(e) => setFocusLevel(e.target.value)}>
              <option value="عالي جداً">عالي جداً</option>
              <option value="متوسط">متوسط</option>
              <option value="استثنائي">استثنائي</option>
            </select>
          </div>
        </div>

        <button
          className="btn btn-primary"
          style={{ width: '100%', justifyContent: 'center', marginBottom: 14 }}
          onClick={() => onGenerate(hours, bedtime, focusLevel)}
          disabled={isLoading}
        >
          {isLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <RefreshCw size={14} className="animate-spin" />
              <span>جاري الحساب والتوزيع بالدقائق...</span>
            </div>
          ) : (
            <span>توليد وتوزيع الجدول الذكي</span>
          )}
        </button>

        {generatedSchedule && (
          <div style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: 16,
            fontSize: 13,
            lineHeight: 1.8,
            color: 'var(--text-main)',
            maxHeight: 280,
            overflowY: 'auto',
            whiteSpace: 'pre-wrap'
          }}>
            {generatedSchedule}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
          <button className="btn" onClick={onClose}>إغلاق</button>
        </div>
      </div>
    </div>
  );
};

// ================= INTERROGATION MODAL =================
interface InterrogationModalProps {
  isOpen: boolean;
  onClose: () => void;
  interrogationText: string | null;
  isLoading: boolean;
  onRefresh: () => void;
  onSpeak: (text: string) => void;
  onStartEmergencyFocus: (subjId: string) => void;
  undoneLecturesCount: number;
  backlogTasksCount: number;
  lowExamsCount: number;
  prioritySubjId?: string;
  prioritySubjName?: string;
}

export const InterrogationModal: React.FC<InterrogationModalProps> = ({
  isOpen,
  onClose,
  interrogationText,
  isLoading,
  onRefresh,
  onSpeak,
  onStartEmergencyFocus,
  undoneLecturesCount,
  backlogTasksCount,
  lowExamsCount,
  prioritySubjId = 'physics',
  prioritySubjName = 'فيزياء'
}) => {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay show" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div className="modal-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={18} style={{ color: 'var(--danger)' }} />
            <span>جلسة استجواب ومساءلة المتراكمات الصريحة</span>
          </div>
          <button className="btn btn-sm" onClick={onRefresh} disabled={isLoading} style={{ fontSize: 11 }}>
            <RefreshCw size={11} className={isLoading ? 'animate-spin' : ''} />
            <span>{isLoading ? 'قيد الفحص...' : 'إعادة الفحص'}</span>
          </button>
        </div>

        {/* Backlog Quick Counters */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 14 }}>
          <div style={{ background: 'var(--bg-elevated)', padding: '10px 12px', borderRadius: 8, textAlign: 'center', border: '1px solid rgba(239, 83, 80, 0.25)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>محاضرات مؤجلة</div>
            <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: 'var(--danger)' }}>
              {undoneLecturesCount} محاضرة
            </div>
          </div>
          <div style={{ background: 'var(--bg-elevated)', padding: '10px 12px', borderRadius: 8, textAlign: 'center', border: '1px solid rgba(245, 158, 11, 0.25)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>مهام معلقة</div>
            <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: 'var(--warning)' }}>
              {backlogTasksCount} مهمة
            </div>
          </div>
          <div style={{ background: 'var(--bg-elevated)', padding: '10px 12px', borderRadius: 8, textAlign: 'center', border: '1px solid rgba(167, 139, 250, 0.25)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>امتحانات دون الـ 95%</div>
            <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: '#a78bfa' }}>
              {lowExamsCount} امتحان
            </div>
          </div>
        </div>

        {/* AI Interrogation Text Box */}
        <div style={{
          background: 'var(--bg-elevated)',
          border: '1px solid rgba(239, 83, 80, 0.35)',
          borderRadius: 'var(--radius-md)',
          padding: 16,
          fontSize: 13,
          lineHeight: 1.8,
          color: 'var(--text-main)',
          maxHeight: 340,
          overflowY: 'auto',
          whiteSpace: 'pre-wrap'
        }}>
          {isLoading
            ? 'المراقب يفحص كشوفات محاضراتك ومهامك المسجلة وامتحاناتك ليواجهك بأسئلة دقيقة...'
            : (interrogationText || 'اضغط زر إعادة الفحص لبدء المساءلة.')}
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
          <button
            className="btn btn-sm btn-speak"
            onClick={() => interrogationText && onSpeak(interrogationText)}
            disabled={!interrogationText || isLoading}
          >
            <Volume2 size={13} />
            <span>استمع للمساءلة صوتياً</span>
          </button>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                onClose();
                onStartEmergencyFocus(prioritySubjId);
              }}
            >
              <Zap size={13} />
              <span>بدء جلسة إنقاذ 50 دقيقة ({prioritySubjName})</span>
            </button>
            <button className="btn btn-sm" onClick={onClose}>
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ================= MANUAL SESSION MODAL =================
export interface ManualSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  onSave: (data: { subjId: string; minutes: number; task: string; date?: string }) => void;
}

export const ManualSessionModal: React.FC<ManualSessionModalProps> = ({
  isOpen,
  onClose,
  subjects,
  onSave
}) => {
  const [subjId, setSubjId] = useState(subjects[0]?.id || 'physics');
  const [minutes, setMinutes] = useState<number | ''>(50);
  const [task, setTask] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  if (!isOpen) return null;

  const quickMinutes = [25, 45, 50, 60, 90, 120];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const m = Number(minutes);
    if (!m || m <= 0) return;
    onSave({
      subjId,
      minutes: m,
      task: task.trim() || 'مذاكرة مركزة ومستقلة',
      date
    });
    onClose();
  };

  return (
    <div className="modal-overlay show" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Clock size={18} style={{ color: 'var(--accent-primary)' }} />
          <span>تسجيل جلسة مذاكرة يدوية</span>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>المادة الدراسية:</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, marginTop: 6 }}>
              {subjects.map((s) => (
                <button
                  type="button"
                  key={s.id}
                  className={`btn btn-sm ${subjId === s.id ? 'btn-primary' : ''}`}
                  onClick={() => setSubjId(s.id)}
                  style={{
                    justifyContent: 'center',
                    fontWeight: 700,
                    borderColor: subjId === s.id ? s.color : 'var(--border-subtle)',
                    background: subjId === s.id ? s.color : 'var(--bg-elevated)',
                    color: subjId === s.id ? '#0b1212' : 'var(--text-main)'
                  }}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>مدة المذاكرة الصافية (بالدقائق):</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '6px 0 8px' }}>
              {quickMinutes.map((qm) => (
                <button
                  type="button"
                  key={qm}
                  className="btn btn-sm tabular"
                  onClick={() => setMinutes(qm)}
                  style={{
                    background: minutes === qm ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                    color: minutes === qm ? '#0b1212' : 'var(--text-main)',
                    fontWeight: 700
                  }}
                >
                  {qm} دقيقة
                </button>
              ))}
            </div>
            <input
              type="number"
              className="input-field tabular"
              min="1"
              max="600"
              required
              value={minutes}
              onChange={(e) => setMinutes(e.target.value === '' ? '' : Math.max(1, Number(e.target.value)))}
              placeholder="أدخل عدد الدقائق بالضبط..."
            />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>الدرس أو المهمة التي أنجزتها:</label>
            <input
              type="text"
              className="input-field"
              placeholder="مثال: حل شيت الفيزياء، أو واجب النحو، أو كلمات الوحدة..."
              value={task}
              onChange={(e) => setTask(e.target.value)}
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>تاريخ الجلسة:</label>
            <input
              type="date"
              className="input-field tabular"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn btn-sm" onClick={onClose}>
              إلغاء
            </button>
            <button type="submit" className="btn btn-primary btn-sm" style={{ fontWeight: 700 }}>
              <CheckCircle2 size={14} />
              <span>حفظ الجلسة في السجل والعدادات</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ================= PWA INSTALL MODAL =================
interface PwaInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNativeInstall: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
}

export const PwaInstallModal: React.FC<PwaInstallModalProps> = ({
  isOpen,
  onClose,
  onNativeInstall,
  isInstallable,
  isInstalled
}) => {
  const [deviceTab, setDeviceTab] = useState<'android' | 'ios' | 'pc'>('android');

  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent.toLowerCase();
      if (/iphone|ipad|ipod/.test(ua)) {
        setDeviceTab('ios');
      } else if (/android/.test(ua)) {
        setDeviceTab('android');
      } else {
        setDeviceTab('pc');
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} style={{ zIndex: 10000 }}>
      <div
        className="modal-box"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 520, width: '92%', borderRadius: 16, padding: '24px 20px', border: '1px solid var(--border-subtle)', background: 'var(--bg-card)' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
          <img
            src="logo.png"
            alt="شباب STUDY HUB"
            style={{ width: 56, height: 56, borderRadius: 14, border: '1px solid var(--border-subtle)', objectFit: 'contain' }}
          />
          <div>
            <h3 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>
              تثبيت شباب STUDY HUB كتطبيق 📱
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
              منصة المذاكرة الخاصة بـ د. كريم عمر (ثانوية عامة علمي)
            </p>
          </div>
        </div>

        {isInstalled ? (
          <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid #10b981', borderRadius: 10, padding: 14, marginBottom: 16, textAlign: 'center' }}>
            <span style={{ color: '#10b981', fontWeight: 800, fontSize: 15 }}>
              ✓ التطبيق مثبت بالفعل ويعمل بكامل طاقته بدون إنترنت!
            </span>
          </div>
        ) : isInstallable ? (
          <div style={{ marginBottom: 18 }}>
            <button
              className="btn btn-primary"
              onClick={onNativeInstall}
              style={{ width: '100%', padding: '12px 18px', fontSize: 15, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 4px 14px rgba(56, 189, 248, 0.35)' }}
            >
              <span>⚡ تثبيت التطبيق الآن بنقرة واحدة</span>
            </button>
            <p style={{ fontSize: 11, textAlign: 'center', color: 'var(--text-muted)', marginTop: 6 }}>
              سيتم إضافة التطبيق فوراً لشاشتك الرئيسية كأنه تطبيق من متجر التطبيقات.
            </p>
          </div>
        ) : null}

        {/* Device selector tabs */}
        <div style={{ display: 'flex', gap: 6, background: 'var(--bg-elevated)', padding: 4, borderRadius: 10, marginBottom: 16 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setDeviceTab('android')}
            style={{ flex: 1, fontSize: 12, fontWeight: 700, background: deviceTab === 'android' ? 'var(--accent-primary)' : 'transparent', color: deviceTab === 'android' ? '#000' : 'var(--text-muted)' }}
          >
            أندرويد (كروم)
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setDeviceTab('ios')}
            style={{ flex: 1, fontSize: 12, fontWeight: 700, background: deviceTab === 'ios' ? 'var(--accent-primary)' : 'transparent', color: deviceTab === 'ios' ? '#000' : 'var(--text-muted)' }}
          >
            آيفون / آيباد (سفاري)
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setDeviceTab('pc')}
            style={{ flex: 1, fontSize: 12, fontWeight: 700, background: deviceTab === 'pc' ? 'var(--accent-primary)' : 'transparent', color: deviceTab === 'pc' ? '#000' : 'var(--text-muted)' }}
          >
            كمبيوتر / لابتوب
          </button>
        </div>

        {/* Step-by-step instructions */}
        <div style={{ background: 'var(--bg-elevated)', borderRadius: 12, padding: 14, fontSize: 13, lineHeight: 1.7, color: 'var(--text-main)' }}>
          {deviceTab === 'android' && (
            <div>
              <div style={{ fontWeight: 800, color: 'var(--accent-primary)', marginBottom: 6 }}>خطوات التثبيت في متصفح كروم للأندرويد:</div>
              <ol style={{ paddingRight: 20, margin: 0 }}>
                <li>اضغط على زر <strong>القائمة (الثلاث نقاط العمودية ⋮)</strong> في أعلى يمين المتصفح.</li>
                <li>اختر <strong>"تثبيت التطبيق" (Install app)</strong> أو <strong>"الإضافة إلى الشاشة الرئيسية" (Add to Home screen)</strong>.</li>
                <li>اضغط على <strong>"تثبيت"</strong>، وستظهر أيقونة المنصة فوراً على شاشة هاتفك مع باقي التطبيقات.</li>
              </ol>
            </div>
          )}

          {deviceTab === 'ios' && (
            <div>
              <div style={{ fontWeight: 800, color: 'var(--accent-primary)', marginBottom: 6 }}>خطوات التثبيت على آيفون / آيباد (Safari):</div>
              <ol style={{ paddingRight: 20, margin: 0 }}>
                <li>افتح الموقع في متصفح <strong>Safari</strong>.</li>
                <li>اضغط على زر <strong>المشاركة</strong> (مربع مع سهم لأعلى <span style={{ fontSize: 14 }}>⎋</span> أسفل الشاشة).</li>
                <li>مرر للأسفل واضغط على <strong>"إضافة إلى الشاشة الرئيسية" (Add to Home Screen ⊞)</strong>.</li>
                <li>اضغط على <strong>"إضافة" (Add)</strong> أعلى اليمين.</li>
              </ol>
            </div>
          )}

          {deviceTab === 'pc' && (
            <div>
              <div style={{ fontWeight: 800, color: 'var(--accent-primary)', marginBottom: 6 }}>خطوات التثبيت على الكمبيوتر (Chrome أو Edge):</div>
              <ol style={{ paddingRight: 20, margin: 0 }}>
                <li>اضغط على أيقونة <strong>التثبيت (⊕ أو كمبيوتر مع سهم)</strong> الموجودة داخل شريط العنوان في أعلى المتصفح.</li>
                <li>أو اضغط على زر <strong>(⋮)</strong> ثم اختر <strong>"تثبيت شباب STUDY HUB"</strong>.</li>
                <li>سيفتح التطبيق في نافذة مستقلة وسريعة بدون شريط المتصفح كأنه برنامج مثبت على الويندوز!</li>
              </ol>
            </div>
          )}
        </div>

        {/* Features badge */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 14, fontSize: 11, color: 'var(--text-muted)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ color: '#10b981' }}>✓</span> يعمل بدون نت (Offline Ready)
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ color: '#10b981' }}>✓</span> حفظ الجلسات والعدادات تلقائياً
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ color: '#10b981' }}>✓</span> بدون إعلانات وبسرعة خيالية
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ color: '#10b981' }}>✓</span> شاشة كاملة كتطبيق أصلي
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
          <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '6px 20px', fontWeight: 700 }}>
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};

// ================= OFFICIAL TIMETABLE EXAM MODAL =================
interface OfficialExamModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  officialExam?: OfficialExam | null;
  onSave: (exam: Omit<OfficialExam, 'id'> & { id?: string }) => void;
  onDelete?: (id: string) => void;
}

export const OfficialExamModal: React.FC<OfficialExamModalProps> = ({
  isOpen,
  onClose,
  subjects,
  officialExam,
  onSave,
  onDelete
}) => {
  const [subjId, setSubjId] = useState('physics');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => toLocalYmd());
  const [period, setPeriod] = useState('الحصة الأولى');
  const [syllabus, setSyllabus] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (officialExam) {
      setSubjId(officialExam.subjId);
      setTitle(officialExam.title);
      setDate(officialExam.date || toLocalYmd());
      setPeriod(officialExam.period || 'الحصة الأولى');
      setSyllabus(officialExam.syllabus || '');
      setNotes(officialExam.notes || '');
    } else {
      setSubjId(subjects[0]?.id || 'physics');
      setTitle('');
      setDate(toLocalYmd());
      setPeriod('الحصة الأولى');
      setSyllabus('');
      setNotes('');
    }
  }, [isOpen, officialExam, subjects]);

  if (!isOpen) return null;

  const today = toLocalYmd();
  const diff = date ? diffDaysYmd(date, today) : 99;
  const countdownText =
    diff === 0
      ? 'موعده النهاردة! 🔥'
      : diff === 1
      ? 'موعده غداً — سيصلك تنبيه ليلة الامتحان 🔔'
      : diff > 1
      ? `متبقي ${diff} يوم — يظهر التنبيه في الليلة السابقة له تلقائياً`
      : `انتهى منذ ${Math.abs(diff)} يوم`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    onSave({
      id: officialExam?.id,
      subjId,
      title: title.trim(),
      date,
      period: period.trim() || 'الحصة الأولى',
      syllabus: syllabus.trim() || undefined,
      notes: notes.trim() || undefined
    });
    onClose();
  };

  return (
    <div className="modal-overlay show" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calendar size={18} style={{ color: '#a78bfa' }} />
            <span>{officialExam ? 'تعديل امتحان الجدول الرسمي' : 'إضافة امتحان بالجدول الرسمي'}</span>
          </div>
          {officialExam && onDelete && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                onDelete(officialExam.id);
                onClose();
              }}
              style={{ color: 'var(--danger)', borderColor: 'var(--danger)', fontSize: 11 }}
            >
              <Trash2 size={12} />
              <span>حذف</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>المادة:</label>
              <select className="input-field" value={subjId} onChange={(e) => setSubjId(e.target.value)} style={{ margin: 0 }}>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>الحصة / الموعد:</label>
              <input
                type="text"
                className="input-field"
                placeholder="مثال: الحصة الثالثة (10:15 ص)"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                required
                style={{ margin: 0 }}
              />
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>اسم / نوع الامتحان:</label>
            <input
              type="text"
              className="input-field"
              placeholder="مثال: امتحان شهر نوفمبر الرسمي — فيزياء"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              style={{ margin: 0 }}
            />
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>تاريخ الامتحان (YYYY-MM-DD):</label>
            <input
              type="date"
              className="input-field tabular"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              style={{ margin: 0 }}
            />
            <div style={{ fontSize: 11.5, color: diff <= 1 && diff >= 0 ? '#f59e0b' : 'var(--accent-primary)', fontWeight: 700, marginTop: 4 }}>
              {countdownText}
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>المقرر / الفصول المطلوبة (اختياري):</label>
            <input
              type="text"
              className="input-field"
              placeholder="مثال: الفصل الثاني كامل + مسائل المقاومات"
              value={syllabus}
              onChange={(e) => setSyllabus(e.target.value)}
              style={{ margin: 0 }}
            />
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>ملاحظات (اختياري):</label>
            <input
              type="text"
              className="input-field"
              placeholder="أي تعليمات إضافية للجنة..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              style={{ margin: 0 }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
            <button type="button" className="btn" onClick={onClose}>إلغاء</button>
            <button type="submit" className="btn btn-primary">
              {officialExam ? 'حفظ التعديلات ✓' : 'إضافة للجدول الرسمي ✓'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};



