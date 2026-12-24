import { getExamPct, isPendingExam } from '../services/reportEngine';
import React from 'react';
import { Subject, Session, Exemption, ExamRecord, WeeklyTask, Lecture, ArchivedWeek, OfficialExam } from '../types';
import { Visualizer } from '../components/Visualizer';
import { PastWeeksAnalytics } from '../components/PastWeeksAnalytics';
import { computeBacklogHoursSummary, computeStudyStreakStats } from '../utils/scheduleEngine';
import {
  Clock,
  Calendar,
  CalendarDays,
  Activity,
  Zap,
  Sliders,
  Volume2,
  Bot,
  Sparkles,
  AlertTriangle,
  Play,
  ArrowUpRight,
  CheckCircle2,
  Target,
  Flame,
  Trophy,
  TrendingUp,
  Plus,
  History,
  BookOpen,
  BarChart3,
  ShieldAlert,
  Grid
} from 'lucide-react';

interface DashboardViewProps {
  sessions: Session[];
  subjects: Subject[];
  exemptions: Exemption[];
  exams: ExamRecord[];
  weeklyTasks: WeeklyTask[];
  completedTaskIds: Set<string | number>;
  lectures?: Lecture[];
  archivedWeeks?: ArchivedWeek[];
  officialExams?: OfficialExam[];
  customAiInstructions: string;
  onSaveCustomInstructions: (text: string) => void;
  onStartFocus: (subjId: string) => void;
  onOpenAiSchedule: () => void;
  onOpenInterrogation: () => void;
  onOpenEditSubjects: () => void;
  onTriggerAudit: () => void;
  onSpeakAi: () => void;
  onNavigateToView: (view: any) => void;
  onOpenManualSession?: () => void;
  aiMood: {
    avatar: string;
    label: string;
    score: number;
    reason: string;
    speech: string;
    signals?: Array<{
      id: string;
      label: string;
      value: string;
      detail: string;
      points: number;
      max: number;
      tone: 'good' | 'warn' | 'bad' | 'neutral';
    }>;
  };
  vizMode: 'spiral' | 'gauge' | 'bars';
  onVizModeChange: (mode: 'spiral' | 'gauge' | 'bars') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  sessions,
  subjects,
  exemptions,
  exams,
  weeklyTasks,
  completedTaskIds,
  lectures = [],
  archivedWeeks = [],
  officialExams = [],
  customAiInstructions,
  onSaveCustomInstructions,
  onStartFocus,
  onOpenAiSchedule,
  onOpenInterrogation,
  onOpenEditSubjects,
  onTriggerAudit,
  onSpeakAi,
  onNavigateToView,
  onOpenManualSession,
  aiMood,
  vizMode,
  onVizModeChange
}) => {
  const [directivesText, setDirectivesText] = React.useState(customAiInstructions);
  const [saveStatus, setSaveStatus] = React.useState<string | null>(null);
  const [whyOpen, setWhyOpen] = React.useState<boolean>(() => {
    try { return localStorage.getItem('kareem_mood_why_v1') === '1'; } catch { return false; }
  });
  React.useEffect(() => {
    try { localStorage.setItem('kareem_mood_why_v1', whyOpen ? '1' : '0'); } catch {}
  }, [whyOpen]);

  React.useEffect(() => {
    setDirectivesText(customAiInstructions);
  }, [customAiInstructions]);

  // Calculate Time Spans
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  // Egyptian academic week starts on Saturday (0=Sun, 6=Sat)
  const currentDayOfWeek = now.getDay();
  const diffToSaturday = (currentDayOfWeek + 1) % 7;
  const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToSaturday).getTime();

  let todayMins = 0;
  let todaySessionsCount = 0;
  let weekMins = 0;
  let weekSessionsCount = 0;
  let monthMins = 0;
  let monthSessionsCount = 0;
  let allTimeMins = 0;

  // 7-day schedule array
  const weekDays = [
    { id: 'sat', name: 'السبت', short: 'سبت', offset: 0, mins: 0 },
    { id: 'sun', name: 'الأحد', short: 'أحد', offset: 1, mins: 0 },
    { id: 'mon', name: 'الإثنين', short: 'إثنين', offset: 2, mins: 0 },
    { id: 'tue', name: 'الثلاثاء', short: 'ثلاثاء', offset: 3, mins: 0 },
    { id: 'wed', name: 'الأربعاء', short: 'أربعاء', offset: 4, mins: 0 },
    { id: 'thu', name: 'الخميس', short: 'خميس', offset: 5, mins: 0 },
    { id: 'fri', name: 'الجمعة', short: 'جمعة', offset: 6, mins: 0 },
  ];

  const activeDaysSet = new Set<string>();

  sessions.forEach((s) => {
    const ts = s.tsStart || (s.date ? new Date(s.date).getTime() : 0);
    const m = s.minutes || 0;
    allTimeMins += m;

    if (ts > 0) {
      const d = new Date(ts);
      activeDaysSet.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
    }

    if (ts >= startOfToday) {
      todayMins += m;
      todaySessionsCount += 1;
    }
    if (ts >= startOfWeek) {
      weekMins += m;
      weekSessionsCount += 1;
    }
    if (ts >= startOfMonth) {
      monthMins += m;
      monthSessionsCount += 1;
    }

    // Map into weekly 7-day breakdown
    if (ts >= startOfWeek && ts < startOfWeek + 7 * 24 * 60 * 60 * 1000) {
      const dayIdx = Math.floor((ts - startOfWeek) / (24 * 60 * 60 * 1000));
      if (dayIdx >= 0 && dayIdx < 7) {
        weekDays[dayIdx].mins += m;
      }
    }
  });

  const todayHours = (todayMins / 60).toFixed(1);
  const todayPct = Math.min(Math.round((todayMins / 360) * 100), 100);

  const weekHours = (weekMins / 60).toFixed(1);
  const weekPct = Math.min(Math.round((weekMins / 2100) * 100), 100);

  const monthHours = (monthMins / 60).toFixed(1);
  const monthTarget = 150;
  const monthPct = Math.min(Math.round((monthMins / (monthTarget * 60)) * 100), 100);
  const daysPassedInMonth = Math.max(now.getDate(), 1);
  const monthDailyAvgHours = ((monthMins / daysPassedInMonth) / 60).toFixed(1);

  const allTimeHours = (allTimeMins / 60).toFixed(1);
  const totalSessionsCount = sessions.length;
  const totalActiveDays = activeDaysSet.size || (sessions.length > 0 ? 1 : 0);
  const avgSessionMins = totalSessionsCount > 0 ? Math.round(allTimeMins / totalSessionsCount) : 0;

  // Earliest session
  const sortedAsc = [...sessions].filter(s => s.tsStart || s.date).sort((a, b) => (a.tsStart || 0) - (b.tsStart || 0));
  const earliestTs = sortedAsc[0]?.tsStart || (sortedAsc[0]?.date ? new Date(sortedAsc[0].date).getTime() : Date.now());
  const firstSessionDateFormatted = new Date(earliestTs).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' });

  // Wasted time calculations for today
  const minutesSinceMidnight = now.getHours() * 60 + now.getMinutes();
  const sleepMins = 420; // 7h sleep
  const elapsedAwakeMins = Math.max(minutesSinceMidnight - (now.getHours() < 7 ? 0 : sleepMins), 0);

  let todayExemptionMins = 0;
  exemptions.forEach((ex) => {
    if (ex.timestamp >= startOfToday) {
      todayExemptionMins += ex.minutes || 0;
    }
  });

  const wastedMins = Math.max(Math.round(elapsedAwakeMins - todayMins - todayExemptionMins), 0);
  const wastedHours = (wastedMins / 60).toFixed(1);
  const wastedPct = elapsedAwakeMins > 0 ? Math.min(Math.round((wastedMins / elapsedAwakeMins) * 100), 100) : 0;

  // Exam averages
  const examPcts = exams
    .filter((e) => !isPendingExam(e))
    .map((e) => getExamPct(e))
    .filter((p): p is number => p !== null);
  const pendingExamsCount = exams.filter((e) => isPendingExam(e)).length;
  const avgExamPct = examPcts.length > 0 ? Math.round(examPcts.reduce((a, b) => a + b, 0) / examPcts.length) : 0;

  // Productivity Score
  const productivityScore = Math.min(
    Math.round((todayMins / 360) * 50 + (avgExamPct / 100) * 35 + (1 - wastedMins / (elapsedAwakeMins || 1)) * 15),
    100
  );

  // Identify most needed subject
  const subjTimes: Record<string, number> = {};
  subjects.forEach((s) => { subjTimes[s.id] = 0; });
  sessions.forEach((s) => {
    if (s.entries) {
      s.entries.forEach((e) => {
        if (e.subj && subjTimes[e.subj] !== undefined) {
          subjTimes[e.subj] += s.minutes / s.entries.length;
        }
      });
    } else if (s.subjId && subjTimes[s.subjId] !== undefined) {
      subjTimes[s.subjId] += s.minutes;
    }
  });

  let minRatio = Infinity;
  let prioritySubjName = 'فيزياء';
  let prioritySubjId = 'physics';
  subjects.forEach((s) => {
    const ratio = (subjTimes[s.id] || 0) / (s.targetMinutes || 120);
    if (ratio < minRatio) {
      minRatio = ratio;
      prioritySubjName = s.name;
      prioritySubjId = s.id;
    }
  });

  const handleSaveDirectives = () => {
    onSaveCustomInstructions(directivesText);
    setSaveStatus('تم حفظ تعليماتك بنجاح!');
    setTimeout(() => setSaveStatus(null), 3000);
  };

  const streakStats = React.useMemo(() => computeStudyStreakStats(sessions), [sessions]);

  const backlogSummary = React.useMemo(
    () => computeBacklogHoursSummary(lectures, weeklyTasks, completedTaskIds),
    [lectures, weeklyTasks, completedTaskIds]
  );
  const undoneLecturesCount = backlogSummary.pendingLecturesCount;
  const undoneCenterCount = backlogSummary.pendingCenterLecturesCount;
  const undonePlatformCount = backlogSummary.pendingPlatformLecturesCount;
  const pendingTasksCount = weeklyTasks.filter((t) => !completedTaskIds.has(t.id) && !completedTaskIds.has(String(t.id))).length;
  const hwPartsText = [
    backlogSummary.homeworkPagesTotal > 0 ? `${backlogSummary.homeworkPagesTotal} صفحة واجب` : '',
    backlogSummary.homeworkQuestionsTotal > 0 ? `${backlogSummary.homeworkQuestionsTotal} سؤال واجب` : ''
  ].filter(Boolean).join(' + ');

  /* ---------- إضافات اللوحة الجديدة (كلها من نفس البيانات والحسابات) ---------- */
  const prevWeekStart = startOfWeek - 7 * 24 * 60 * 60 * 1000;
  let prevWeekMins = 0;
  sessions.forEach((s) => {
    const ts = s.tsStart || (s.date ? new Date(s.date).getTime() : 0);
    if (ts >= prevWeekStart && ts < startOfWeek) prevWeekMins += s.minutes || 0;
  });
  const prevWeekHours = (prevWeekMins / 60).toFixed(1);
  const weekDelta = Number(((weekMins - prevWeekMins) / 60).toFixed(1));

  const todayDay = weekDays[diffToSaturday];
  const isTaskDone = (id: string | number) => completedTaskIds.has(id) || completedTaskIds.has(String(id));
  const todayTasks = weeklyTasks
    .filter((t) => t.dayId === todayDay.id)
    .sort((a, b) => (a.slotIndex ?? 99) - (b.slotIndex ?? 99));
  const openTodayTasks = todayTasks.filter((t) => !isTaskDone(t.id));
  const nextTask = openTodayTasks[0];
  const afterNext = openTodayTasks.slice(1, 3);
  const heroSubj = subjects.find((s) => s.id === (nextTask?.subjId || prioritySubjId));
  const heroSubjId = heroSubj?.id || prioritySubjId;
  const heroSubjName = heroSubj?.name || prioritySubjName;
  const heroColor = heroSubj?.color || 'var(--z-brand)';
  const todayClock = `${Math.floor(todayMins / 60)}:${String(Math.round(todayMins % 60)).padStart(2, '0')}`;
  const maxDayMins = Math.max(6 * 60, ...weekDays.map((d) => d.mins));
  const bestDay = weekDays.reduce((best, d) => (d.mins > best.mins ? d : best), weekDays[0]);
  const stripDates = weekDays.map((_, i) => new Date(startOfWeek + i * 86400000).getDate());

  const parseEndMins = (t?: string) => {
    if (!t) return null;
    const m = t.match(/(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/);
    return m ? parseInt(m[3], 10) * 60 + parseInt(m[4], 10) : null;
  };
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const nextEnd = nextTask ? parseEndMins(nextTask.time) : null;
  const nextOverdue = nextEnd !== null && nextEnd < nowMins;

  let heroTag: string;
  let heroTitle: string;
  let heroSub: string;
  if (nextTask) {
    const rest = afterNext.length
      ? `بعدها: ${afterNext.map((t) => t.text).join(' · ')}`
      : 'آخر مهمة مفتوحة في جدول النهاردة';
    heroTag = nextOverdue ? `متأخر · ${heroSubjName}` : `التالي · ${heroSubjName}`;
    heroTitle = nextTask.text;
    heroSub = nextOverdue && nextTask.time
      ? `معادها ${nextTask.time} وعدّى — لسه مفتوحة · ${rest}`
      : rest;
  } else if (todayTasks.length > 0) {
    heroTag = `النهاردة · مكتمل`;
    heroTitle = `خلصت جدول النهاردة (${todayTasks.length} مهمة)`;
    heroSub = pendingTasksCount > 0
      ? `فاضل ${pendingTasksCount} مهمة في جدول الأسبوع — تقدر تنقل واحدة للنهاردة`
      : 'مفيش مهام مفتوحة في جدول الأسبوع';
  } else {
    heroTag = `أولويتك الآن · ${heroSubjName}`;
    heroTitle = `ابدأ في ${heroSubjName}`;
    heroSub = `مفيش مهمة متسجلة في جدول النهاردة · ${prioritySubjName} أقل مادة في نسبة التقدم لهدفها`;
  }

  const gradedExams = exams.filter((e) => !isPendingExam(e) && getExamPct(e) !== null);
  const pendingExams = exams.filter((e) => isPendingExam(e));
  const recentGraded = gradedExams.slice(-9);
  const subjColor = (subjId?: string) => subjects.find((s) => s.id === subjId)?.color || 'var(--z-brand)';

  const upcomingOfficial = (officialExams || [])
    .filter((e) => !!e.date)
    .map((e) => ({ ...e, ts: new Date(`${e.date}T00:00:00`).getTime() }))
    .filter((e) => e.ts >= startOfToday - 86400000)
    .sort((a, b) => a.ts - b.ts)
    .slice(0, 3);
  const fmtDay = (ts: number) => new Date(ts).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
  const daysTo = (ts: number) => Math.round((ts - startOfToday) / 86400000);
  const cssVar = (color: string) => ({ ['--c' as any]: color }) as React.CSSProperties;

  return (
    <section className="view-panel active z-dash">
      {/* شريط أيام الأسبوع — النهاردة محدّد */}
      <div className="z-strip">
        {weekDays.map((wd, idx) => (
          <div key={wd.id} className={`z-day${idx === diffToSaturday ? ' on' : ''}`}>
            <span>{wd.short}</span>
            <b className="tabular">{stripDates[idx]}</b>
            <span className={`z-day-dot${wd.mins > 0 ? ' has' : ''}`} />
          </div>
        ))}
      </div>

      {/* التالي — أهم حاجة في الشاشة */}
      <div className="z-hero">
        <div className="z-row">
          <span className="z-tag" style={cssVar(heroColor)}>{heroTag}</span>
          <span className="z-hero-when">
            {nextTask?.time
              ? nextTask.time
              : nextTask?.category === 'center'
                ? 'سنتر'
                : nextTask?.category === 'platform'
                  ? 'منصة'
                  : `${openTodayTasks.length} مهمة مفتوحة`}
          </span>
        </div>
        <h2>{heroTitle}</h2>
        <p className="z-hero-sub">{heroSub}</p>
        <div className="z-hero-time">
          <div className="z-timer">
            <b className="tabular">{todayClock}</b>
            <span>مذاكرة النهاردة</span>
          </div>
          <div className="z-goal">
            <b className="tabular">{todayHours}h</b>
            <span>من هدف 6 ساعات · {todayPct}%</span>
          </div>
        </div>
        <div className="z-bar">
          <i style={{ width: `${Math.max(todayPct, todayMins > 0 ? 3 : 0)}%` }} />
        </div>
        <div className="z-cta">
          <button className="z-btn" onClick={() => onStartFocus(heroSubjId)}>
            <Play size={15} fill="currentColor" />
            <span>ابدأ {heroSubjName}</span>
          </button>
          {onOpenManualSession && (
            <button className="z-btn ghost" onClick={onOpenManualSession}>
              <Plus size={15} />
              <span>سجّل جلسة</span>
            </button>
          )}
        </div>
      </div>

      {/* الأرقام الأساسية */}
      <div className="z-stats">
        <div className="z-stat">
          <span>النهاردة</span>
          <b className="tabular">{todayHours}<em>h</em></b>
          <i>{todayPct}% من 6h · {todaySessionsCount} جلسة</i>
        </div>
        <div className="z-stat">
          <span>الأسبوع</span>
          <b className="tabular">{weekHours}<em>h</em></b>
          <i>{weekPct}% من 35h · {weekSessionsCount} جلسة</i>
        </div>
        <div className="z-stat">
          <span>الشهر</span>
          <b className="tabular">{monthHours}<em>h</em></b>
          <i>{monthPct}% من {monthTarget}h · معدل {monthDailyAvgHours}h/يوم</i>
        </div>
        <div className="z-stat">
          <span>كله في كله</span>
          <b className="tabular">{allTimeHours}<em>h</em></b>
          <i>{totalSessionsCount} جلسة · {totalActiveDays} يوم نشاط</i>
        </div>
      </div>

      <div className="z-chips">
        <span>
          سلسلة <b className="tabular">{streakStats.currentStreakDays}</b> يوم مذاكرة
        </span>
        <span>
          أطول سلسلة <b className="tabular">{streakStats.longestStreakDays}</b> يوم
        </span>
        <span>
          أيام نشاط <b className="tabular">{streakStats.totalActiveDays}</b>
        </span>
        <span>
          متوسط الجلسة <b className="tabular">{avgSessionMins}</b> دقيقة
        </span>
      </div>

      {/* ساعات آخر ٧ أيام */}
      <div className="z-card">
        <div className="z-head">
          <b>ساعات آخر ٧ أيام</b>
          <span>الأعلى: {bestDay.short} {bestDay.mins > 0 ? `${(bestDay.mins / 60).toFixed(1)}h` : '—'}</span>
        </div>
        <div className="z-chart" role="img" aria-label="ساعات المذاكرة في أيام الأسبوع السبعة">
          <div className="z-gl" style={{ bottom: '33%' }} />
          <div className="z-gl" style={{ bottom: '66%' }} />
          {weekDays.map((wd, idx) => {
            const hours = wd.mins / 60;
            const h = Math.max(Math.round((wd.mins / maxDayMins) * 100), wd.mins > 0 ? 6 : 3);
            return (
              <div key={wd.id} className={`z-col${idx === diffToSaturday ? ' on' : ''}`} title={`${wd.name}: ${hours.toFixed(1)} ساعة`}>
                <em>{wd.mins > 0 ? hours.toFixed(1) : '—'}</em>
                <u style={{ height: `${h}%` }} />
              </div>
            );
          })}
        </div>
        <div className="z-days">
          {weekDays.map((wd) => (
            <div key={wd.id}>{wd.short}</div>
          ))}
        </div>
        <div className="z-wow">
          <div>
            <span>الأسبوع ده</span>
            <b className="tabular">{weekHours}h</b>
          </div>
          <div>
            <span>الأسبوع اللي فات</span>
            <b className="tabular">{prevWeekHours}h</b>
          </div>
          <div>
            <span>الفرق</span>
            <b className={`tabular ${weekDelta >= 0 ? 'z-up' : 'z-dn'}`}>
              {weekDelta >= 0 ? '+' : '−'}{Math.abs(weekDelta)}h
            </b>
          </div>
        </div>
      </div>

      {/* المواد: النهاردة مقابل الهدف اليومي */}
      <div className="z-card">
        <div className="z-head">
          <b>المواد النهاردة / الهدف</b>
          <button className="z-link" onClick={onOpenEditSubjects}>تعديل الأهداف</button>
        </div>
        {subjects.map((s) => {
          const totalMins = Math.round(subjTimes[s.id] || 0);
          const target = s.targetMinutes || 120;
          const todayMinsForSubj = sessions.reduce((sum, se) => {
            const ts = se.tsStart || (se.date ? new Date(se.date).getTime() : 0);
            if (ts < startOfToday) return sum;
            if (Array.isArray(se.entries) && se.entries.length > 0) {
              const slice = (se.minutes || 0) / se.entries.length;
              return sum + se.entries.filter((en) => en.subj === s.id).length * slice;
            }
            return se.subjId === s.id ? sum + (se.minutes || 0) : sum;
          }, 0);
          const mins = Math.round(todayMinsForSubj);
          const pct = Math.min(Math.round((mins / target) * 100), 100);
          return (
            <div key={s.id} className="z-subj" style={cssVar(s.color)}>
              <div className="z-row">
                <div className="z-subj-name">
                  <i />
                  <span>{s.name}</span>
                  {s.notebookUrl && (
                    <a href={s.notebookUrl} target="_blank" rel="noopener noreferrer" className="z-link" title={`فتح دفتر ${s.name} في NotebookLM`}>
                      NotebookLM ↗
                    </a>
                  )}
                </div>
                <div className="z-subj-num">
                  <b className="tabular">{(mins / 60).toFixed(1)}h</b> / {(target / 60).toFixed(1)}h
                </div>
              </div>
              <div className="z-track">
                <i style={{ width: `${pct}%` }} />
              </div>
              <div className="z-mini">
                <span>{pct}% من هدف النهاردة</span>
                <span className="tabular">إجمالي {(totalMins / 60).toFixed(1)}h</span>
              </div>
            </div>
          );
        })}
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--z-line)' }}>
          <div className="z-row" style={{ marginBottom: 8 }}>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--z-ink2)' }}>أوامرك المباشرة للمراقب:</span>
            <button className="z-btn" style={{ flex: '0 0 auto', padding: '5px 12px', fontSize: 11.5 }} onClick={handleSaveDirectives}>
              حفظ
            </button>
          </div>
          <textarea
            className="kareem-directives-textarea"
            style={{ width: '100%', minHeight: 56, fontSize: 12, borderRadius: 10, padding: 10, border: '1px solid var(--z-line)' }}
            value={directivesText}
            onChange={(e) => setDirectivesText(e.target.value)}
            placeholder="اكتب للمراقب كيف يعاتبك وبأي لهجة يتكلم..."
          />
          {saveStatus && <div style={{ fontSize: 11, color: 'var(--z-good)', marginTop: 4, fontWeight: 700 }}>{saveStatus}</div>}
        </div>
      </div>

      <div className="z-two">
        {/* الامتحانات */}
        <div className="z-card">
          <div className="z-head">
            <b>الامتحانات</b>
            <span>{examPcts.length} مرصود · {pendingExamsCount} لم تُرصد</span>
          </div>
          <div className="z-row" style={{ alignItems: 'flex-end' }}>
            <div className="z-big">
              <b className="tabular">{examPcts.length ? `${avgExamPct}%` : '—'}</b>
              <span>{examPcts.length === 0 ? 'لسه مفيش درجات' : avgExamPct >= 95 ? 'أوائل (فوق 95%)' : 'تحت هدف 95%'}</span>
            </div>
            <button className="z-link" onClick={() => onNavigateToView('examsView')}>كل الامتحانات ↗</button>
          </div>
          <div className="z-scores">
            {recentGraded.map((e) => {
              const pct = getExamPct(e) || 0;
              return (
                <div key={e.id} className="z-score" style={cssVar(subjColor(e.subjId))} title={`${e.topic || e.subjName || ''} · ${pct}%`}>
                  <u style={{ height: `${Math.max(8, Math.round(pct * 0.42))}px` }} />
                  <span className="tabular">{pct}%</span>
                </div>
              );
            })}
            {pendingExams.slice(0, 3).map((e) => (
              <div key={e.id} className="z-score pending" title={`${e.topic || e.subjName || ''} · لم تُرصد`}>
                <u style={{ height: 34 }} />
                <span>—</span>
              </div>
            ))}
          </div>
          {recentGraded.length === 0 && pendingExams.length === 0 && (
            <p style={{ fontSize: 11, color: 'var(--z-ink3)', margin: '8px 0 0' }}>مفيش امتحانات متسجلة لسه.</p>
          )}
        </div>

        {/* المتراكمات */}
        <div className="z-card">
          <div className="z-head">
            <b>ضغط المتراكمات</b>
            <span>بيانات لحظية</span>
          </div>
          <div className="z-press">
            <div className="z-press-ic"><ShieldAlert size={18} /></div>
            <div style={{ flex: 1 }}>
              <b className="tabular">{undoneLecturesCount} محاضرة ناقصة</b>
              <p>
                <b className="tabular">{undonePlatformCount}</b> منصة ({backlogSummary.lecturesTotalHours} ساعة) ·{' '}
                <b className="tabular">{undoneCenterCount}</b> سنتر · <b className="tabular">{pendingTasksCount - backlogSummary.backlogTasksCount}</b> مهمة في جدول الأسبوع و<b className="tabular">{backlogSummary.backlogTasksCount}</b> في المتراكم
                {hwPartsText ? <> · واجب: <b className="tabular">{hwPartsText}</b></> : null}
              </p>
            </div>
          </div>
          <div className="z-cta">
            <button className="z-btn" onClick={() => onStartFocus(prioritySubjId)}>
              <Zap size={14} fill="currentColor" />
              <span>إنقاذ 25 دقيقة · {prioritySubjName}</span>
            </button>
            <button className="z-btn ghost" onClick={onOpenInterrogation}>
              <span>مساءلة</span>
            </button>
          </div>
        </div>
      </div>

      {/* أقرب امتحانات رسمية */}
      {upcomingOfficial.length > 0 && (
        <div className="z-card">
          <div className="z-head">
            <b>أقرب امتحانات رسمية</b>
            <span>من جدولك</span>
          </div>
          {upcomingOfficial.map((e, i) => {
            const d = daysTo(e.ts);
            return (
              <div key={e.id} className="z-tl">
                <span className={`z-dot${i > 0 ? ' g' : ''}`} />
                <div>
                  <b>{e.title} — {subjects.find((s) => s.id === e.subjId)?.name || e.subjId}</b>
                  <span>
                    {fmtDay(e.ts)} · {e.period}
                    {d === 0 ? ' · النهاردة' : d === 1 ? ' · بكرة' : ` · بعد ${d} يوم`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* المراقب الأكاديمي — بيتبني في المرحلة اللي بعدها */}
{/* المراقب — مزاج محسوب من إشارات حقيقية، و"ليه؟" بالأرقام */}
      <div className="z-card z-mood">
        <div className="z-row">
          <div className="z-mood-id">
            <span className="z-mood-av">{aiMood.score < 0 ? '\u23f3' : aiMood.avatar}</span>
            <div>
              <b>{aiMood.score < 0 ? 'بيقرأ بياناتك' : aiMood.label}</b>
              <span>
                رضا المراقب <strong className="tabular">{aiMood.score < 0 ? '—' : `${aiMood.score}%`}</strong>
              </span>
            </div>
          </div>
          <button className="z-link" onClick={() => setWhyOpen(!whyOpen)}>
            {whyOpen ? 'اقفل ليه؟ ▲' : 'ليه؟ ▼'}
          </button>
        </div>
        <div className="z-mood-bar">
          <i style={{ width: `${Math.max(aiMood.score, 0)}%` }} />
        </div>
        <p className="z-mood-why">{aiMood.reason}</p>

        {whyOpen && (
          <div className="z-signals">
            {(aiMood.signals || []).map((sig) => {
              const pct = sig.max > 0 ? Math.round((sig.points / sig.max) * 100) : 0;
              const col =
                sig.tone === 'good' ? 'var(--z-good)' : sig.tone === 'warn' ? 'var(--z-warn)' : sig.tone === 'bad' ? 'var(--z-bad)' : 'var(--z-ink3)';
              return (
                <div key={sig.id} className="z-sig">
                  <div className="z-row">
                    <span className="z-sig-label">{sig.label}</span>
                    <span className="tabular" style={{ color: col, fontWeight: 800, fontSize: 11 }}>
                      {sig.points} من {sig.max}
                    </span>
                  </div>
                  <div className="z-sig-val">{sig.value}</div>
                  <div className="z-track" style={{ height: 5 }}>
                    <i style={{ width: `${pct}%`, background: col }} />
                  </div>
                  <div className="z-sig-detail">{sig.detail}</div>
                </div>
              );
            })}
            {!(aiMood.signals || []).length && (
              <p className="z-sig-detail">لسه بيحسب الإشارات من بياناتك…</p>
            )}
          </div>
        )}

        {aiMood.speech && <div className="z-speech">{aiMood.speech}</div>}

        <div className="z-mood-actions">
          <button className="z-btn ghost" onClick={onSpeakAi}>
            <Volume2 size={14} />
            <span>استمع</span>
          </button>
          <button className="z-btn ghost" onClick={onOpenInterrogation}>
            <AlertTriangle size={14} />
            <span>مساءلة</span>
          </button>
          <button className="z-btn ghost" onClick={onTriggerAudit}>
            <Zap size={14} />
            <span>التقرير الشامل</span>
          </button>
          <button className="z-btn ghost" onClick={onOpenAiSchedule}>
            <Clock size={14} />
            <span>جدول الساعات</span>
          </button>
          <button className="z-btn ghost" onClick={() => onNavigateToView('aiSupervisorView')}>
            <ArrowUpRight size={14} />
            <span>مركز التحكم</span>
          </button>
        </div>
      </div>

      {/* المخطط البصري */}
      <div className="z-card">
        <div className="z-head">
          <b>مخطط الساعات البصري</b>
          <div style={{ display: 'flex', gap: 4 }}>
            {(['spiral', 'gauge', 'bars'] as const).map((m) => (
              <button
                key={m}
                className="z-link"
                onClick={() => onVizModeChange(m)}
                style={{ opacity: vizMode === m ? 1 : 0.55, fontWeight: vizMode === m ? 900 : 700 }}
              >
                {m === 'spiral' ? 'حلزوني' : m === 'gauge' ? 'دائري' : 'أعمدة'}
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
          <Visualizer
            sessions={sessions}
            subjects={subjects}
            mode={vizMode}
            onModeChange={onVizModeChange}
            totalStudyMinutes={todayMins}
          />
        </div>
      </div>

{/* Quick Access to Dedicated All-Time Study Consistency Matrix */}
      <div className="card" style={{
        marginTop: 24,
        marginBottom: 16,
        padding: '16px 20px',
        background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.08), rgba(16, 185, 129, 0.06))',
        border: '1px solid rgba(56, 189, 248, 0.25)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 14
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(56, 189, 248, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-secondary)' }}>
            <Grid size={20} />
          </div>
          <div>
            <strong style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>المصفوفة الكبرى لتاريخ المذاكرة الشاملة (كل الأيام المسجلة)</span>
              <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 4, background: 'rgba(56, 189, 248, 0.2)', color: 'var(--accent-secondary)', fontWeight: 700 }}>صفحة مستقلة ⚡</span>
            </strong>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '3px 0 0', lineHeight: 1.4 }}>
              تعرض مصفوفة شاملة لكل يوم ذاكرت فيه منذ بدء العام مع تخزين محلي واتصال عند الطلب بالفايربيس.
            </p>
          </div>
        </div>

        <button
          className="btn btn-sm"
          onClick={() => onNavigateToView('allTimeHeatmapView')}
          style={{
            background: 'var(--accent-primary)',
            color: '#000',
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '8px 16px',
            borderRadius: 8
          }}
        >
          <span>فتح المصفوفة الكبرى لجميع الأيام ↗</span>
        </button>
      </div>
{/* Advanced Visual Stats & Past Weeks Deep Dive (35-Day Heatmap Kept Intact as Requested) */}
      <div>
        <PastWeeksAnalytics
          sessions={sessions}
          subjects={subjects}
          exams={exams}
          weeklyTasks={weeklyTasks}
          completedTaskIds={completedTaskIds}
          lectures={lectures}
          archivedWeeks={archivedWeeks}
          onStartFocus={onStartFocus}
        />
      </div>
    </section>
  );
};
