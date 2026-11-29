import React from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';

interface OfflineIndicatorProps {
  isOnline: boolean;
  hasPendingSync: boolean;
  isSyncing: boolean;
  onSyncNow?: () => void;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  isOnline,
  hasPendingSync,
  isSyncing,
  onSyncNow
}) => {
  if (isOnline && !hasPendingSync) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 10,
        padding: '10px 16px',
        borderRadius: 12,
        marginBottom: 12,
        background: !isOnline ? 'rgba(245, 158, 11, 0.12)' : 'rgba(16, 185, 129, 0.12)',
        border: `1px solid ${!isOnline ? 'rgba(245, 158, 11, 0.4)' : 'rgba(16, 185, 129, 0.4)'}`,
        color: !isOnline ? '#fbbf24' : '#34d399',
        fontSize: 13,
        fontWeight: 700
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {!isOnline ? <WifiOff size={16} /> : <RefreshCw size={15} className={isSyncing ? 'animate-spin' : ''} />}
        <span>
          {!isOnline
            ? 'أنت تعمل الآن بدون إنترنت (Offline Mode) — كل جلساتك والجدول والمحاضرات محفوظة محلياً وستتزامن تلقائياً فور عودة النت.'
            : isSyncing
            ? 'عاد الإنترنت! جاري مزامنة تعديلاتك المحفوظة محلياً مع السحابة...'
            : 'توجد تعديلات محفوظة محلياً أثناء انقطاع الإنترنت — جاهزة للمزامنة الآن.'}
        </span>
      </div>

      {isOnline && hasPendingSync && onSyncNow && !isSyncing && (
        <button
          type="button"
          className="btn btn-sm"
          onClick={onSyncNow}
          style={{
            borderColor: 'rgba(16, 185, 129, 0.5)',
            color: '#10b981',
            fontWeight: 800,
            whiteSpace: 'nowrap'
          }}
        >
          <RefreshCw size={13} />
          <span>مزامنة التعديلات الآن</span>
        </button>
      )}
    </div>
  );
};
