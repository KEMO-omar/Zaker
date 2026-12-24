import React, { useMemo, useState } from 'react';
import { Download, Copy, RefreshCw, Volume2, Check, TrendingUp, TrendingDown, CalendarClock, Target } from 'lucide-react';
import {
  computeLiveStudySnapshot,
  computeWeekComparison,
  pickUpcoming,
  buildSingleRecommendation,
  buildSubjectReport,
  buildReportNarrative,
  LiveStudyInput
} from '../services/reportEngine';
import { toDisplayText } from '../utils/reportText';
import { ZBarChart } from './ZChart';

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

const hours = (mins: number) => (mins / 60).toFixed(1);

/**
 * التقرير الشامل — مكان واحد للتقرير.
 * كل رقم جاي من computeLiveStudySnapshot / computeWeekComparison / buildSubjectReport،
 * ومفيش جملة من غير رقم. لو مفيش أسبوع سابق، المقارنة بتختفي مش بتظهر صفر.
 */
export const StudyReport: React.FC<StudyReportProps> = ({ input, text, isRefreshing, onRefresh, onSpeak }) => {
  const [showFull, setShowFull] = useState(false);
  const [copied, setCopied] = useState(false);

  const snap = useMemo(() => computeLiveStudySnapshot(input), [input]);
  const cmp = useMemo(() => computeWeekComparison(input), [input]);
  const upcoming = useMemo(() => pickUpcoming(input, 3), [input]);
  const recommendation = useMemo(() => buildSingleRecommendation(snap, cmp, upcoming), [snap, cmp, upcoming]);
  const subjects = useMemo(() => buildSubjectReport(snap), [snap]);
  const narrative = useMemo(() => buildReportNarrative(snap, cmp), [snap, cmp]);

  const deltaTone = cmp.deltaMins >= 0 ? 'var(--z-good)' : 'var(--z-bad)';
  const deltaText =
    cmp.deltaPct !== null
      ? `${cmp.deltaMins >= 0 ? '+' : '−'}${hours(Math.abs(cmp.deltaMins))}h (${cmp.deltaPct}%)`
      : `${cmp.deltaMins >= 0 ? '+' : '−'}${hours(Math.abs(cmp.deltaMins))}h`;

  const buildExportText = () => {
    const lines: string[] = [];
    lines.push('تقرير زاكر');
    lines.push(`اتولّد: ${snap.generatedAtLabel}`);
    lines.push('');
    lines.push('— الأرقام —');
    lines.push(`ساعات النهاردة: ${snap.todayStudyHours}`);
    lines.push(`ساعات الأسبوع: ${snap.weekStudyHours}`);
    if (cmp.hasLastWeek) {
      lines.push(`الأسبوع اللي فات: ${hours(cmp.lastWeekMins)} ساعة · الفرق: ${deltaText}`);
    } else {
      lines.push('مفيش أسبوع سابق فيه جلسات للمقارنة.');
    }
    lines.push(`ساعات من الأول: ${snap.allTimeStudyHours}`);
    lines.push(`المهام: ${snap.doneTasks} من ${snap.totalTasks} (${snap.tasksCompletionPct}%) · متبقي ${snap.pendingTasksCount}`);
    lines.push(`المحاضرات: ${snap.doneLectures} من ${snap.totalLectures} · ناقص ${snap.undoneLecturesCount}`);
    lines.push(`متأخرات المنصة: ${snap.platformBacklogHours} ساعة`);
    lines.push(`الامتحانات: ${snap.examsCount} · متوسط ${snap.examsAvgPct}% · فوق 95%: ${snap.examsAbove95}`);
    lines.push('');
    lines.push('— المواد —');
    subjects.rows.forEach((r) => {
      lines.push(`${r.name}: ${r.hours} ساعة · ${r.avgPct === null ? 'مفيش درجات' : `متوسط ${r.avgPct}%`} · ناقص ${r.pendingLectures}`);
    });
    if (upcoming.length) {
      lines.push('');
      lines.push('— اللي جاي —');
      upcoming.forEach((u) => lines.push(`${u.note}: ${u.title}${u.date ? ` — ${u.date}` : ''}${u.daysLeft !== null ? ` (فاضل ${u.daysLeft} يوم)` : ''}`));
    }
    if (recommendation) {
      lines.push('');
      lines.push(`— التوصية — ${recommendation.title}`);
      lines.push(recommendation.reason);
    }
    if (text) {
      lines.push('');
      lines.push('— تحليل المراقب —');
      lines.push(text);
    }
    return lines.join('\n');
  };

  const handleDownload = () => {
    const blob = new Blob([buildExportText()], { type: 'text/plain;charset=utf-8' });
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
    try {
      await navigator.clipboard.writeText(buildExportText());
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
            {snap.generatedAtLabel} · كل رقم من سجلك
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

      {/* الخلاصة: مقارنة مش رقم لوحده */}
      <div className="z-hero-time">
        <div className="z-timer">
          <b className="tabular">{hours(cmp.thisWeekMins)}</b>
          <span>ساعة الأسبوع ده لحد دلوقتي</span>
        </div>
        {cmp.hasLastWeek ? (
          <div className="z-goal">
            <b className="tabular" style={{ color: deltaTone, fontSize: 15 }}>
              {deltaText}
            </b>
            <span>مقابل {hours(cmp.lastWeekMins)}h في نفس {cmp.elapsedDays} يوم من الأسبوع اللي فات</span>
          </div>
        ) : (
          <div className="z-goal">
            <b className="tabular" style={{ fontSize: 15 }}>—</b>
            <span>مفيش أسبوع سابق فيه جلسات</span>
          </div>
        )}
      </div>

      {/* الكلام: جملة واحدة لكل رقم */}
      <div style={{ marginTop: 10 }}>
        {narrative.map((line, i) => (
          <div key={i} className="z-tl">
            <span className={`z-dot${i === 0 ? ' g' : ''}`} />
            <div>
              <b style={{ fontSize: 12.5 }}>{line}</b>
            </div>
          </div>
        ))}
      </div>

      <div className="z-stats">
        <div className="z-stat">
          <span>النهاردة</span>
          <b className="tabular">{snap.todayStudyHours}</b>
          <i>من هدف 6 ساعات</i>
        </div>
        <div className="z-stat">
          <span>مهام الأسبوع</span>
          <b className="tabular">{snap.tasksCompletionPct}%</b>
          <i>{snap.doneTasks} من {snap.totalTasks} · متبقي {snap.pendingTasksCount}</i>
        </div>
        <div className="z-stat">
          <span>متوسط الدرجات</span>
          <b className="tabular">{snap.examsCount > 0 ? `${snap.examsAvgPct}%` : '—'}</b>
          <i>
            {cmp.avgDeltaPct !== null
              ? `${cmp.avgDeltaPct >= 0 ? '+' : '−'}${Math.abs(cmp.avgDeltaPct)} نقطة عن الأسبوع اللي فات`
              : `${snap.examsAbove95} فوق 95% من ${snap.examsCount}`}
          </i>
        </div>
        <div className="z-stat">
          <span>محاضرات ناقصة</span>
          <b className="tabular">{snap.undoneLecturesCount}</b>
          <i>{snap.platformBacklogHours}h متأخرات منصة</i>
        </div>
      </div>

      {/* رسمة المقارنة */}
      {cmp.hasLastWeek && (
        <div style={{ marginTop: 12 }}>
          <div className="z-head" style={{ marginBottom: 6 }}>
            <b style={{ fontSize: 12.5 }}>الأسبوع ده لحد دلوقتي مقابل نفس المدة</b>
            <span>{cmp.thisWeekSessions} جلسة مقابل {cmp.lastWeekSessions}</span>
          </div>
          <ZBarChart
            ariaLabel="ساعات الأسبوع الحالي مقابل الأسبوع اللي فات"
            unit="h"
            bars={[
              { label: 'اللي فات', value: cmp.lastWeekMins, display: hours(cmp.lastWeekMins) },
              { label: 'ده', value: cmp.thisWeekMins, display: hours(cmp.thisWeekMins), on: true }
            ]}
          />
        </div>
      )}

      {/* أقوى وأضعف مادة */}
      {(subjects.strongest || subjects.weakest) && (
        <div style={{ marginTop: 12 }}>
          <div className="z-head" style={{ marginBottom: 6 }}>
            <b style={{ fontSize: 12.5 }}>أقوى وأضعف مادة</b>
            <span>بالأرقام مش بالكلام</span>
          </div>
          {[subjects.strongest, subjects.weakest].filter(Boolean).map((r, i) => {
            const row = r as NonNullable<typeof subjects.strongest>;
            return (
              <div key={row.id} className="z-tl">
                <span className={`z-dot${i === 0 ? ' g' : ''}`} />
                <div>
                  <b>
                    {i === 0 ? 'أقوى' : 'أضعف'}: {row.name} · {row.avgPct === null ? 'مفيش درجات' : `${row.avgPct}%`}
                  </b>
                  <span>
                    {row.hours}h مذاكرة · تغطية الهدف {Math.round(row.coveragePct)}% · {row.pendingLectures} محاضرة ناقصة
                    {row.examsCount > 0 ? ` · ${row.examsCount} امتحان` : ''}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* اللي جاي */}
      <div style={{ marginTop: 12 }}>
        <div className="z-head" style={{ marginBottom: 6 }}>
          <b style={{ fontSize: 12.5 }}>اللي جاي</b>
          <span>أقرب {upcoming.length || 0} حاجة مستحقة</span>
        </div>
        {upcoming.length === 0 ? (
          <p className="z-sig-detail">مفيش حاجة مستحقة متسجلة بتواريخ.</p>
        ) : (
          upcoming.map((u, i) => (
            <div key={`${u.kind}-${i}`} className="z-row" style={{ padding: '6px 0', borderTop: '1px solid var(--z-line)' }}>
              <span style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                <CalendarClock size={12} style={{ color: 'var(--z-brand)' }} />
                {u.title}
              </span>
              <span className="tabular" style={{ fontSize: 11.5, color: 'var(--z-ink2)' }}>
                {u.date || 'بلا تاريخ'}
                {u.daysLeft !== null ? ` · ${u.daysLeft === 0 ? 'النهاردة' : u.daysLeft === 1 ? 'بكرة' : `فاضل ${u.daysLeft} يوم`}` : ''}
              </span>
            </div>
          ))
        )}
      </div>

      {/* التوصية الواحدة — أو مفيش */}
      {recommendation && (
        <div className="z-card" style={{ marginTop: 12, borderColor: 'var(--z-brand)' }}>
          <div className="z-head" style={{ marginBottom: 4 }}>
            <b style={{ fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Target size={13} style={{ color: 'var(--z-brand)' }} />
              {recommendation.title}
            </b>
          </div>
          <p className="z-hero-sub" style={{ margin: 0 }}>{recommendation.reason}</p>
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
          <RefreshCw size={13} />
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
