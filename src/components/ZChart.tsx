import React from 'react';

export interface ZBar {
  label: string;
  value: number;
  /** النص اللي يظهر فوق العمود. لو مش موجود بيظهر الرقم نفسه. */
  display?: string;
  /** tooltip لما تحط الماوس */
  title?: string;
  /** لون العمود (لون المادة مثلاً) */
  color?: string;
  /** يبرز العمود ده (النهاردة / الأسبوع الحالي) */
  on?: boolean;
}

interface ZBarChartProps {
  bars: ZBar[];
  ariaLabel: string;
  /** أعلى قيمة في الرسم. لو مش موجودة بياخد أعلى عمود. */
  max?: number;
  unit?: string;
  gridlines?: boolean;
}

/**
 * رسم أعمدة بنفس مفردات النظام البصري الجديد (z-chart / z-col / z-days).
 * بياخد أرقام جاهزة من الشاشة اللي بيستخدمه — مفيش أي حساب أو رقم ثابت هنا.
 */
export const ZBarChart: React.FC<ZBarChartProps> = ({ bars, ariaLabel, max, unit = '', gridlines = true }) => {
  const peak = Math.max(1, max ?? Math.max(...bars.map((b) => b.value), 0));

  return (
    <>
      <div className="z-chart" role="img" aria-label={ariaLabel}>
        {gridlines && (
          <>
            <div className="z-gl" style={{ bottom: '33%' }} />
            <div className="z-gl" style={{ bottom: '66%' }} />
          </>
        )}
        {bars.map((b, i) => (
          <div
            key={`${b.label}-${i}`}
            className={`z-col${b.on ? ' on' : ''}`}
            title={b.title || `${b.label}: ${b.display ?? b.value}${unit}`}
          >
            <em>{b.display ?? (b.value > 0 ? b.value : '—')}</em>
            <u
              style={{
                height: `${Math.max(Math.round((b.value / peak) * 100), b.value > 0 ? 6 : 3)}%`,
                ...(b.color ? { background: b.color } : {})
              }}
            />
          </div>
        ))}
      </div>
      <div className="z-days">
        {bars.map((b, i) => (
          <div key={`d-${b.label}-${i}`}>{b.label}</div>
        ))}
      </div>
    </>
  );
};

export interface ZTrackRow {
  id: string;
  name: string;
  value: number;
  display: string;
  pct: number;
  color?: string;
  note?: string;
}

/**
 * صفوف نسبة أفقية — نفس شكل z-subj / z-track اللي في ثمرة المجهود.
 */
export const ZTrackList: React.FC<{ rows: ZTrackRow[]; empty?: string }> = ({ rows, empty }) => {
  if (rows.length === 0) return <p className="z-sig-detail">{empty || 'مفيش بيانات في الفترة دي.'}</p>;
  return (
    <>
      {rows.map((r) => (
        <div key={r.id} className="z-subj" style={{ ['--c' as any]: r.color || 'var(--z-brand)' } as React.CSSProperties}>
          <div className="z-row">
            <div className="z-subj-name">
              <i />
              <span>{r.name}</span>
            </div>
            <div className="z-subj-num">
              <b className="tabular">{r.display}</b>
              {r.note ? ` · ${r.note}` : ` · ${Math.round(r.pct)}%`}
            </div>
          </div>
          <div className="z-track">
            <i style={{ width: `${Math.max(0, Math.min(100, r.pct))}%` }} />
          </div>
        </div>
      ))}
    </>
  );
};
