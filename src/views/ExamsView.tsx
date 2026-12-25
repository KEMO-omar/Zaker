import React, { useState, useMemo } from 'react';
import { ZBarChart } from '../components/ZChart';
import { toDisplayText } from '../utils/reportText';
import { Subject, ExamRecord, OfficialExam } from '../types';
import { diffDaysYmd, formatYmdShort, toLocalYmd } from '../utils/scheduleEngine';
import { getExamPct, isPendingExam } from '../services/reportEngine';
import { CertificateViewerModal } from '../components/Modals';
import {
  Award,
  AlertTriangle,
  Plus,
  Sparkles,
  Pencil,
  Trash2,
  Calendar,
  CheckCircle2,
  RefreshCw,
  Search,
  BookOpen,
  Image,
  ExternalLink,
  Trophy,
  Bell
} from 'lucide-react';

interface ExamsViewProps {
  exams: ExamRecord[];
  subjects: Subject[];
  onOpenExamModal: () => void;
  onOpenEditExam: (exam: ExamRecord) => void;
  onDeleteExam: (id: string) => void;
  onTriggerAudit: () => void;
  isAuditing: boolean;
  auditDiagnostic: string | null;
  officialExams?: OfficialExam[];
  onOpenNewOfficialExam?: () => void;
  onOpenEditOfficialExam?: (oe: OfficialExam) => void;
  onDeleteOfficialExam?: (id: string) => void;
}

export const ExamsView: React.FC<ExamsViewProps> = ({
  exams,
  subjects,
  onOpenExamModal,
  onOpenEditExam,
  onDeleteExam,
  onTriggerAudit,
  isAuditing,
  auditDiagnostic,
  officialExams = [],
  onOpenNewOfficialExam,
  onOpenEditOfficialExam,
  onDeleteOfficialExam
}) => {
  const [selectedSubj, setSelectedSubj] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCertExam, setSelectedCertExam] = useState<ExamRecord | null>(null);
  const [showAudit, setShowAudit] = useState<boolean>(false);

  const todayYmd = toLocalYmd();
  const sortedOfficialExams = useMemo(
    () => [...officialExams].filter((oe) => oe.date >= todayYmd).sort((a, b) => a.date.localeCompare(b.date)),
    [officialExams, todayYmd]
  );
  const pastOfficialExams = useMemo(
    () => [...officialExams].filter((oe) => oe.date < todayYmd).sort((a, b) => b.date.localeCompare(a.date)),
    [officialExams, todayYmd]
  );

  const certExams = exams.filter((e) => Boolean(e.certificateImage || e.certificateUrl || e.certificateTitle));

  const filteredExams = exams.filter((e) => {
    if (selectedSubj !== 'all' && e.subjId !== selectedSubj) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match = e.topic.toLowerCase().includes(q) ||
                    e.teacher.toLowerCase().includes(q) ||
                    (e.notes && e.notes.toLowerCase().includes(q));
      if (!match) return false;
    }
    return true;
  });

  const pendingExams = exams.filter((e) => isPendingExam(e));
  const gradedExams = exams.filter((e) => !isPendingExam(e));
  const totalExams = gradedExams.length;
  const examPcts = gradedExams.map((e) => getExamPct(e)).filter((p): p is number => p !== null);
  const overallAvg = examPcts.length > 0 ? Math.round(examPcts.reduce((a, b) => a + b, 0) / examPcts.length) : 0;
  const highScoringExams = examPcts.filter((p) => p >= 95).length;
  const lowScoringExams = examPcts.length - highScoringExams;

  // آخر ١٠ امتحانات مرصودة بالترتيب الزمني — نفس getExamPct اللي بيستخدمه كل حتة تانية
  const chartExams = useMemo(
    () =>
      gradedExams
        .filter((e) => getExamPct(e) !== null)
        .slice()
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
        .slice(-10),
    [gradedExams]
  );

  return (
    <section className="view-panel active z-dash">
      {/* قاعدة الـ95% */}
      <div className="z-hero">
        <div className="z-row">
          <span className="z-tag" style={{ ['--c' as any]: overallAvg >= 95 ? 'var(--z-good)' : 'var(--z-bad)' } as React.CSSProperties}>
            {overallAvg >= 95 ? 'فوق القاعدة' : 'تحت القاعدة'}
          </span>
          <span className="z-hero-when">{pendingExams.length > 0 ? `${pendingExams.length} امتحان لسه ما اترصدش` : 'كل الامتحانات مرصودة'}</span>
        </div>
        <h2>قاعدة الـ95%</h2>
        <p className="z-hero-sub">
          الـ95% هي الحد الأدنى للأوائل. أي امتحان تحت الـ95% بياخد وقفة ومحاسبة على الدرجات اللي ضاعت.
        </p>
        <div className="z-hero-time">
          <div className="z-timer">
            <b className="tabular">{examPcts.length ? `${overallAvg}%` : '—'}</b>
            <span>المتوسط العام</span>
          </div>
          <div className="z-goal">
            <b className="tabular">{highScoringExams} / {totalExams}</b>
            <span>امتحان فوق الـ95%</span>
          </div>
        </div>
        <div className="z-cta">
          <button className="z-btn" onClick={onOpenExamModal}>
            <Plus size={15} />
            <span>تسجيل امتحان</span>
          </button>
          <button className="z-btn ghost" onClick={onTriggerAudit} disabled={isAuditing}>
            {isAuditing ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
            <span>{isAuditing ? 'بيشخّص…' : 'تشخيص الضعف'}</span>
          </button>
        </div>
      </div>

      <div className="z-stats">
        <div className="z-stat">
          <span>مرصود</span>
          <b className="tabular">{totalExams}</b>
          <i>امتحان بدرجة</i>
        </div>
        <div className="z-stat">
          <span>لم تُرصد</span>
          <b className="tabular">{pendingExams.length}</b>
          <i>مستني الدرجة</i>
        </div>
        <div className="z-stat">
          <span>فوق 95%</span>
          <b className="tabular" style={{ color: 'var(--z-good)' }}>{highScoringExams}</b>
          <i>محقق الهدف</i>
        </div>
        <div className="z-stat">
          <span>تحت 95%</span>
          <b className="tabular" style={{ color: lowScoringExams > 0 ? 'var(--z-bad)' : 'var(--z-ink)' }}>{lowScoringExams}</b>
          <i>محتاج وقفة</i>
        </div>
      </div>

      {/* درجاتك على الوقت */}
      <div className="z-card">
        <div className="z-head">
          <b>درجاتك على الوقت</b>
          <span>{chartExams.length > 0 ? `آخر ${chartExams.length} امتحان مرصود` : 'مفيش درجات مرصودة'}</span>
        </div>
        {chartExams.length === 0 ? (
          <p className="z-sig-detail">أول ما ترصد درجة هتظهر هنا بالترتيب الزمني.</p>
        ) : (
          <ZBarChart
            ariaLabel="نسبة كل امتحان مرصود بالترتيب الزمني"
            max={100}
            unit="%"
            bars={chartExams.map((e) => {
              const pct = getExamPct(e) || 0;
              const subjName = subjects.find((s) => s.id === e.subjId)?.name || '';
              return {
                label: e.date ? e.date.slice(5).replace('-', '/') : '—',
                value: pct,
                display: `${pct}%`,
                color: subjects.find((s) => s.id === e.subjId)?.color,
                title: `${e.topic}${subjName ? ` · ${subjName}` : ''} · ${pct}%`
              };
            })}
          />
        )}
      </div>

      {auditDiagnostic && (
        <div className="z-card">
          <div className="z-head">
            <b>تشخيص نقاط الضعف</b>
            <button className="z-link" onClick={() => setShowAudit(!showAudit)}>
              {showAudit ? 'اقفل ▲' : 'اقرأ التقرير ▼'}
            </button>
          </div>
          <div style={{ fontSize: 12, lineHeight: 1.85, color: 'var(--z-ink2)', whiteSpace: 'pre-wrap' }}>
            {showAudit ? toDisplayText(auditDiagnostic) : `${toDisplayText(auditDiagnostic).slice(0, 160).trim()}…`}
          </div>
        </div>
      )}

      {/* الجدول الرسمي */}
      <div className="z-card">
        <div className="z-head">
          <b>الجدول الرسمي</b>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>{sortedOfficialExams.length} جاي · {pastOfficialExams.length} فات</span>
            {onOpenNewOfficialExam && (
              <button className="z-link" onClick={onOpenNewOfficialExam}>+ إضافة</button>
            )}
          </div>
        </div>

        {sortedOfficialExams.length === 0 ? (
          <p className="z-sig-detail" style={{ margin: 0 }}>
            {pastOfficialExams.length > 0
              ? `مفيش امتحان رسمي جاي في الجدول. آخر واحد كان ${formatYmdShort(pastOfficialExams[0].date)}.`
              : 'مفيش امتحان رسمي متسجل. أضف واحد بتاريخه والحصة عشان تنبيه الليلة يشتغل.'}
          </p>
        ) : (
          sortedOfficialExams.map((oe) => {
            const subj = subjects.find((s) => s.id === oe.subjId);
            const diff = diffDaysYmd(oe.date, todayYmd);
            const alert = diff === 0 || diff === 1;
            return (
              <div key={oe.id} className="z-tl" style={{ alignItems: 'flex-start' }}>
                <span className="z-dot" style={alert ? { background: 'var(--z-warn)', boxShadow: '0 0 0 3px var(--z-warn-soft)' } : undefined} />
                <div style={{ flex: 1 }}>
                  <div className="z-row">
                    <b style={{ fontSize: 12 }}>{oe.title}</b>
                    <span className="tabular" style={{ fontSize: 10.5, fontWeight: 800, color: alert ? 'var(--z-warn)' : 'var(--z-ink3)' }}>
                      {diff === 0 ? 'النهاردة' : diff === 1 ? 'بكرة · تنبيه الليلة' : `بعد ${diff} يوم`}
                    </span>
                  </div>
                  <span>
                    {subj?.name || oe.subjId} · {oe.period} · {formatYmdShort(oe.date)}
                    {oe.syllabus ? ` · ${oe.syllabus}` : ''}
                  </span>
                  {oe.notes && <div className="z-sig-detail">ملاحظة: {oe.notes}</div>}
                  <div style={{ display: 'flex', gap: 8, marginTop: 5 }}>
                    {onOpenEditOfficialExam && (
                      <button className="z-link" onClick={() => onOpenEditOfficialExam(oe)}>تعديل</button>
                    )}
                    {onDeleteOfficialExam && (
                      <button className="z-link" style={{ color: 'var(--z-bad)' }} onClick={() => onDeleteOfficialExam(oe.id)}>حذف</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {pastOfficialExams.length > 0 && (
          <div style={{ marginTop: 10, paddingTop: 9, borderTop: '1px solid var(--z-line)' }}>
            <div className="z-mini" style={{ marginBottom: 4 }}>
              <span>فات من الجدول</span>
              <span className="tabular">{pastOfficialExams.length}</span>
            </div>
            {pastOfficialExams.slice(0, 4).map((oe) => {
              const subj = subjects.find((s) => s.id === oe.subjId);
              return (
                <div key={oe.id} className="z-row" style={{ padding: '3px 0', opacity: 0.75 }}>
                  <span style={{ fontSize: 11, color: 'var(--z-ink2)' }}>
                    {oe.title} · {subj?.name || oe.subjId}
                  </span>
                  <span className="tabular" style={{ fontSize: 10, color: 'var(--z-ink3)' }}>{formatYmdShort(oe.date)}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* الامتحانات المستنية الدرجة */}
      {pendingExams.length > 0 && (
        <div className="z-card">
          <div className="z-head">
            <b>مستنية الدرجة</b>
            <span>{pendingExams.length} امتحان</span>
          </div>
          {pendingExams.map((exam) => {
            const subj = subjects.find((s) => s.id === exam.subjId);
            return (
              <div key={exam.id} className="z-tl">
                <span className="z-dot g" />
                <div style={{ flex: 1 }}>
                  <div className="z-row">
                    <b style={{ fontSize: 12 }}>{exam.topic}</b>
                    <span style={{ fontSize: 10.5, color: 'var(--z-ink3)' }}>{formatYmdShort(exam.date)}</span>
                  </div>
                  <span>{subj?.name || exam.subjName || exam.subjId} · {exam.teacher} · {exam.examType}</span>
                  <div style={{ display: 'flex', gap: 8, marginTop: 5 }}>
                    <button className="z-link" onClick={() => onOpenEditExam(exam)}>رصد الدرجة</button>
                    <button className="z-link" style={{ color: 'var(--z-bad)' }} onClick={() => onDeleteExam(exam.id)}>حذف</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* الفلاتر والبحث */}
      <div className="z-card">
        <div className="z-seg wrap" style={{ marginBottom: 10 }}>
          <button className={`z-seg-btn${selectedSubj === 'all' ? ' on' : ''}`} onClick={() => setSelectedSubj('all')}>
            الكل ({exams.length})
          </button>
          {subjects.map((s) => (
            <button
              key={s.id}
              className={`z-seg-btn${selectedSubj === s.id ? ' on' : ''}`}
              onClick={() => setSelectedSubj(s.id)}
            >
              {s.name} ({exams.filter((e) => e.subjId === s.id).length})
            </button>
          ))}
        </div>
        <div style={{ position: 'relative' }}>
          <input
            type="text"
            className="input-field"
            style={{ width: '100%', margin: 0, paddingRight: 32, paddingLeft: 10, fontSize: 12 }}
            placeholder="بحث في الامتحانات..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <Search size={14} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--z-ink3)', pointerEvents: 'none' }} />
        </div>
      </div>

      {/* قائمة الامتحانات */}
      {filteredExams.length === 0 ? (
        <div className="z-card" style={{ textAlign: 'center' }}>
          <p className="z-sig-detail" style={{ margin: 0 }}>مفيش امتحانات في التصنيف ده.</p>
        </div>
      ) : (
        filteredExams.map((exam) => {
          const pct = getExamPct(exam);
          const isPending = pct === null;
          const isTargetMet = !isPending && (pct as number) >= 95;
          const subj = subjects.find((s) => s.id === exam.subjId);
          const hasCert = Boolean(exam.certificateImage || exam.certificateUrl || exam.certificateTitle);
          const color = isPending ? 'var(--z-warn)' : isTargetMet ? 'var(--z-good)' : 'var(--z-bad)';

          return (
            <div key={exam.id} className="z-card" style={{ ['--c' as any]: color } as React.CSSProperties}>
              <div className="z-row" style={{ alignItems: 'flex-start' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="z-row" style={{ justifyContent: 'flex-start', gap: 6, marginBottom: 3 }}>
                    <span className="z-subj-name" style={{ ['--c' as any]: subj?.color || 'var(--z-brand)' } as React.CSSProperties}>
                      <i />
                      <span>{subj?.name || exam.subjName || exam.subjId}</span>
                    </span>
                    <span style={{ fontSize: 10, color: 'var(--z-ink3)' }}>{exam.examType}</span>
                  </div>
                  <b style={{ fontSize: 12.5, color: 'var(--z-ink)', display: 'block' }}>{exam.topic}</b>
                  <div className="z-mini" style={{ marginTop: 3 }}>
                    <span>{exam.teacher}</span>
                    <span className="tabular">{formatYmdShort(exam.date)}</span>
                  </div>
                  {exam.notes && (
                    <div className="z-sig-detail" style={{ color: 'var(--z-warn)' }}>ملاحظة: {exam.notes}</div>
                  )}
                  <div style={{ display: 'flex', gap: 10, marginTop: 7, alignItems: 'center', flexWrap: 'wrap' }}>
                    {hasCert && (
                      <button className="z-link" onClick={() => setSelectedCertExam(exam)}>
                        <Image size={11} style={{ verticalAlign: -1 }} /> الشهادة
                      </button>
                    )}
                    <button className="z-link" onClick={() => onOpenEditExam(exam)}>
                      <Pencil size={11} style={{ verticalAlign: -1 }} /> تعديل
                    </button>
                    <button className="z-link" style={{ color: 'var(--z-bad)' }} onClick={() => onDeleteExam(exam.id)}>
                      <Trash2 size={11} style={{ verticalAlign: -1 }} /> حذف
                    </button>
                  </div>
                </div>

                <div style={{ textAlign: 'center', flex: '0 0 auto' }}>
                  <div className="tabular" style={{ fontSize: 22, fontWeight: 900, color, lineHeight: 1.1 }}>
                    {isPending ? '—' : `${pct}%`}
                  </div>
                  <div style={{ fontSize: 9.5, color, fontWeight: 700 }}>
                    {isPending ? 'لم تُرصد' : isTargetMet ? 'أوائل' : 'نقص'}
                  </div>
                  {!isPending && (
                    <div className="tabular" style={{ fontSize: 9.5, color: 'var(--z-ink3)', marginTop: 2 }}>
                      {exam.score} / {exam.total}
                    </div>
                  )}
                  {isPending && (
                    <button className="z-link" style={{ fontSize: 10, marginTop: 3 }} onClick={() => onOpenEditExam(exam)}>
                      رصد
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })
      )}

      {/* معرض الشهادات */}
      {certExams.length > 0 && (
        <div className="z-card">
          <div className="z-head">
            <b>معرض الشهادات</b>
            <span>{certExams.length} شهادة</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8 }}>
            {certExams.map((exam) => {
              const src = exam.certificateImage || exam.certificateUrl;
              return (
                <button
                  key={exam.id}
                  onClick={() => setSelectedCertExam(exam)}
                  style={{
                    border: '1px solid var(--z-line)',
                    borderRadius: 10,
                    overflow: 'hidden',
                    background: 'var(--z-card2)',
                    padding: 0,
                    cursor: 'pointer',
                    textAlign: 'right',
                    fontFamily: 'var(--z-font)'
                  }}
                >
                  {src ? (
                    <img src={src} alt={exam.certificateTitle || exam.topic} style={{ width: '100%', height: 92, objectFit: 'cover', display: 'block' }} />
                  ) : (
                    <div style={{ height: 92, display: 'grid', placeItems: 'center', color: 'var(--z-ink3)' }}>
                      <Award size={22} />
                    </div>
                  )}
                  <div style={{ padding: '6px 8px' }}>
                    <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--z-ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {exam.certificateTitle || exam.topic}
                    </div>
                    <div className="tabular" style={{ fontSize: 9.5, color: 'var(--z-ink3)' }}>
                      {isPendingExam(exam) ? 'لم تُرصد' : `${exam.score} / ${exam.total}`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <CertificateViewerModal
        isOpen={Boolean(selectedCertExam)}
        onClose={() => setSelectedCertExam(null)}
        exam={selectedCertExam}
      />
    </section>
  );
};
