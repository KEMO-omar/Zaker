import { getExamPct, isPendingExam } from '../services/reportEngine';
import React, { useState } from 'react';
import { Subject, Session, ExamRecord, OfficialExam, WeeklyTask, Lecture } from '../types';
import { callAiChat } from '../services/api';
import {
  Bot,
  Volume2,
  Send,
  Save,
  AlertTriangle,
  Calendar,
  Zap,
  Sparkles,
  Clock,
  Pencil,
  CheckCircle2,
  RefreshCw,
  MessageSquare
} from 'lucide-react';

interface AISupervisorViewProps {
  sessions: Session[];
  subjects: Subject[];
  exams: ExamRecord[];
  officialExams?: OfficialExam[];
  weeklyTasks: WeeklyTask[];
  completedTaskIds: Set<string | number>;
  lectures?: Lecture[];
  customAiInstructions: string;
  onSaveCustomInstructions: (text: string) => void;
  onTriggerAudit: () => void;
  onOpenSchedule: () => void;
  onOpenInterrogation: () => void;
  onSpeak: (text: string) => void;
  auditReport: string;
  isAuditing: boolean;
  aiMood: {
    avatar: string;
    label: string;
    score: number;
    signals?: Array<{
      id: string;
      label: string;
      value: string;
      detail: string;
      points: number;
      max: number;
      tone: 'good' | 'warn' | 'bad' | 'neutral';
    }>;
    reason: string;
    speech: string;
  };
}

export const AISupervisorView: React.FC<AISupervisorViewProps> = ({
  sessions,
  subjects,
  exams,
  officialExams = [],
  weeklyTasks,
  completedTaskIds,
  lectures = [],
  customAiInstructions,
  onSaveCustomInstructions,
  onTriggerAudit,
  onOpenSchedule,
  onOpenInterrogation,
  onSpeak,
  auditReport,
  isAuditing,
  aiMood
}) => {
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'ai'; text: string; time: string }>>([
    {
      sender: 'ai',
      text: `أهلاً يا كريم. راداري شغال معاك على مدار الـ 24 ساعة لمراقبة تقدمك. مجموع تانية ثانوي مدمج مع تالتة، مفيش ثانية ولا درجة مسموح بتضييعها. اسألني عن أي مادة، أو متراكماتك، أو استشرني في تنظيم وقتك وسأوجهك فوراً.`,
      time: 'الآن'
    }
  ]);
  const [inputMsg, setInputMsg] = useState('');
  const [showReport, setShowReport] = useState<boolean>(false);
  const [isSending, setIsSending] = useState(false);
  const [directivesText, setDirectivesText] = useState(customAiInstructions);
  const [directivesSaved, setDirectivesSaved] = useState(false);

  const quickQuestions = [
    'تحليل متراكمات المنصات والسناتر الآن',
    'تقرير الامتحانات ودرجاتي حسب كل مادة',
    'قيّم ساعات مذاكرتي النهاردة والأسبوع',
    'وزعلي وقت المذاكرة المتبقي النهاردة'
  ];

  const handleSendMessage = async (userTextToSend?: string) => {
    const text = (userTextToSend || inputMsg).trim();
    if (!text || isSending) return;

    const timeNow = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    setInputMsg('');
    setChatMessages((prev) => [...prev, { sender: 'user', text, time: timeNow }]);
    setIsSending(true);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const currentDayOfWeek = now.getDay();
    const diffToSaturday = (currentDayOfWeek + 1) % 7;
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToSaturday).getTime();

    let todayMins = 0;
    let weekMins = 0;
    const subjTimes: Record<string, number> = {};
    subjects.forEach((s) => { subjTimes[s.id] = 0; });
    sessions.forEach((s) => {
      const ts = s.tsStart || (s.date ? new Date(s.date).getTime() : 0);
      const m = s.minutes || 0;
      if (ts >= startOfToday) todayMins += m;
      if (ts >= startOfWeek) weekMins += m;
      if (s.entries) {
        s.entries.forEach((e) => {
          if (e.subj && subjTimes[e.subj] !== undefined) {
            subjTimes[e.subj] += m / s.entries.length;
          }
        });
      } else if (s.subjId && subjTimes[s.subjId] !== undefined) {
        subjTimes[s.subjId] += m;
      }
    });

    const minutesSinceMidnight = now.getHours() * 60 + now.getMinutes();
    const sleepMins = 420;
    const elapsedAwakeMins = Math.max(minutesSinceMidnight - (now.getHours() < 7 ? 0 : sleepMins), 0);
    const wastedMins = Math.max(elapsedAwakeMins - todayMins, 0);

    const context = {
      sessions,
      subjects,
      lectures,
      officialExams,
      weeklyTasks,
      completedTaskIds: Array.from(completedTaskIds),
      todayStudyMins: todayMins,
      todayMins,
      weekMins,
      wastedMins,
      subjTimes,
      aiMood,
      examsCount: exams.filter((e) => !isPendingExam(e)).length,
      pendingExamsCount: exams.filter((e) => isPendingExam(e)).length,
      tasksCount: weeklyTasks.length,
      completedCount: completedTaskIds.size,
      exams: exams.map((e) => ({
        id: e.id,
        subjId: e.subjId,
        teacher: e.teacher,
        topic: e.topic,
        score: e.score,
        total: e.total,
        pct: getExamPct(e),
        date: e.date,
        notes: e.notes
      })),
      pendingTasks: weeklyTasks.filter((t) => !completedTaskIds.has(t.id) && !completedTaskIds.has(String(t.id))),
      lastReport: auditReport ? auditReport.slice(0, 300) : ''
    };

    const reply = await callAiChat(text, context, customAiInstructions);
    setChatMessages((prev) => [
      ...prev,
      {
        sender: 'ai',
        text: reply,
        time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
      }
    ]);
    setIsSending(false);
  };

  const handleSaveDirectives = () => {
    onSaveCustomInstructions(directivesText);
    setDirectivesSaved(true);
    setTimeout(() => setDirectivesSaved(false), 3000);
  };

  return (
    <section className="view-panel active z-dash">
      {/* المراقب: مزاج محسوب وإشاراته */}
      <div className="z-hero">
        <div className="z-row">
          <div className="z-mood-id">
            <span className="z-mood-av">{aiMood.score < 0 ? '⏳' : aiMood.avatar}</span>
            <div>
              <b>{aiMood.score < 0 ? 'بيقرأ بياناتك' : aiMood.label}</b>
              <span>
                رضا المراقب <strong className="tabular">{aiMood.score < 0 ? '—' : `${aiMood.score}%`}</strong>
              </span>
            </div>
          </div>
          <span className="z-hero-when">المستهدف: أوائل الجمهورية</span>
        </div>

        <div className="z-mood-bar">
          <i style={{ width: `${Math.max(aiMood.score, 0)}%` }} />
        </div>
        <p className="z-hero-sub">{aiMood.reason}</p>

        <div className="z-cta" style={{ flexWrap: 'wrap' }}>
          <button className="z-btn" onClick={onTriggerAudit} disabled={isAuditing}>
            {isAuditing ? <RefreshCw size={14} className="animate-spin" /> : <Zap size={14} />}
            <span>{isAuditing ? 'بيحلّل…' : 'حدّث التقرير'}</span>
          </button>
          <button className="z-btn ghost" onClick={onOpenInterrogation}>
            <AlertTriangle size={14} />
            <span>مساءلة المتراكمات</span>
          </button>
          <button className="z-btn ghost" onClick={onOpenSchedule}>
            <Clock size={14} />
            <span>جدول الساعات</span>
          </button>
          <button className="z-btn ghost" onClick={() => onSpeak(auditReport || aiMood.speech)}>
            <Volume2 size={14} />
            <span>استمع</span>
          </button>
        </div>
      </div>

      {/* الإشارات الستة — "ليه؟" مفتوحة على طول هنا */}
      <div className="z-card">
        <div className="z-head">
          <b>ليه المزاج كده؟</b>
          <span>{(aiMood.signals || []).length} إشارة من بياناتك</span>
        </div>
        <div className="z-signals" style={{ marginBottom: 0 }}>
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
          {!(aiMood.signals || []).length && <p className="z-sig-detail">لسه بيحسب الإشارات…</p>}
        </div>
      </div>

      {/* كلام المراقب */}
      {aiMood.speech && (
        <div className="z-card">
          <div className="z-head">
            <b>كلام المراقب</b>
            <button className="z-link" onClick={() => onSpeak(aiMood.speech)}>استمع</button>
          </div>
          <p className="z-hero-sub" style={{ margin: 0 }}>{aiMood.speech}</p>
        </div>
      )}

      {/* التقرير الشامل */}
      <div className="z-card">
        <div className="z-head">
          <b>التقرير الشامل</b>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <button className="z-link" onClick={() => setShowReport(!showReport)}>
              {showReport ? 'اقفل ▲' : 'اقرأ كامل ▼'}
            </button>
            <button className="z-link" onClick={() => onSpeak(auditReport || aiMood.speech)}>صوت</button>
          </div>
        </div>
        <div style={{ fontSize: 12.5, lineHeight: 1.85, color: 'var(--z-ink2)', whiteSpace: 'pre-wrap', maxHeight: showReport ? 460 : 96, overflowY: 'auto' }}>
          {auditReport || 'لسه مفيش تقرير محفوظ. اضغط «حدّث التقرير» فوق والمراقب هيحلّل بياناتك ويطلع تقرير بالتفاصيل.'}
        </div>
      </div>

      {/* تعليمات كريم */}
      <div className="z-card">
        <div className="z-head">
          <b>تعليماتك للمراقب</b>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {directivesSaved && (
              <span style={{ fontSize: 10.5, color: 'var(--z-good)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 3 }}>
                <CheckCircle2 size={11} /> ملزمة
              </span>
            )}
            <button className="z-btn" style={{ flex: '0 0 auto', padding: '5px 11px', fontSize: 11.5 }} onClick={handleSaveDirectives}>
              <Save size={12} />
              <span>حفظ وإلزام</span>
            </button>
          </div>
        </div>
        <textarea
          className="kareem-directives-textarea"
          style={{ width: '100%', minHeight: 66, fontSize: 12, borderRadius: 10, padding: 10, border: '1px solid var(--z-line)' }}
          value={directivesText}
          onChange={(e) => setDirectivesText(e.target.value)}
          placeholder="اكتب للمراقب كيف يعاتبك وبأي لهجة يتكلم..."
        />
      </div>

      {/* المحادثة */}
      <div className="z-card" style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="z-head">
          <b>محادثة المراقب</b>
          <span style={{ color: 'var(--z-brand)', fontWeight: 700 }}>متصل</span>
        </div>

        <div className="z-seg" style={{ overflowX: 'auto', marginBottom: 10 }}>
          {quickQuestions.map((q, idx) => (
            <button key={idx} className="z-seg-btn" style={{ flex: '0 0 auto', whiteSpace: 'nowrap', fontSize: 10.5 }} onClick={() => handleSendMessage(q)}>
              {q}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 9, maxHeight: 380, overflowY: 'auto', padding: '2px 0' }}>
          {chatMessages.map((msg, idx) => (
            <div
              key={idx}
              style={{
                alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '90%',
                background: msg.sender === 'user' ? 'var(--z-brand-soft)' : 'var(--z-card2)',
                border: `1px solid ${msg.sender === 'user' ? 'color-mix(in srgb, var(--z-brand) 35%, transparent)' : 'var(--z-line)'}`,
                borderRadius: 12,
                padding: '9px 12px',
                fontSize: 12,
                lineHeight: 1.7,
                color: 'var(--z-ink)'
              }}
            >
              <div className="z-row" style={{ marginBottom: 3 }}>
                <strong style={{ fontSize: 10, color: msg.sender === 'user' ? 'var(--z-brand)' : 'var(--z-info)' }}>
                  {msg.sender === 'user' ? 'كريم' : 'المراقب'}
                </strong>
                <span style={{ fontSize: 9, color: 'var(--z-ink3)' }}>{msg.time}</span>
              </div>
              <div style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</div>
            </div>
          ))}
          {isSending && (
            <div style={{ alignSelf: 'flex-start', background: 'var(--z-card2)', borderRadius: 12, padding: '8px 12px', fontSize: 11, color: 'var(--z-ink3)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <RefreshCw size={11} className="animate-spin" />
              <span>المراقب بيكتب…</span>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          style={{ display: 'flex', gap: 7, marginTop: 10 }}
        >
          <input
            type="text"
            className="input-field"
            style={{ margin: 0, flex: 1, fontSize: 12 }}
            placeholder="اكتب سؤالك أو أي مادة مقلقة..."
            value={inputMsg}
            onChange={(e) => setInputMsg(e.target.value)}
            disabled={isSending}
          />
          <button type="submit" className="z-btn" disabled={isSending || !inputMsg.trim()} style={{ flex: '0 0 auto', padding: '9px 13px' }}>
            <Send size={13} />
          </button>
        </form>
      </div>
    </section>
  );
};
