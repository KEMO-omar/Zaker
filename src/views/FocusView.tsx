import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { Subject, Session } from '../types';
import { ZBarChart } from '../components/ZChart';
import {
  Play,
  Pause,
  CheckCircle2,
  Coffee,
  Quote,
  Clock,
  RotateCcw,
  BookOpen,
  Zap,
  Flame,
  ShieldAlert
} from 'lucide-react';

interface FocusViewProps {
  subjects: Subject[];
  activeSubjId: string;
  onSelectSubject: (id: string) => void;
  taskNote: string;
  onTaskNoteChange: (note: string) => void;
  isRunning: boolean;
  elapsedSeconds: number;
  onStartTimer: () => void;
  onPauseTimer: () => void;
  onFinishSession: () => void;
  onCancelSession?: () => void;
  onOpenBreak: () => void;
  onOpenManualSession?: () => void;
  quotes: string[];
  /** جلسات المذاكرة — للرسم البياني لآخر ٧ أيام */
  sessions?: Session[];
}

export const FocusView: React.FC<FocusViewProps> = ({
  subjects,
  activeSubjId,
  onSelectSubject,
  taskNote,
  onTaskNoteChange,
  isRunning,
  elapsedSeconds,
  onStartTimer,
  onPauseTimer,
  onFinishSession,
  onCancelSession,
  onOpenBreak,
  onOpenManualSession,
  quotes,
  sessions = []
}) => {
  // كلام غرفة التركيز: من ملف motivation.json بتاع كريم (بييجي في prop quotes).
  // اختيار عشوائي حقيقي مع فتح الغرفة ومع بداية كل جلسة.
  // مفيش تكرار متتالي، ومفيش نفس الجملة مرتين في نفس الجلسة لحد ما القايمة تخلص.
  const [isRescueActive, setIsRescueActive] = useState<boolean>(false);
  const quotePool = (quotes || []).filter((q) => typeof q === 'string' && q.trim().length > 0);
  const [quoteIndex, setQuoteIndex] = useState<number>(-1);
  const usedQuotesRef = useRef<Set<number>>(new Set());
  const quoteIndexRef = useRef<number>(-1);
  quoteIndexRef.current = quoteIndex;

  const pickNextQuote = () => {
    const n = quotePool.length;
    if (n === 0) return;
    if (usedQuotesRef.current.size >= n) usedQuotesRef.current.clear();
    let next = Math.floor(Math.random() * n);
    let guard = 0;
    while ((next === quoteIndexRef.current || usedQuotesRef.current.has(next)) && guard < 80) {
      next = Math.floor(Math.random() * n);
      guard++;
    }
    usedQuotesRef.current.add(next);
    quoteIndexRef.current = next;
    setQuoteIndex(next);
  };

  useEffect(() => {
    if (quotePool.length > 0 && quoteIndex === -1) pickNextQuote();
  }, [quotePool.length]);

  const wasRunningRef = useRef(isRunning);
  useEffect(() => {
    if (isRunning && !wasRunningRef.current) pickNextQuote();
    wasRunningRef.current = isRunning;
  }, [isRunning]);

  const activeSubj = subjects.find((s) => s.id === activeSubjId) || subjects[0];

  // آخر ٧ أيام تركيز — من نفس الجلسات اللي بتتحسب في كل الشاشات
  const focusStartOfToday = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime();
  const focusLast7 = Array.from({ length: 7 }).map((_, i) => {
    const dayStart = focusStartOfToday - (6 - i) * 24 * 60 * 60 * 1000;
    const dayEnd = dayStart + 24 * 60 * 60 * 1000;
    const mins = sessions
      .filter((s) => {
        const ts = s.tsStart || (s.date ? new Date(s.date).getTime() : 0);
        return ts >= dayStart && ts < dayEnd;
      })
      .reduce((sum, s) => sum + (s.minutes || 0), 0);
    const d = new Date(dayStart);
    return { label: `${d.getDate()}/${d.getMonth() + 1}`, mins, isToday: i === 6 };
  });
  const focusWeekMins = focusLast7.reduce((sum, d) => sum + d.mins, 0);
  const focusActiveDays = focusLast7.filter((d) => d.mins > 0).length;

  const handleStartRescueSession = () => {
    pickNextQuote();
    setIsRescueActive(true);
    onTaskNoteChange(`🚨 جلسة إنقاذ طارئة: كسر حاجز التراكم في ${activeSubj.name} (25 دقيقة)`);
    if (!isRunning) {
      onStartTimer();
    }
  };

  const hours = Math.floor(elapsedSeconds / 3600);
  const minutes = Math.floor((elapsedSeconds % 3600) / 60);
  const seconds = elapsedSeconds % 60;

  const timeFormatted = `${hours > 0 ? `${hours < 10 ? '0' : ''}${hours}:` : ''}${minutes < 10 ? '0' : ''}${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;

  const handleFinish = () => {
    if (elapsedSeconds < 1) return;
    try {
      confetti({ particleCount: 50, spread: 70, origin: { y: 0.6 } });
    } catch (e) {}
    setIsRescueActive(false);
    onFinishSession();
  };

  return (
    <section className="view-panel active z-dash">
      {/* وضع الإنقاذ */}
      <div className="z-card" style={isRescueActive ? { borderColor: 'color-mix(in srgb, var(--z-bad) 45%, transparent)', background: 'color-mix(in srgb, var(--z-bad) 8%, var(--z-card))' } : undefined}>
        <div className="z-press">
          <div className="z-press-ic"><ShieldAlert size={18} /></div>
          <div style={{ flex: 1 }}>
            <b>{isRescueActive ? 'وضع الإنقاذ شغال' : 'حاسس بتراكم ومش عارف تبدأ منين؟'}</b>
            <p>
              {isRescueActive
                ? 'ركّز في الـ25 دقيقة دول بس، وانسى الباقي. خطوة واحدة ورا التانية.'
                : 'متفكرش في المية حاجة مرة واحدة. جلسة إنقاذ 25 دقيقة تكسر الوقفة.'}
            </p>
          </div>
        </div>
        {!isRescueActive && !isRunning && (
          <div className="z-cta">
            <button className="z-btn" onClick={handleStartRescueSession}>
              <Zap size={14} fill="currentColor" />
              <span>جلسة إنقاذ 25 دقيقة</span>
            </button>
          </div>
        )}
      </div>

      {/* الساعة */}
      <div className="z-hero" style={{ textAlign: 'center' }}>
        <div className="z-row" style={{ justifyContent: 'center', marginBottom: 4 }}>
          <span className="z-tag" style={{ ['--c' as any]: activeSubj.color } as React.CSSProperties}>
            {activeSubj.name}
          </span>
        </div>
        <div className="tabular" style={{ fontSize: 58, fontWeight: 900, letterSpacing: '-0.03em', lineHeight: 1.1, color: 'var(--z-ink)' }}>
          {timeFormatted}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, fontSize: 11.5, color: 'var(--z-ink2)', marginTop: 2 }}>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: isRunning ? 'var(--z-good)' : elapsedSeconds > 0 ? 'var(--z-warn)' : 'var(--z-line2)',
              boxShadow: isRunning ? '0 0 8px var(--z-good)' : 'none',
              display: 'inline-block'
            }}
          />
          <span style={{ fontWeight: 600 }}>
            {isRunning
              ? 'الجلسة جارية ومحفوظة في السحابة'
              : elapsedSeconds > 0
                ? 'الجلسة متوقفة ومحفوظة'
                : 'جاهز للبدء والحفظ الفوري'}
          </span>
        </div>

        <input
          type="text"
          className="input-field"
          style={{ width: '100%', textAlign: 'center', fontSize: 13, marginTop: 12 }}
          placeholder="اكتب عنوان الدرس أو المهمة المركزة..."
          value={taskNote}
          onChange={(e) => onTaskNoteChange(e.target.value)}
        />

        <div className="z-cta" style={{ flexWrap: 'wrap' }}>
          {!isRunning ? (
            <button className="z-btn" onClick={onStartTimer}>
              <Play size={15} fill="currentColor" />
              <span>ابدأ التركيز</span>
            </button>
          ) : (
            <button className="z-btn" onClick={onPauseTimer} style={{ background: 'var(--z-warn)', color: '#1a1204' }}>
              <Pause size={15} />
              <span>إيقاف مؤقت</span>
            </button>
          )}
          <button className="z-btn ghost" onClick={handleFinish} disabled={elapsedSeconds === 0}>
            <CheckCircle2 size={15} />
            <span>إنهاء وحفظ</span>
          </button>
        </div>

        <div className="z-cta" style={{ flexWrap: 'wrap', marginTop: 8 }}>
          {onCancelSession && elapsedSeconds > 0 && (
            <button className="z-btn ghost" onClick={onCancelSession} style={{ borderColor: 'color-mix(in srgb, var(--z-bad) 45%, transparent)', color: 'var(--z-bad)' }}>
              <RotateCcw size={14} />
              <span>إلغاء</span>
            </button>
          )}
          <button className="z-btn ghost" onClick={onOpenBreak}>
            <Coffee size={14} />
            <span>استراحة</span>
          </button>
          {onOpenManualSession && (
            <button className="z-btn ghost" onClick={onOpenManualSession}>
              <Clock size={14} />
              <span>جلسة يدوية</span>
            </button>
          )}
        </div>

        {activeSubj.notebookUrl && (
          <a href={activeSubj.notebookUrl} target="_blank" rel="noopener noreferrer" className="z-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: 10 }}>
            <BookOpen size={12} />
            <span>دفتر {activeSubj.name} في NotebookLM ↗</span>
          </a>
        )}
      </div>

      {/* المادة */}
      <div className="z-card">
        <div className="z-head">
          <b>تركيزك آخر ٧ أيام</b>
          <span>{(focusWeekMins / 60).toFixed(1)}h على {focusActiveDays} يوم</span>
        </div>
        <ZBarChart
          ariaLabel="دقائق التركيز في كل يوم من آخر سبعة أيام"
          unit="h"
          bars={focusLast7.map((d) => ({
            label: d.label,
            value: d.mins,
            display: d.mins > 0 ? (d.mins / 60).toFixed(1) : '—',
            on: d.isToday,
            title: `${d.label}: ${d.mins} دقيقة`
          }))}
        />
      </div>

      <div className="z-card">
        <div className="z-head">
          <b>المادة</b>
          <span>بتتحسب على الجلسة دي</span>
        </div>
        <div className="z-seg wrap">
          {subjects.map((s) => (
            <button
              key={s.id}
              className="z-seg-btn"
              onClick={() => onSelectSubject(s.id)}
              style={
                activeSubjId === s.id
                  ? { background: s.color, color: '#0b1212', fontWeight: 800 }
                  : { color: 'var(--z-ink2)' }
              }
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      <div className="quote-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '10px 12px', borderRadius: 12, border: '1px solid var(--z-line)' }}>
        <Quote size={14} style={{ color: 'var(--z-brand)', flexShrink: 0 }} />
        <span style={{ fontSize: 11.5, color: 'var(--z-ink2)', lineHeight: 1.6 }}>
          {(quoteIndex >= 0 && quotePool[quoteIndex]) || 'حلم كلية الطب بيتصنع في الساعات دي.'}
        </span>
      </div>
    </section>
  );
};
