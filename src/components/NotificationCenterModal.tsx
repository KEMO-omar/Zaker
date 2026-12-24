import React from 'react';
import { SmartNotificationItem, ViewTab } from '../types';
import { NotificationPrefs } from '../services/notifications';
import type { Achievement } from '../services/achievements';
import {
  Bell,
  BellRing,
  Clock,
  Award,
  Sparkles,
  CheckCheck,
  Trash2,
  Play,
  CalendarCheck,
  AlertTriangle,
  X
} from 'lucide-react';

interface NotificationCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: SmartNotificationItem[];
  prefs: NotificationPrefs;
  onUpdatePrefs: (prefs: NotificationPrefs) => void;
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onTriggerTestCheckIn: () => void;
  onRunAlertsNow: () => void;
  onNavigateToTab: (tab: ViewTab) => void;
  hoursSinceLastSession: number | null;
  achievements?: Achievement[];
}

const TYPE_META: Record<
  string,
  { color: string; icon: React.ReactNode; label: string }
> = {
  inactivity_12h: { color: 'var(--z-bad)', icon: <AlertTriangle size={14} />, label: 'إنذار انقطاع' },
  exam_alert: { color: 'var(--z-warn)', icon: <Award size={14} />, label: 'امتحان' },
  checkin: { color: 'var(--z-info)', icon: <Sparkles size={14} />, label: 'اطمئنان' },
  week_rollover: { color: 'var(--z-good)', icon: <CalendarCheck size={14} />, label: 'أسبوع جديد' },
  manual_focus: { color: 'var(--z-brand)', icon: <Bell size={14} />, label: 'تركيز' }
};

const timeLabel = (ts: number) => {
  const d = new Date(ts);
  const today = new Date();
  const sameDay =
    d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth() && d.getDate() === today.getDate();
  const time = d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  return sameDay ? `النهاردة ${time}` : `${d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })} · ${time}`;
};

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({
  isOpen,
  onClose,
  notifications,
  prefs,
  onUpdatePrefs,
  onMarkAllRead,
  onClearAll,
  onTriggerTestCheckIn,
  onRunAlertsNow,
  onNavigateToTab,
  hoursSinceLastSession,
  achievements = []
}) => {
  const [showSettings, setShowSettings] = React.useState(false);
  if (!isOpen) return null;

  const browserPermission =
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported';

  const handleEnableBrowserPush = async () => {
    if ('Notification' in window) {
      await Notification.requestPermission();
      onTriggerTestCheckIn();
    }
  };

  const unread = notifications.filter((n) => !n.read).length;
  const inactivityRisk = hoursSinceLastSession !== null && hoursSinceLastSession >= 12;

  return (
    <div className="modal-overlay show" onClick={onClose}>
      <div className="modal-box z-modal" onClick={(e) => e.stopPropagation()}>
        <div className="z-row" style={{ marginBottom: 12 }}>
          <div className="z-mood-id">
            <span className="z-mood-av" style={{ fontSize: 18 }}>
              <BellRing size={18} />
            </span>
            <div>
              <b>مركز التنبيهات</b>
              <span>
                {unread > 0 ? `${unread} جديد من ${notifications.length}` : `${notifications.length} تنبيه · كله مقروء`}
              </span>
            </div>
          </div>
          <button type="button" className="z-icon-btn" onClick={onClose} aria-label="إغلاق">
            <X size={17} />
          </button>
        </div>

        {/* حالة التنبيهات — سطرين بس */}
        <div className="z-notif-status">
          <div>
            <span>تنبيهات المتصفح</span>
            <b style={{ color: browserPermission === 'granted' ? 'var(--z-good)' : 'var(--z-warn)' }}>
              {browserPermission === 'granted' ? 'مفعّلة' : 'مقفولة'}
            </b>
          </div>
          {browserPermission !== 'granted' && browserPermission !== 'unsupported' && (
            <button type="button" className="z-link" onClick={handleEnableBrowserPush}>
              تفعيل
            </button>
          )}
          <div>
            <span>رادار ١٢ ساعة</span>
            <b style={{ color: inactivityRisk ? 'var(--z-bad)' : 'var(--z-ink)' }}>
              {hoursSinceLastSession === null ? 'مفيش جلسات' : `${hoursSinceLastSession.toFixed(1)}h من آخر جلسة`}
            </b>
          </div>
        </div>

        {/* مكاسب حقيقية */}
        {achievements.length > 0 && (
          <div className="z-ach">
            <div className="z-head" style={{ marginBottom: 8 }}>
              <b>مكاسب حقيقية</b>
              <span>من بياناتك</span>
            </div>
            {achievements.map((a) => (
              <div key={a.id} className="z-ach-item">
                <div className="z-row">
                  <strong>{a.title}</strong>
                  {a.progress !== undefined && (
                    <span className="tabular" style={{ fontSize: 10, color: 'var(--z-ink3)' }}>
                      {Math.round(a.progress * 100)}%
                    </span>
                  )}
                </div>
                <div className="z-sig-detail" style={{ marginTop: 2 }}>{a.detail}</div>
                {a.progress !== undefined && (
                  <div className="z-track" style={{ height: 4, marginTop: 6 }}>
                    <i style={{ width: `${Math.round(a.progress * 100)}%` }} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* السجل */}
        <div className="z-row" style={{ margin: '4px 0 8px' }}>
          <strong style={{ fontSize: 12.5, color: 'var(--z-ink)' }}>السجل</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            {notifications.length > 0 && (
              <button type="button" className="z-link" onClick={onMarkAllRead}>
                <CheckCheck size={12} style={{ verticalAlign: -2 }} /> مقروء
              </button>
            )}
            {notifications.length > 0 && (
              <button type="button" className="z-link" style={{ color: 'var(--z-bad)' }} onClick={onClearAll}>
                <Trash2 size={12} style={{ verticalAlign: -2 }} /> مسح
              </button>
            )}
          </div>
        </div>

        <div className="z-notif-list">
          {notifications.length === 0 ? (
            <p className="z-sig-detail" style={{ textAlign: 'center', padding: '18px 8px' }}>
              مفيش تنبيهات مسجلة. جرّب «رسالة اطمئنان بجدول النهاردة» تحت.
            </p>
          ) : (
            notifications.map((n) => {
              const meta = TYPE_META[n.type] || TYPE_META.manual_focus;
              return (
                <div key={n.id} className={`z-notif${n.read ? '' : ' unread'}`} style={{ ['--c' as any]: meta.color } as React.CSSProperties}>
                  <div className="z-row" style={{ marginBottom: 3 }}>
                    <strong className="z-notif-title">
                      <span style={{ color: meta.color, display: 'inline-flex' }}>{meta.icon}</span>
                      {n.title}
                    </strong>
                    <span className="z-notif-time">{timeLabel(n.timestamp)}</span>
                  </div>
                  <div className="z-notif-body">{n.body}</div>
                  {n.actionTab && (
                    <button
                      type="button"
                      className="z-btn ghost"
                      style={{ marginTop: 8, padding: '6px 10px', fontSize: 11 }}
                      onClick={() => {
                        onNavigateToTab(n.actionTab!);
                        onClose();
                      }}
                    >
                      <Play size={11} />
                      <span>{n.actionTab === 'focusView' ? 'ابدأ المذاكرة' : 'افتح الجدول'}</span>
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* الإعدادات — مطوية عشان المركز يفضل هادي */}
        <button type="button" className="z-link" style={{ marginTop: 10 }} onClick={() => setShowSettings(!showSettings)}>
          {showSettings ? 'اقفل الإعدادات ▲' : 'إعدادات التنبيهات ▼'}
        </button>

        {showSettings && (
          <div className="z-notif-settings">
            <div className="z-row" style={{ marginBottom: 8 }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--z-ink2)' }}>تكرار رسائل الاطمئنان</span>
              <select
                className="input-field"
                value={prefs.enabled ? String(prefs.intervalMinutes) : 'off'}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === 'off') onUpdatePrefs({ ...prefs, enabled: false });
                  else onUpdatePrefs({ ...prefs, enabled: true, intervalMinutes: Number(v) });
                }}
                style={{ width: 150, margin: 0, fontSize: 12 }}
              >
                <option value="30">كل ٣٠ دقيقة</option>
                <option value="60">كل ساعة</option>
                <option value="120">كل ساعتين</option>
                <option value="off">إيقاف</option>
              </select>
            </div>
            <label className="z-check">
              <input
                type="checkbox"
                checked={prefs.inactivity12hAlert}
                onChange={(e) => onUpdatePrefs({ ...prefs, inactivity12hAlert: e.target.checked })}
              />
              <span>إنذار ١٢ ساعة بدون مذاكرة</span>
            </label>
            <label className="z-check">
              <input
                type="checkbox"
                checked={prefs.preExamAlert}
                onChange={(e) => onUpdatePrefs({ ...prefs, preExamAlert: e.target.checked })}
              />
              <span>تنبيه قبل الامتحانات</span>
            </label>
            <label className="z-check">
              <input
                type="checkbox"
                checked={prefs.morningCheckIn}
                onChange={(e) => onUpdatePrefs({ ...prefs, morningCheckIn: e.target.checked })}
              />
              <span>رسالة الصبح بمهام اليوم</span>
            </label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
              <button type="button" className="z-btn" style={{ flex: '0 0 auto', padding: '8px 12px', fontSize: 11.5 }} onClick={onTriggerTestCheckIn}>
                <Sparkles size={13} />
                <span>رسالة اطمئنان بجدول النهاردة</span>
              </button>
              <button type="button" className="z-btn ghost" style={{ flex: '0 0 auto', padding: '8px 12px', fontSize: 11.5 }} onClick={onRunAlertsNow}>
                <Bell size={13} />
                <span>افحص الامتحانات والـ١٢ ساعة</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
