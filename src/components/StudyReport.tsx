import React, { useMemo, useState } from 'react';
import { Download, Copy, RefreshCw, Volume2, Check } from 'lucide-react';
import { computeLiveStudySnapshot, LiveStudyInput } from '../services/reportEngine';
import { toDisplayText } from '../utils/reportText';

interface StudyReportProps {
  input: LiveStudyInput;
  /** نص التقرير (تحليل المراقب أو التقرير المحلي لما النت يقطع) */
  text: string;
  isRefreshing?: boolean;
  onRefresh: () => void;
  onSpeak?: (t: string) => void;
}

const todayYmd = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/**
 * التقرير الشامل — مكان واحد للتقرير: أرقام من نفس بيانات الشاشة،
 * وتحليل المراقب، وتصدير (تنزيل / نسخ / مشاركة).
 * مفيش رقم هنا متحسوب محلياً — كله جاي من computeLiveStudySnapshot.
 */
export const StudyReport: React.FC<StudyReportProps> = ({ input, text, isRefreshing, onRefresh, onSpeak }) => {
  const [showFull, setShowFull] = useState(false);
  const [copied, setCopied] = useState(false);

  const snap = useMemo(() => computeLiveStudySnapshot(input), [input]);

  const subjectRows = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; hours: string; mins: number; avg: number | null; exams: number; pendingLectures: number }
    >();
    snap.subjectStudies.forEach((s) => {
      map.set(s.subjId, {
        id: s.subjId,
        name: s.subjName,
        hours: s.totalHours,
        mins: s.totalMinutes,
        avg: null,
        exams: 0,
        pendingLectures: s.pendingLecturesCount
      });
    });
    snap.subjectExams.forEach((e) => {
      const row =
        map.get(e.subjId) || { id: e.subjId, name: e.subjName, hours: '0.0', mins: 0, avg: null, exams: 0, pendingLectures: 0 };
      row.avg = e.examsCount > 0 ? e.avgPct : null;
      row.exams = e.examsCount;
      map.set(e.subjId, row);
    });
    return Array.from(map.values()).sort((a, b) => b.mins - a.mins);
  }, [snap]);

  const buildExportText = () => {
    const lines: string[] = [];
    lines.push('تقرير زاكر');
    lines.push(`اتولّد: ${snap.generatedAtLabel}`);
    lines.push('');
    lines.push('— الأرقام —');
    lines.push(`ساعات النهاردة: ${snap.todayStudyHours}`);
    lines.push(`ساعات الأسبوع: ${snap.weekStudyHours}`);
    lines.push(`ساعات من الأول: ${snap.allTimeStudyHours}`);
    lines.push(`وقت ضايع النهاردة: ${snap.wastedHours} ساعة`);
    lines.push(`المهام: ${snap.doneTasks} من ${snap.totalTasks} (${snap.tasksCompletionPct}%) · متبقي ${snap.pendingTasksCount}`);
    lines.push(`المحاضرات: ${snap.doneLectures} من ${snap.totalLectures} · ناقص ${snap.undoneLecturesCount}`);
    lines.push(`متأخرات المنصة: ${snap.platformBacklogHours} ساعة · واجب: ${snap.homeworkPagesTotal} صفحة / ${snap.homeworkQuestionsTotal} سؤال`);
    lines.push(`الامتحانات: ${snap.examsCount} · متوسط ${snap.examsAvgPct}% · فوق 95%: ${snap.examsAbove95}`);
    if (snap.hoursSinceLastSession !== null) lines.push(`آخر مذاكرة: ${snap.inactivityLabel}`);
    lines.push('');
    lines.push('— المواد —');
    subjectRows.forEach((r) => {
      lines.push(
        `${r.name}: ${r.hours} ساعة · ${r.avg === null ? 'مفيش درجات' : `متوسط ${r.avg}%`} · ${r.exams} امتحان · محاضرات ناقصة ${r.pendingLectures}`
      );
    });
    if (text) {
      lines.push('');
      lines.push('— تحليل المراقب —');
      lines.push(text);
    }
    return lines.join('\n');
  };

  const handleDownload = () => {
    const body = buildExportText();
    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zaker-report-${todayYmd()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const handleCopy = async () => {
    const body = buildExportText();
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (e) {
      handleDownload();
    }
  };

  return (
    <div className="z-card">
      <div className="z-head">
        <div>
          <b>التقرير الشامل</b>
          <span style={{ display: 'block', marginTop: 2, fontSize: 11 }}>
            {snap.generatedAtLabel} · الأرقام من سجلك مباشرة
          </span>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {onSpeak && (
            <button className="z-link" onClick={() => onSpeak(text || snap.inactivityLabel)}>
              <Volume2 size={12} style={{ verticalAlign: -2, marginInlineEnd: 3 }} />
              صوت
            </button>
          )}
          <button className="z-link" onClick={() => setShowFull(!showFull)}>
            {showFull ? 'اقفل ▲' : 'اقرأ كامل ▼'}
          </button>
        </div>
      </div>

      <div className="z-stats">
        <div className="z-stat">
          <span>ساعات النهاردة</span>
          <b className="tabular">{snap.todayStudyHours}</b>
          <i>الأسبوع {snap.weekStudyHours}h</i>
        </div>
        <div className="z-stat">
          <span>مهام الأسبوع</span>
          <b className="tabular">{snap.tasksCompletionPct}%</b>
          <i>{snap.doneTasks} من {snap.totalTasks} · متبقي {snap.pendingTasksCount}</i>
        </div>
        <div className="z-stat">
          <span>متوسط الدرجات</span>
          <b className="tabular">{snap.examsCount > 0 ? `${snap.examsAvgPct}%` : '—'}</b>
          <i>{snap.examsAbove95} فوق 95% من {snap.examsCount}</i>
        </div>
        <div className="z-stat">
          <span>محاضرات ناقصة</span>
          <b className="tabular">{snap.undoneLecturesCount}</b>
          <i>{snap.doneLectures} من {snap.totalLectures} اتقفلوا</i>
        </div>
      </div>

      <div className="z-tl" style={{ marginTop: 10 }}>
        <span className="z-dot" />
        <div>
          <b>أولوية المذاكرة: {snap.prioritySubjectName}</b>
          <span>
            {snap.weakestExamSubject ? `أضعف مادة في الدرجات: ${snap.weakestExamSubject.subjName} (${snap.weakestExamSubject.avgPct}%)` : 'مفيش درجات كفاية لتحديد أضعف مادة'}
          </span>
        </div>
      </div>
      <div className="z-tl">
        <span className="z-dot g" />
        <div>
          <b>{snap.undoneLecturesCount} محاضرة ناقصة · {snap.platformBacklogHours}h متأخرات منصة</b>
          <span>{snap.hoursSinceLastSession === null ? 'مفيش جلسة مسجلة لسه' : `آخر مذاكرة: ${snap.inactivityLabel}`}</span>
        </div>
      </div>

      {subjectRows.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div className="z-head" style={{ marginBottom: 6 }}>
            <b style={{ fontSize: 12.5 }}>المواد</b>
            <span>ساعات ودرجات</span>
          </div>
          {subjectRows.map((r) => (
            <div key={r.id} className="z-row" style={{ padding: '5px 0', borderTop: '1px solid var(--z-line)' }}>
              <span style={{ fontSize: 12 }}>{r.name}</span>
              <span className="tabular" style={{ fontSize: 11.5, color: 'var(--z-ink2)' }}>
                {r.hours}h · {r.avg === null ? 'مفيش درجات' : `${r.avg}%`} · ناقص {r.pendingLectures}
              </span>
            </div>
          ))}
        </div>
      )}

      <div
        style={{
          fontSize: 12.5,
          lineHeight: 1.85,
          color: 'var(--z-ink2)',
          whiteSpace: 'pre-wrap',
          maxHeight: showFull ? 460 : 96,
          overflowY: 'auto',
          marginTop: 10
        }}
      >
        {text
          ? toDisplayText(text)
          : 'لسه مفيش تقرير محفوظ. اضغط «حدّث التقرير» فوق والمراقب هيحلّل بياناتك ويطلع تقرير بالتفاصيل.'}
      </div>

      <div className="z-cta" style={{ marginTop: 10 }}>
        <button className="z-btn" onClick={onRefresh} disabled={isRefreshing}>
          <RefreshCw size={13} className={isRefreshing ? 'spin' : undefined} />
          <span>{isRefreshing ? 'بيحلّل…' : 'حدّث التقرير'}</span>
        </button>
        <button className="z-btn ghost" onClick={handleDownload}>
          <Download size={13} />
          <span>تنزيل</span>
        </button>
        <button className="z-btn ghost" onClick={handleCopy}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? 'اتنسخ' : 'نسخ'}</span>
        </button>
      </div>
    </div>
  );
};
