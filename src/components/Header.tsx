import React from 'react';
import { ThemeType, ViewTab } from '../types';
import {
  RotateCw,
  Clock,
  Zap,
  Download,
  Bot,
  Palette,
  FileDown,
  CloudUpload,
  Bell,
  WifiOff,
  Moon,
  Sun
} from 'lucide-react';
import type { ColorMode } from '../hooks/useColorMode';

interface HeaderProps {
  currentTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  theme: ThemeType;
  onThemeChange: (theme: ThemeType) => void;
  allTimeMinutes: number;
  aiMood: {
    avatar: string;
    label: string;
    score: number;
  };
  syncCountdown: number;
  isSyncing: boolean;
  onTriggerEmergencySync: () => void;
  onTriggerManualSync: () => void;
  onInstallPwa: () => void;
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
  onExportBackup?: () => Promise<void> | void;
  onSaveCloudBackup?: () => Promise<void> | void;
  isBackingUp?: boolean;
  isOnline?: boolean;
  hasPendingSync?: boolean;
  isInstalled?: boolean;
  colorMode: ColorMode;
  onToggleColorMode: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onSelectTab,
  theme,
  onThemeChange,
  allTimeMinutes,
  aiMood,
  syncCountdown,
  isSyncing,
  onTriggerEmergencySync,
  onTriggerManualSync,
  onInstallPwa,
  unreadNotificationsCount = 0,
  onOpenNotifications,
  onExportBackup,
  onSaveCloudBackup,
  isBackingUp = false,
  isOnline = true,
  hasPendingSync = false,
  isInstalled = false,
  colorMode,
  onToggleColorMode
}) => {
  const allHours = Math.floor(allTimeMinutes / 60);
  const allMins = Math.round(allTimeMinutes % 60);

  const countdownMins = Math.floor(syncCountdown / 60);
  const countdownSecs = syncCountdown % 60;
  const countdownFormatted = `${countdownMins < 10 ? '0' : ''}${countdownMins}:${countdownSecs < 10 ? '0' : ''}${countdownSecs}`;

  const handleExportBackup = async () => {
    if (onExportBackup) {
      await onExportBackup();
      return;
    }
    try {
      const now = new Date();
      const localYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const rawSessions = localStorage.getItem('kareem_sessions');
      const backupData = {
        exportedAt: now.toISOString(),
        sessions: rawSessions ? JSON.parse(rawSessions) : [],
        allTimeMinutes
      };
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kareem_study_backup_${localYmd}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (e) {}
  };

  return (
    <header className="app-header">
      <div className="brand-wrap">
        <div className="brand-icon" style={{
          background: 'transparent',
          padding: 0,
          overflow: 'hidden',
          width: 40,
          height: 40,
          borderRadius: 10,
          border: '1px solid var(--border-subtle)',
          boxShadow: '0 2px 10px rgba(0,0,0,0.3)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <img src="./logo.png" alt="شباب STUDY HUB" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        </div>
        <div>
          <div className="brand-title" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 900 }}>شباب</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-primary)', letterSpacing: 0.5 }}>STUDY HUB</span>
            <span style={{ fontWeight: 400, opacity: 0.65, fontSize: 13 }}>| د. كريم عمر</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="brand-sub">نظام التركيز والإنتاجية الدراسي</span>
            <button
              id="cloudStatusIndicator"
              className="sync-badge-btn"
              onClick={onTriggerManualSync}
              title={
                !isOnline
                  ? 'وضع عدم الاتصال: بياناتك محفوظة محلياً وستتزامن تلقائياً عند عودة النت'
                  : 'اضغط للمزامنة الفورية مع قاعدة البيانات السحابية'
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 11,
                padding: '3px 10px',
                borderRadius: 20,
                background: !isOnline
                  ? 'rgba(245, 158, 11, 0.14)'
                  : isSyncing
                  ? 'rgba(245, 158, 11, 0.12)'
                  : hasPendingSync
                  ? 'rgba(56, 189, 248, 0.14)'
                  : 'rgba(16, 185, 129, 0.12)',
                color: !isOnline
                  ? '#fbbf24'
                  : isSyncing
                  ? '#f59e0b'
                  : hasPendingSync
                  ? '#38bdf8'
                  : '#10b981',
                fontWeight: 700,
                border: `1px solid ${
                  !isOnline
                    ? 'rgba(245, 158, 11, 0.35)'
                    : isSyncing
                    ? 'rgba(245, 158, 11, 0.3)'
                    : hasPendingSync
                    ? 'rgba(56, 189, 248, 0.35)'
                    : 'rgba(16, 185, 129, 0.3)'
                }`,
                cursor: 'pointer'
              }}
            >
              {!isOnline ? (
                <WifiOff size={11} />
              ) : (
                <RotateCw size={11} className={isSyncing ? 'animate-spin' : ''} />
              )}
              <span>
                {!isOnline
                  ? 'بدون نت (محفوظ محلياً)'
                  : isSyncing
                  ? 'جاري المزامنة...'
                  : hasPendingSync
                  ? 'بانتظار المزامنة'
                  : 'متصل بالسحابة'}
              </span>
            </button>
            <span
              id="syncHourlyTimerBadge"
              className="sync-timer-badge"
              title="تحديث دوري كل 60 دقيقة لقاعدة البيانات لحفظ كافة التعديلات، أو اضغط الزر الطارئ للإرسال فوراً"
            >
              <Clock size={12} style={{ color: 'var(--text-muted)' }} />
              <span>القادمة:</span>
              <strong className="tabular">{countdownFormatted}</strong>
            </span>
          </div>
        </div>
      </div>

      <button
        id="colorModeToggle"
        className="z-mode-toggle"
        onClick={onToggleColorMode}
        title={colorMode === 'dark' ? 'التبديل للوضع النهاري' : 'التبديل للوضع الليلي'}
        aria-label={colorMode === 'dark' ? 'التبديل للوضع النهاري' : 'التبديل للوضع الليلي'}
      >
        {colorMode === 'dark' ? <Moon size={13} /> : <Sun size={13} />}
        <span>{colorMode === 'dark' ? 'الوضع الليلي' : 'الوضع النهاري'}</span>
      </button>

      <div className="header-actions">
        {/* Smart Notifications & Check-ins Bell */}
        {onOpenNotifications && (
          <button
            id="notificationsHeaderBtn"
            className="btn btn-sm"
            onClick={onOpenNotifications}
            title="التنبيهات الذكية ورسائل الاطمئنان وجدول النهاردة"
            style={{
              position: 'relative',
              borderColor: unreadNotificationsCount > 0 ? '#f59e0b' : 'var(--border-subtle)',
              color: unreadNotificationsCount > 0 ? '#fbbf24' : 'var(--text-main)',
              background: unreadNotificationsCount > 0 ? 'rgba(245, 158, 11, 0.12)' : undefined
            }}
          >
            <Bell size={14} style={{ color: unreadNotificationsCount > 0 ? '#fbbf24' : 'var(--accent-primary)' }} />
            <span>التنبيهات</span>
            {unreadNotificationsCount > 0 && (
              <span
                className="tabular"
                style={{
                  background: '#ef4444',
                  color: '#fff',
                  borderRadius: '99px',
                  fontSize: 10,
                  fontWeight: 800,
                  padding: '0 5px',
                  lineHeight: '16px'
                }}
              >
                {unreadNotificationsCount}
              </span>
            )}
          </button>
        )}

        {/* Emergency Sync & Call Button */}
        <button
          id="emergencySyncHeaderBtn"
          className="btn btn-sm btn-emergency-pulse"
          onClick={onTriggerEmergencySync}
          title="إرسال فوري للبيانات واستدعاء طارئ للمراقب"
        >
          <Zap size={14} style={{ color: 'var(--danger)' }} />
          <span>استدعاء طارئ</span>
        </button>

        {/* PWA Install Button (hidden automatically once installed in standalone mode) */}
        {!isInstalled && (
          <button
            id="pwaInstallHeaderBtn"
            className="btn btn-sm"
            onClick={onInstallPwa}
            title="تثبيت التطبيق على الكمبيوتر أو الموبايل للعمل بدون نت"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-main)' }}
          >
            <Download size={13} style={{ color: 'var(--accent-primary)' }} />
            <span>تثبيت التطبيق</span>
          </button>
        )}

        {/* Export Backup JSON Button (Full DB Download) */}
        <button
          className="btn btn-sm"
          onClick={handleExportBackup}
          disabled={isBackingUp}
          title="تحميل نسخة احتياطية كاملة (كل الجلسات والجدول والمحاضرات والامتحانات) كملف JSON"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-main)', whiteSpace: 'nowrap' }}
        >
          <FileDown size={13} style={{ color: 'var(--accent-secondary)' }} />
          <span>تصدير نسخة (JSON)</span>
        </button>

        {/* Dated Cloud Snapshot Button */}
        {onSaveCloudBackup && (
          <button
            className="btn btn-sm"
            onClick={onSaveCloudBackup}
            disabled={isBackingUp}
            title="حفظ نسخة احتياطية مؤرخة في السحابة وفي مجلد النسخ الاحتياطية"
            style={{ borderColor: 'rgba(16, 185, 129, 0.35)', color: '#10b981', whiteSpace: 'nowrap' }}
          >
            <CloudUpload size={13} />
            <span>{isBackingUp ? 'جارٍ الحفظ...' : 'حفظ سحابي بتاريخه'}</span>
          </button>
        )}

        {/* AI Supervisor Mood Quick Action */}
        <button
          id="aiSupervisorHeaderBtn"
          className="btn btn-sm ai-header-mood-btn"
          onClick={() => onSelectTab('aiSupervisorView')}
          title="المراقب الأكاديمي وإدارة الوقت"
        >
          <Bot size={14} style={{ color: 'var(--accent-primary)' }} />
          <span>
            المراقب: <strong style={{ color: 'var(--accent-primary)' }}>{aiMood.label}</strong>
          </span>
          {aiMood.score >= 0 && (
            <span className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)' }}>({aiMood.score}%)</span>
          )}
        </button>

        {/* All-Time Metric Badge */}
        <div
          id="headerAllTimeBadge"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            fontWeight: 700,
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
            padding: '6px 14px',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--text-main)'
          }}
        >
          <Clock size={13} style={{ color: 'var(--accent-primary)' }} />
          <span>
            كله في كله: <strong className="tabular" style={{ color: 'var(--accent-primary)' }}>{allHours}h {allMins < 10 ? `0${allMins}` : allMins}m</strong>
          </span>
        </div>

        {/* Theme Selection */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }}>
          <Palette size={14} style={{ color: 'var(--text-muted)' }} />
          <select
            id="themeSelect"
            className="btn btn-sm"
            value={theme}
            onChange={(e) => onThemeChange(e.target.value as ThemeType)}
            aria-label="اختيار المظهر"
            style={{ paddingRight: 8, paddingLeft: 8 }}
          >
            <option value="default">ساج هادئ (افتراضي)</option>
            <option value="indigo">نيلي نايت ديب</option>
            <option value="warm-sand">رمل دافئ كلاسيك</option>
            <option value="minimal-light">ضوء نهاري مريح</option>
          </select>
        </div>
      </div>
    </header>
  );
};
