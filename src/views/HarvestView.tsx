import React from 'react';
import { Session, Subject, ExamRecord, WeeklyTask, Lecture, ChangelogEntry } from '../types';
import { getExamPct, isPendingExam } from '../services/reportEngine';
import { ZBarChart } from '../components/ZChart';
import { Award, CalendarDays, Clock, Flame, TrendingUp, TrendingDown, BookOpen, CheckCircle2 } from 'lucide-react';

interface HarvestViewProps {
  sessions: Session[];
  subjects: Subject[];
  exams: ExamRecord[];
  weeklyTasks: WeeklyTask[];
  completedTaskIds: Set<string | number>;
  lectures?: Lecture[];
  changelog?: ChangelogEntry[];
}

type PeriodId = 'today' | 'week' | 'month' | 'all';

const DAY = 24 * 60 * 60 * 1000;

const PERIODS: Array<{ id: PeriodId; label: string }> = [
  { id: 'today', label: 'النهاردة' },
  { id: 'week', label: 'الأسبوع' },
  { id: 'month', label: 'الشهر' },
  { id: 'all', label: 'من الأول' }
];

const sessionTs = (s: Session) => s.tsStart || (s.date ? new Date(s.date).getTime() : 0);

const fmtHours = (mins: number) => (mins / 60).toFixed(1);
const fmtDate = (ts: number) => {
  const d = new Date(ts);
  return `${d.getDate()}/${d.getMonth() + 1}`;
};

export const HarvestView: React.FC<HarvestViewProps> = ({
  sessions,
  subjects,
  exams,
  weeklyTasks,
  completedTaskIds,
  lectures = [],
  changelog = []
}) => {
  const [period, setPeriod] = React.useState<PeriodId>('week');

  const now = new Date();
  const nowMs = now.getTime();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const diffToSaturday = (now.getDay() + 1) % 7;
  const startOfWeek = startOfToday - diffToSaturday * DAY;
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  const allTs = sessions.map(sessionTs).filter((t) => t > 0);
  const firstTs = allTs.length ? Math.min(...allTs) : startOfToday;

  const rangeOf = (p: PeriodId): { from: number; to: number } => {
    if (p === 'today') return { from: startOfToday, to: nowMs };
    if (p === 'week') return { from: startOfWeek, to: nowMs };
    if (p === 'month') return { from: startOfMonth, to: nowMs };
    return { from: firstTs, to: nowMs };
  };

  const { from, to } = rangeOf(period);
  const span = Math.max(to - from, DAY);
  const prevFrom = from - span;
  const prevTo = from;

  const inRange = (ts: number, a: number, b: number) => ts >= a && ts < b;

  const sessionsIn = sessions.filter((s) => inRange(sessionTs(s), from, to + 1));
  const sessionsPrev = sessions.filter((s) => inRange(sessionTs(s), prevFrom, prevTo));

  const minsIn = sessionsIn.reduce((sum, s) => sum + (s.minutes || 0), 0);
  const minsPrev = sessionsPrev.reduce((sum, s) => sum + (s.minutes || 0), 0);
  const delta = minsIn - minsPrev;

  const activeDays = new Set(
    sessionsIn.map((s) => {
      const d = new Date(sessionTs(s));
      return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    })
  ).size;

  const avgSession = sessionsIn.length ? Math.round(minsIn / sessionsIn.length) : 0;
  const longest = sessionsIn.reduce((max, s) => Math.max(max, s.minutes || 0), 0);

  // ---- المواد في الفترة ----
  const subjMins: Record<string, number> = {};
  subjects.forEach((s) => (subjMins[s.id] = 0));
  sessionsIn.forEach((s) => {
    const ts = sessionTs(s);
    if (!inRange(ts, from, to + 1)) return;
    if (Array.isArray(s.entries) && s.entries.length > 0) {
      const slice = (s.minutes || 0) / s.entries.length;
      s.entries.forEach((e) => {
        if (subjMins[e.subj] !== undefined) subjMins[e.subj] += slice;
      });
    } else if (s.subjId && subjMins[s.subjId] !== undefined) {
      subjMins[s.subjId] += s.minutes || 0;
    }
  });
  const subjRows = subjects
    .map((s) => ({ ...s, mins: Math.round(subjMins[s.id] || 0) }))
    .sort((a, b) => b.mins - a.mins);
  const subjTotal = subjRows.reduce((sum, s) => sum + s.mins, 0);

  // ---- مهام خلصت في الفترة (من سجل الإنجازات الحقيقي) ----
  const tasksDoneInPeriod = changelog.filter(
    (c) => c.action === 'complete' && c.entityType === 'task' && inRange(c.timestamp, from, to + 1)
  ).length;
  const tasksDonePrev = changelog.filter(
    (c) => c.action === 'complete' && c.entityType === 'task' && inRange(c.timestamp, prevFrom, prevTo)
  ).length;

  // ---- امتحانات الفترة ----
  const examsIn = exams.filter((e) => {
    const ts = e.date ? new Date(`${e.date}T00:00:00`).getTime() : 0;
    return ts > 0 && inRange(ts, from, to + 1);
  });
  const gradedIn = examsIn.filter((e) => !isPendingExam(e) && getExamPct(e) !== null);
  const avgIn = gradedIn.length
    ? Math.round(gradedIn.reduce((sum, e) => sum + (getExamPct(e) as number), 0) / gradedIn.length)
    : null;

  // ---- محاضرات اتقفلت (من السجل) ----
  const lecturesDone = changelog.filter(
    (c) => c.action === 'complete' && c.entityType === 'lecture' && inRange(c.timestamp, from, to + 1)
  ).length;

  // ---- آخر 8 أسابيع ----
  const weeks = Array.from({ length: 8 }).map((_, i) => {
    const wStart = startOfWeek - (7 - i) * 7 * DAY;
    const wEnd = wStart + 7 * DAY;
    const mins = sessions
      .filter((s) => inRange(sessionTs(s), wStart, wEnd))
      .reduce((sum, s) => sum + (s.minutes || 0), 0);
    return { start: wStart, mins, isCurrent: i === 7 };
  });
  const maxWeek = Math.max(1, ...weeks.map((w) => w.mins));
  // أنهي يوم في الأسبوع بيتذاكر فيه أكتر — مجموع كل الجلسات من الأول
  const weekdayMins = [0, 0, 0, 0, 0, 0, 0];
  sessions.forEach((s) => {
    const ts = sessionTs(s);
    if (!ts) return;
    weekdayMins[new Date(ts).getDay()] += s.minutes || 0;
  });
  const weekdayOrder = [6, 0, 1, 2, 3, 4, 5];
  const weekdayShort: Record<number, string> = { 6: 'سبت', 0: 'حد', 1: 'إتنين', 2: 'تلات', 3: 'أربع', 4: 'خميس', 5: 'جمعة' };
  const bestWeekdayIdx = weekdayOrder.reduce((best, idx) => (weekdayMins[idx] > weekdayMins[best] ? idx : best), 6);
  const bestWeek = weeks.reduce((best, w) => (w.mins > best.mins ? w : best), weeks[0]);

  const periodLabel = PERIODS.find((p) => p.id === period)?.label || '';
  const prevLabel = period === 'today' ? 'امبارح' : period === 'week' ? 'الأسبوع اللي فات' : period === 'month' ? 'الشهر اللي فات' : 'الفترة اللي قبلها';

  const pendingTasks = weeklyTasks.filter(
    (t) => !completedTaskIds.has(t.id) && !completedTaskIds.has(String(t.id))
  ).length;

  return (
    <section className="view-panel active z-dash">
      <div className="z-card" style={{ paddingBottom: 12 }}>
        <div className="z-head" style={{ marginBottom: 8 }}>
          <b style={{ fontSize: 15 }}>ثمرة المجهود</b>
          <span>أرقام من سجلك، مش تقديرات</span>
        </div>
        <div className="z-seg">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              className={`z-seg-btn${period === p.id ? ' on' : ''}`}
              onClick={() => setPeriod(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="z-hero-time" style={{ marginTop: 12 }}>
          <div className="z-timer">
            <b className="tabular">{fmtHours(minsIn)}</b>
            <span>ساعة في {periodLabel}</span>
          </div>
          <div className="z-goal">
            <b className={`tabular ${delta >= 0 ? 'z-up' : 'z-dn'}`} style={{ fontSize: 15 }}>
              {delta >= 0 ? '+' : '−'}{fmtHours(Math.abs(delta))}h
            </b>
            <span>عن {prevLabel} ({fmtHours(minsPrev)}h)</span>
          </div>
        </div>
        <p className="z-hero-sub" style={{ marginTop: 8 }}>
          {minsIn === 0
            ? `مفيش دقايق مسجلة في ${periodLabel} لسه.`
            : `${sessionsIn.length} جلسة على ${activeDays} ${activeDays === 1 ? 'يوم' : 'أيام'} · متوسط الجلسة ${avgSession} دقيقة · أطول جلسة ${Math.round(longest / 60 * 10) / 10}h`}
        </p>
      </div>

      <div className="z-stats">
        <div className="z-stat">
          <span>جلسات</span>
          <b className="tabular">{sessionsIn.length}</b>
          <i>في {periodLabel}</i>
        </div>
        <div className="z-stat">
          <span>أيام نشاط</span>
          <b className="tabular">{activeDays}</b>
          <i>يوم فيه مذاكرة</i>
        </div>
        <div className="z-stat">
          <span>مهام خلصتها</span>
          <b className="tabular">{tasksDoneInPeriod}</b>
          <i>{tasksDonePrev > 0 ? `مقابل ${tasksDonePrev} قبل كده` : 'من سجل الإنجازات'}</i>
        </div>
        <div className="z-stat">
          <span>محاضرات اتقفلت</span>
          <b className="tabular">{lecturesDone}</b>
          <i>في {periodLabel} من السجل</i>
        </div>
      </div>

      {/* آخر 8 أسابيع */}
      <div className="z-card">
        <div className="z-head">
          <b>آخر ٨ أسابيع</b>
          <span>الأعلى: {bestWeek.mins > 0 ? `${fmtHours(bestWeek.mins)}h · أسبوع ${fmtDate(bestWeek.start)}` : '—'}</span>
        </div>
        <div className="z-chart" role="img" aria-label="ساعات آخر ثمانية أسابيع">
          <div className="z-gl" style={{ bottom: '33%' }} />
          <div className="z-gl" style={{ bottom: '66%' }} />
          {weeks.map((w, i) => (
            <div key={w.start} className={`z-col${w.isCurrent ? ' on' : ''}`} title={`${fmtDate(w.start)}: ${fmtHours(w.mins)} ساعة`}>
              <em>{w.mins > 0 ? fmtHours(w.mins) : '—'}</em>
              <u style={{ height: `${Math.max(Math.round((w.mins / maxWeek) * 100), w.mins > 0 ? 6 : 3)}%` }} />
            </div>
          ))}
        </div>
        <div className="z-days">
          {weeks.map((w) => (
            <div key={w.start}>{fmtDate(w.start)}</div>
          ))}
        </div>
      </div>

      {/* أنهي يوم بتذاكر فيه */}
      <div className="z-card">
        <div className="z-head">
          <b>أنهي يوم بتذاكر فيه</b>
          <span>الأعلى: {weekdayMins[bestWeekdayIdx] > 0 ? `${weekdayShort[bestWeekdayIdx]} · ${fmtHours(weekdayMins[bestWeekdayIdx])}h` : '—'}</span>
        </div>
        <ZBarChart
          ariaLabel="مجموع ساعات المذاكرة لكل يوم في الأسبوع"
          unit="h"
          bars={weekdayOrder.map((idx) => ({
            label: weekdayShort[idx],
            value: weekdayMins[idx],
            display: weekdayMins[idx] > 0 ? fmtHours(weekdayMins[idx]) : '—',
            on: idx === bestWeekdayIdx && weekdayMins[idx] > 0
          }))}
        />
        <p className="z-sig-detail" style={{ marginTop: 6 }}>مجموع كل الجلسات المسجلة من أول ما بدأت، مش متوسط.</p>
      </div>

      {/* المواد */}
      <div className="z-card">
        <div className="z-head">
          <b>فين وقتك راح</b>
          <span>{periodLabel} · {fmtHours(subjTotal)}h موزعة</span>
        </div>
        {subjRows.map((s) => {
          const pct = subjTotal > 0 ? Math.round((s.mins / subjTotal) * 100) : 0;
          return (
            <div key={s.id} className="z-subj" style={{ ['--c' as any]: s.color } as React.CSSProperties}>
              <div className="z-row">
                <div className="z-subj-name">
                  <i />
                  <span>{s.name}</span>
                </div>
                <div className="z-subj-num">
                  <b className="tabular">{fmtHours(s.mins)}h</b> · {pct}%
                </div>
              </div>
              <div className="z-track">
                <i style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
        {subjTotal === 0 && <p className="z-sig-detail">مفيش توزيع مسجل في الفترة دي.</p>}
      </div>

      {/* الامتحانات في الفترة */}
      <div className="z-card">
        <div className="z-head">
          <b>امتحانات الفترة</b>
          <span>{examsIn.length} امتحان</span>
        </div>
        {examsIn.length === 0 ? (
          <p className="z-sig-detail">مفيش امتحانات متسجلة في {periodLabel}.</p>
        ) : (
          <>
            <div className="z-row" style={{ alignItems: 'flex-end' }}>
              <div className="z-big">
                <b className="tabular">{avgIn === null ? '—' : `${avgIn}%`}</b>
                <span>
                  {avgIn === null
                    ? 'مفيش درجات مرصودة'
                    : avgIn >= 95
                      ? 'فوق قاعدة الـ95%'
                      : `${95 - avgIn}% تحت قاعدة الـ95%`}
                </span>
              </div>
              <span className="z-hero-when">{gradedIn.length} مرصود · {examsIn.length - gradedIn.length} لم تُرصد</span>
            </div>
            <div className="z-scores">
              {gradedIn.map((e) => {
                const pct = getExamPct(e) || 0;
                const color = subjects.find((s) => s.id === e.subjId)?.color || 'var(--z-brand)';
                return (
                  <div key={e.id} className="z-score" style={{ ['--c' as any]: color } as React.CSSProperties} title={`${e.topic || ''} · ${pct}%`}>
                    <u style={{ height: `${Math.max(8, Math.round(pct * 0.42))}px` }} />
                    <span className="tabular">{pct}%</span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* خلاصة صادقة */}
      <div className="z-card">
        <div className="z-head">
          <b>الخلاصة</b>
          <span>بدون تجميل</span>
        </div>
        <div className="z-tl">
          <span className="z-dot" />
          <div>
            <b>{minsIn === 0 ? 'الفترة دي فاضية' : `${fmtHours(minsIn)} ساعة في ${periodLabel}`}</b>
            <span>
              {delta === 0
                ? 'زي الفترة اللي قبلها بالظبط'
                : delta > 0
                  ? `أحسن من ${prevLabel} بـ${fmtHours(delta)}h`
                  : `أقل من ${prevLabel} بـ${fmtHours(Math.abs(delta))}h`}
            </span>
          </div>
        </div>
        <div className="z-tl">
          <span className="z-dot g" />
          <div>
            <b>{subjRows[0]?.mins ? `أكتر مادة: ${subjRows[0].name} (${fmtHours(subjRows[0].mins)}h)` : 'مفيش مادة متسجلة'}</b>
            <span>
              {subjRows.length > 1 && subjRows[subjRows.length - 1].mins >= 0
                ? `أقل مادة: ${subjRows[subjRows.length - 1].name} (${fmtHours(subjRows[subjRows.length - 1].mins)}h)`
                : '—'}
            </span>
          </div>
        </div>
        <div className="z-tl">
          <span className="z-dot" />
          <div>
            <b>{tasksDoneInPeriod} مهمة خلصتها · {pendingTasks} لسه مفتوحة</b>
            <span>{lectures.length > 0 ? `المحاضرات الناقصة: ${lectures.filter((l) => !l.isDone).length}` : 'مفيش محاضرات مسجلة'}</span>
          </div>
        </div>
      </div>
    </section>
  );
};
