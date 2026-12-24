import { Session, ExamRecord } from '../types';
import { getExamPct, isPendingExam } from './reportEngine';
import { computeStudyStreakStats } from '../utils/scheduleEngine';

/**
 * مكاسب حقيقية — كل واحدة محسوبة من البيانات، مفيش شارات مزخرفة.
 * لو الرقم مش موجود، البطاقة مش بتظهر.
 */
export interface Achievement {
  id: string;
  title: string;
  detail: string;
  /** 0..1 لو فيه تقدّم لمرحلة جاية */
  progress?: number;
}

const DAY = 24 * 60 * 60 * 1000;

export function computeAchievements(
  sessions: Session[],
  exams: ExamRecord[],
  nowMs: number = Date.now()
): Achievement[] {
  const out: Achievement[] = [];
  const streak = computeStudyStreakStats(sessions);

  if (streak.currentStreakDays >= 2) {
    out.push({
      id: 'streak',
      title: `سلسلة ${streak.currentStreakDays} يوم مذاكرة`,
      detail:
        streak.currentStreakDays >= streak.longestStreakDays
          ? 'أطول سلسلة سجلتها لحد دلوقتي'
          : `أطول سلسلة عندك ${streak.longestStreakDays} يوم`
    });
  }

  const totalMins = sessions.reduce((sum, s) => sum + (s.minutes || 0), 0);
  const totalHours = totalMins / 60;
  if (totalHours > 0) {
    const step = 50;
    const reached = Math.floor(totalHours / step) * step;
    const next = reached + step;
    out.push({
      id: 'hours',
      title: `${totalHours.toFixed(1)} ساعة مذاكرة من الأول`,
      detail: `المرحلة الجاية ${next}h — فاضل ${(next - totalHours).toFixed(1)}h`,
      progress: Math.min(1, Math.max(0, (totalHours - reached) / step))
    });
  }

  const graded = exams.filter((e) => !isPendingExam(e) && getExamPct(e) !== null);
  const over95 = graded.filter((e) => (getExamPct(e) as number) >= 95).length;
  if (graded.length > 0) {
    out.push({
      id: 'exams95',
      title: `${over95} من ${graded.length} ${graded.length === 1 ? 'امتحان' : 'امتحانات'} فوق 95%`,
      detail:
        over95 === 0
          ? 'لسه مفيش امتحان عدّى قاعدة الـ95%'
          : over95 === graded.length
            ? 'كل امتحاناتك المرصودة فوق القاعدة'
            : `نسبة النجاح في القاعدة ${Math.round((over95 / graded.length) * 100)}%`
    });
  }

  // أفضل أسبوع مسجّل
  const byWeek = new Map<number, number>();
  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfWeek = startOfToday - ((now.getDay() + 1) % 7) * DAY;
  sessions.forEach((s) => {
    const ts = s.tsStart || (s.date ? new Date(s.date).getTime() : 0);
    if (!ts) return;
    const wIdx = Math.floor((startOfWeek - ts) / (7 * DAY));
    byWeek.set(wIdx, (byWeek.get(wIdx) || 0) + (s.minutes || 0));
  });
  if (byWeek.size > 0) {
    let bestIdx = 0;
    let bestMins = 0;
    byWeek.forEach((mins, idx) => {
      if (mins > bestMins) {
        bestMins = mins;
        bestIdx = idx;
      }
    });
    const bestStart = startOfWeek - bestIdx * 7 * DAY;
    const label = new Date(bestStart).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
    out.push({
      id: 'bestweek',
      title: `أقوى أسبوع: ${(bestMins / 60).toFixed(1)}h`,
      detail: bestIdx === 0 ? 'الأسبوع الحالي هو الأقوى' : `أسبوع ${label}`
    });
  }

  return out;
}
