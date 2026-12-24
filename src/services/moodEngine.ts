import { Session, ExamRecord, WeeklyTask, Lecture, Subject } from '../types';
import { getExamPct, isPendingExam } from './reportEngine';
import { computeStudyStreakStats, computeBacklogHoursSummary } from '../utils/scheduleEngine';

/**
 * محرّك مزاج المراقب — حساب كامل من إشارات حقيقية.
 *
 * قواعد ثابتة:
 * - مفيش عشوائية ولا رقم محفوظ. نفس البيانات = نفس المزاج دايماً.
 * - كل نقطة في السكور ليها مصدرها من بيانات كريم، وبتظهر في "ليه؟" بنفس الأرقام.
 * - مفيش تجميل: لو الإشارة ضعيفة بتاخد نقطها الضعيفة وبتتكتب زي ما هي.
 */

export interface MoodSignal {
  id: string;
  label: string;
  /** الرقم الحقيقي المعروض، زي "0.8h من 6h" */
  value: string;
  /** سبب مختصر بالأرقام */
  detail: string;
  points: number;
  max: number;
  tone: 'good' | 'warn' | 'bad' | 'neutral';
}

export interface SupervisorMood {
  avatar: string;
  label: string;
  score: number;
  reason: string;
  speech: string;
  signals: MoodSignal[];
}

export interface MoodInput {
  sessions: Session[];
  exams: ExamRecord[];
  weeklyTasks: WeeklyTask[];
  completedTaskIds: Set<string | number> | Array<string | number>;
  lectures: Lecture[];
  subjects?: Subject[];
  nowMs: number;
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const toneOf = (ratio: number): MoodSignal['tone'] =>
  ratio >= 0.75 ? 'good' : ratio >= 0.45 ? 'warn' : ratio > 0 ? 'bad' : 'bad';

const DAY = 24 * 60 * 60 * 1000;
const WEEK_DAYS = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'] as const;

export function computeSupervisorMood(input: MoodInput): SupervisorMood {
  const { sessions, exams, weeklyTasks, lectures, nowMs } = input;
  const done = input.completedTaskIds instanceof Set
    ? input.completedTaskIds
    : new Set<string | number>(input.completedTaskIds || []);
  const isDone = (id: string | number) => done.has(id) || done.has(String(id));

  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const diffToSaturday = (now.getDay() + 1) % 7;
  const startOfWeek = startOfToday - diffToSaturday * DAY;
  const startOfPrevWeek = startOfWeek - 7 * DAY;
  // نفس المدة المنقضية من الأسبوع اللي فات — عشان المقارنة تبقى عادلة
  const prevWeekWindowEnd = startOfPrevWeek + Math.max(nowMs - startOfWeek, 1);
  const todayId = WEEK_DAYS[diffToSaturday];

  // ---------- الوقت ----------
  let todayMins = 0;
  let weekMins = 0;
  let prevWeekMins = 0;
  let allMins = 0;
  let latestTs = 0;
  const activeDays = new Set<string>();
  const dayKey = (ts: number) => {
    const d = new Date(ts);
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  };

  (sessions || []).forEach((s) => {
    const ts = s.tsStart || (s.date ? new Date(s.date).getTime() : 0);
    const m = s.minutes || 0;
    allMins += m;
    if (ts > latestTs) latestTs = ts;
    if (ts > 0) activeDays.add(dayKey(ts));
    if (ts >= startOfToday) todayMins += m;
    if (ts >= startOfWeek) weekMins += m;
    else if (ts >= startOfPrevWeek && ts < prevWeekWindowEnd) prevWeekMins += m;
  });

  // ---------- السلسلة: نفس المصدر اللي كل الشاشات بتقرأ منه ----------
  const streakStats = computeStudyStreakStats(sessions || []);
  const streak = streakStats.currentStreakDays;

  // ---------- الالتزام بخطة النهاردة ----------
  const todayTasks = (weeklyTasks || []).filter((t) => t.dayId === todayId);
  const todayDone = todayTasks.filter((t) => isDone(t.id)).length;
  const todayOpen = todayTasks.length - todayDone;

  // ---------- المتراكمات: نفس مصدر كارت الضغط في اللوحة ----------
  const backlogSummary = computeBacklogHoursSummary(lectures || [], weeklyTasks || [], done);
  const pendingLectures = backlogSummary.pendingLecturesCount;
  const pendingPlatform = backlogSummary.pendingPlatformLecturesCount;
  const pendingCenter = backlogSummary.pendingCenterLecturesCount;
  const openTasks = (weeklyTasks || []).filter((t) => !isDone(t.id)).length;

  // ---------- الامتحانات ----------
  const graded = (exams || []).filter((e) => !isPendingExam(e) && getExamPct(e) !== null);
  const pcts = graded.map((e) => getExamPct(e) as number);
  const avgExam = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : null;

  const daysInactive = latestTs > 0 ? Math.floor((nowMs - latestTs) / DAY) : 99;

  // ---------- النقط ----------
  const signals: MoodSignal[] = [];

  // 1) النهاردة مقابل هدف 6 ساعات — 30
  const todayRatio = clamp01(todayMins / 360);
  signals.push({
    id: 'today',
    label: 'النهاردة مقابل الهدف',
    value: `${(todayMins / 60).toFixed(1)}h من 6h`,
    detail: todayMins === 0 ? 'مفيش دقايق مسجلة النهاردة' : `${Math.round(todayRatio * 100)}% من الهدف اليومي`,
    points: Math.round(todayRatio * 30),
    max: 30,
    tone: toneOf(todayRatio)
  });

  // 2) الالتزام بخطة النهاردة — 18
  const planRatio = todayTasks.length > 0 ? todayDone / todayTasks.length : 0;
  signals.push({
    id: 'plan',
    label: 'الالتزام بخطة النهاردة',
    value: todayTasks.length > 0 ? `${todayDone} من ${todayTasks.length} مهمة` : 'مفيش مهام مسجلة',
    detail:
      todayTasks.length > 0
        ? todayOpen > 0
          ? `فاضل ${todayOpen} مهمة من خطة النهاردة`
          : 'قفلت خطة النهاردة كلها'
        : 'مفيش خطة مكتوبة النهاردة، فمفيش حاجة أقيسها',
    points: Math.round(planRatio * 18),
    max: 18,
    tone: todayTasks.length === 0 ? 'neutral' : toneOf(planRatio)
  });

  // 3) الانتظام (سلسلة الأيام) — 14
  const streakRatio = clamp01(streak / 7);
  signals.push({
    id: 'streak',
    label: 'الانتظام',
    value: streak === 0 ? 'مفيش سلسلة' : `سلسلة ${streak} يوم مذاكرة`,
    detail:
      streak === 0
        ? 'مفيش يومين مذاكرة ورا بعض'
        : `أطول سلسلة عندك ${streakStats.longestStreakDays} يوم · الهدف أسبوع كامل`,
    points: Math.round(streakRatio * 14),
    max: 14,
    tone: toneOf(streakRatio)
  });

  // 4) الأسبوع مقابل اللي فات — 10
  const weekDelta = weekMins - prevWeekMins;
  const weekRatio =
    prevWeekMins > 0 ? clamp01(0.5 + weekDelta / (2 * prevWeekMins)) : weekMins > 0 ? 0.7 : 0;
  signals.push({
    id: 'week',
    label: 'الأسبوع مقابل اللي فات',
    value: `${(weekMins / 60).toFixed(1)}h مقابل ${(prevWeekMins / 60).toFixed(1)}h`,
    detail:
      prevWeekMins === 0
        ? 'مفيش أسبوع سابق أقارن بيه'
        : weekDelta >= 0
          ? `زيادة ${(weekDelta / 60).toFixed(1)}h عن الأسبوع اللي فات`
          : `ناقص ${(Math.abs(weekDelta) / 60).toFixed(1)}h عن الأسبوع اللي فات`,
    points: Math.round(weekRatio * 10),
    max: 10,
    tone: prevWeekMins === 0 ? 'neutral' : toneOf(weekRatio)
  });

  // 5) الامتحانات — 16
  const examRatio = avgExam === null ? 0 : clamp01((avgExam - 60) / 35);
  signals.push({
    id: 'exams',
    label: 'نتايج الامتحانات',
    value: avgExam === null ? 'مفيش درجات' : `${Math.round(avgExam)}% متوسط ${pcts.length} امتحان`,
    detail:
      avgExam === null
        ? 'مفيش امتحان مرصود لسه'
        : avgExam >= 95
          ? 'فوق قاعدة الـ95%'
          : `${Math.round(95 - avgExam)}% تحت قاعدة الـ95%`,
    points: Math.round(examRatio * 16),
    max: 16,
    tone: avgExam === null ? 'neutral' : toneOf(examRatio)
  });

  // 6) ضغط المتراكمات — 12
  const pressure = pendingLectures + openTasks;
  const pressureRatio = clamp01(1 - pressure / 40);
  signals.push({
    id: 'backlog',
    label: 'ضغط المتراكمات',
    value: `${pendingLectures} محاضرة ناقصة + ${openTasks} مهمة (${openTasks - backlogSummary.backlogTasksCount} في الأسبوع و${backlogSummary.backlogTasksCount} في المتراكم)`,
    detail:
      pressure === 0
        ? 'مفيش متراكمات'
        : `${pendingPlatform} منصة و${pendingCenter} سنتر ناقصين، و${openTasks - backlogSummary.backlogTasksCount} مهمة لسه مفتوحة في جدول الأسبوع`,
    points: Math.round(pressureRatio * 12),
    max: 12,
    tone: pressure === 0 ? 'good' : toneOf(pressureRatio)
  });

  let score = signals.reduce((sum, s) => sum + s.points, 0);

  // الغياب الطويل بيسقّف السكور: مفيش مذاكرة = مفيش رضا
  if (daysInactive >= 3 && todayMins === 0) score = Math.min(score, 20);

  score = Math.max(0, Math.min(100, score));

  // ---------- اللقب ----------
  let label = 'مش راضي';
  let avatar = '🚨';
  if (daysInactive >= 3 && todayMins === 0) {
    label = 'غايب عني';
    avatar = '🚨';
  } else if (score >= 88) {
    label = 'راضي عنك';
    avatar = '🦁';
  } else if (score >= 74) {
    label = 'مطمّن عليك';
    avatar = '⚡';
  } else if (score >= 58) {
    label = 'متابع وقلقان';
    avatar = '👀';
  } else if (score >= 38) {
    label = 'مش عاجبه الإيقاع';
    avatar = '⚠️';
  } else {
    label = 'زعلان ومحاسبك';
    avatar = '🚨';
  }

  // ---------- "ليه؟" — أقوى إشارة وأضعف إشارة ----------
  const scored = signals.filter((s) => s.max > 0);
  const best = [...scored].sort((a, b) => b.points / b.max - a.points / a.max)[0];
  const worst = [...scored].sort((a, b) => a.points / a.max - b.points / b.max)[0];
  const reason =
    best && worst && best.id !== worst.id
      ? `أقوى حاجة عندك: ${best.label} (${best.value}) · أقل حاجة: ${worst.label} (${worst.value})`
      : best
        ? `${best.label}: ${best.value}`
        : 'مفيش بيانات كفاية أحكم بيها';

  // ---------- الكلام: رقم / سبب / الحاجة الوحيدة اللي تستاهل انتباه ----------
  // مفيش قوالب تحفيزية. كل جملة مربوطة برقم من بياناته، ولو مفيش حاجة تستاهل، مفيش جملة تالتة.
  const GOAL_MINS = 360;
  const metGoal = todayMins >= GOAL_MINS;
  const todaySessions = (sessions || []).filter((x) => {
    const ts = x.tsStart || (x.date ? new Date(x.date).getTime() : 0);
    return ts >= startOfToday;
  }).length;
  const sessionsWord = (n: number) => (n === 1 ? 'جلسة واحدة' : n === 2 ? 'جلستين' : n <= 10 ? `${n} جلسات` : `${n} جلسة`);
  const speechParts: string[] = [];

  // 1) الرقم
  if (todayMins === 0) {
    speechParts.push(
      daysInactive >= 1 && latestTs > 0
        ? `النهاردة 0 دقيقة، وآخر جلسة مسجلة كانت قبل ${daysInactive} يوم.`
        : 'النهاردة 0 دقيقة مذاكرة مسجلة.'
    );
  } else if (metGoal) {
    speechParts.push(
      `النهاردة ${(todayMins / 60).toFixed(1)} ساعة، وده ${((todayMins - GOAL_MINS) / 60).toFixed(1)} ساعة أكتر من هدف الـ6.`
    );
  } else {
    speechParts.push(
      `النهاردة ${(todayMins / 60).toFixed(1)} ساعة من 6، يعني ${Math.round((todayMins / GOAL_MINS) * 100)}%، وناقص ${((GOAL_MINS - todayMins) / 60).toFixed(1)} ساعة.`
    );
  }

  // 2) السبب — من الأرقام مش من المزاج
  if (todayMins === 0) {
    speechParts.push(
      todayTasks.length > 0
        ? `خطة النهاردة فيها ${todayTasks.length} مهمة، و${todayDone} منهم مقفولين.`
        : 'ومفيش خطة مكتوبة النهاردة أصلاً.'
    );
  } else if (metGoal) {
    speechParts.push(
      `${sessionsWord(todaySessions)}${weekDelta !== 0 && prevWeekMins > 0 ? `، والأسبوع ${weekDelta > 0 ? 'أعلى' : 'أقل'} من نفس المدة من اللي فات بـ${(Math.abs(weekDelta) / 60).toFixed(1)} ساعة` : ''}${todayTasks.length > 0 ? `، و${todayDone} من ${todayTasks.length} مهمة مقفولة` : ''}.`
    );
  } else {
    speechParts.push(
      `${sessionsWord(todaySessions)}${todayTasks.length > 0 ? `، و${todayOpen} مهمة من ${todayTasks.length} لسه مفتوحة` : ''}${
        weekDelta !== 0 && prevWeekMins > 0 ? `، والأسبوع ${weekDelta > 0 ? 'أعلى' : 'أقل'} من نفس المدة من اللي فات بـ${(Math.abs(weekDelta) / 60).toFixed(1)} ساعة` : ''
      }.`
    );
  }

  // 3) الحاجة الوحيدة اللي تستاهل انتباهه — أو سكوت
  const contradiction = metGoal && avgExam !== null && avgExam < 95;
  if (contradiction) {
    speechParts.push(
      `في تناقض: ساعاتك فوق الهدف (${(todayMins / 60).toFixed(1)}h) ومتوسط درجاتك ${Math.round(avgExam as number)}%، فاضل ${Math.round(95 - (avgExam as number))} نقطة للقاعدة.`
    );
  } else if (metGoal && pendingLectures > 0 && pendingPlatform >= 3) {
    speechParts.push(`أكبر رقم عندك مش النهاردة: ${pendingLectures} محاضرة ناقصة، منهم ${pendingPlatform} منصة.`);
  } else if (todayMins === 0 && pendingLectures > 0) {
    speechParts.push(`${pendingLectures} محاضرة ناقصة مستنية.`);
  }

  return { avatar, label, score, reason, speech: speechParts.join(' '), signals };
}
