import React from 'react';

interface ZHeroProps {
  tag?: React.ReactNode;
  tagColor?: string;
  when?: React.ReactNode;
  title: string;
  sub?: React.ReactNode;
  big?: { value: React.ReactNode; label: string };
  side?: { value: React.ReactNode; label: string };
  extra?: React.ReactNode;
  cta?: React.ReactNode;
}

/**
 * رأس الشاشة في النظام البصري الجديد.
 * بيستخدم نفس مفردات الشاشات اللي اتحوّلت (z-hero / z-tag / z-timer / z-goal)
 * وكل رقم فيه جاي من نفس مصدر بيانات الشاشة — مفيش أرقام ثابتة.
 */
export const ZHero: React.FC<ZHeroProps> = ({ tag, tagColor, when, title, sub, big, side, extra, cta }) => (
  <div className="z-hero">
    {(tag || when) && (
      <div className="z-row">
        {tag && (
          <span className="z-tag" style={{ ['--c' as any]: tagColor || 'var(--z-brand)' } as React.CSSProperties}>
            {tag}
          </span>
        )}
        {when && <span className="z-hero-when">{when}</span>}
      </div>
    )}
    <h2>{title}</h2>
    {sub && <p className="z-hero-sub">{sub}</p>}
    {(big || side) && (
      <div className="z-hero-time">
        {big && (
          <div className="z-timer">
            <b className="tabular">{big.value}</b>
            <span>{big.label}</span>
          </div>
        )}
        {side && (
          <div className="z-goal">
            <b className="tabular">{side.value}</b>
            <span>{side.label}</span>
          </div>
        )}
      </div>
    )}
    {extra}
    {cta && <div className="z-cta">{cta}</div>}
  </div>
);
