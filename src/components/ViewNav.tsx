import React, { useEffect, useRef, useState } from 'react';
import { ViewTab } from '../types';
import {
  LayoutDashboard,
  Bot,
  CalendarCheck,
  BookOpen,
  GraduationCap,
  Timer,
  History,
  Grid,
  Hourglass,
  Gauge,
  Award
} from 'lucide-react';

interface ViewNavProps {
  currentTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
}

export const ViewNav: React.FC<ViewNavProps> = ({ currentTab, onSelectTab }) => {
  const navRef = useRef<HTMLElement>(null);
  const [isScrollable, setIsScrollable] = useState(false);

  // هل فيه تابات برّه الشاشة؟ لو أيوة بنميل حواف الشريط عشان يبان إنه بيتسحب
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const check = () => setIsScrollable(nav.scrollWidth - nav.clientWidth > 6);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // التاب النشط بيتوسّط الشريط تلقائياً، فاسمه بيبان كامل على الموبايل
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const el = nav.querySelector('.tab-btn.active') as HTMLElement | null;
    if (!el) return;
    const navRect = nav.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const delta = elRect.left + elRect.width / 2 - (navRect.left + navRect.width / 2);
    if (Math.abs(delta) > 4) nav.scrollBy({ left: delta, behavior: 'smooth' });
  }, [currentTab]);

  return (
    <nav className={`view-nav${isScrollable ? ' is-scrollable' : ''}`} aria-label="أقسام التطبيق" ref={navRef}>
      <button
        className={`tab-btn ${currentTab === 'dashView' ? 'active' : ''}`}
        onClick={() => onSelectTab('dashView')}
      >
        <LayoutDashboard size={16} />
        <span>لوحة المذاكرة</span>
      </button>

      <button
        className={`tab-btn ${currentTab === 'aiSupervisorView' ? 'active' : ''}`}
        onClick={() => onSelectTab('aiSupervisorView')}
      >
        <Bot size={16} />
        <span>المراقب الذكي وإدارة الوقت</span>
      </button>

      <button
        className={`tab-btn ${currentTab === 'weeklyView' ? 'active' : ''}`}
        onClick={() => onSelectTab('weeklyView')}
      >
        <CalendarCheck size={16} />
        <span>مهام الأسبوع والجدول</span>
      </button>

      <button
        className={`tab-btn ${currentTab === 'lecturesView' ? 'active' : ''}`}
        onClick={() => onSelectTab('lecturesView')}
      >
        <BookOpen size={16} />
        <span>محاضرات المنصات والسناتر</span>
      </button>

      <button
        className={`tab-btn ${currentTab === 'examsView' ? 'active' : ''}`}
        onClick={() => onSelectTab('examsView')}
      >
        <GraduationCap size={16} />
        <span>الامتحانات والتقييم</span>
      </button>

      <button
        className={`tab-btn ${currentTab === 'focusView' ? 'active' : ''}`}
        onClick={() => onSelectTab('focusView')}
      >
        <Timer size={16} />
        <span>غرفة التركيز</span>
      </button>

      <button
        className={`tab-btn ${currentTab === 'harvestView' ? 'active' : ''}`}
        onClick={() => onSelectTab('harvestView')}
        title="ثمرة المجهود: ساعات ومكاسب الفترات الحقيقية"
      >
        <Award size={16} />
        <span>ثمرة المجهود</span>
      </button>

      <button
        className={`tab-btn ${currentTab === 'wastedView' ? 'active' : ''}`}
        onClick={() => onSelectTab('wastedView')}
      >
        <Hourglass size={16} />
        <span>إدارة الوقت والدروس</span>
      </button>

      <button
        className={`tab-btn ${currentTab === 'logView' ? 'active' : ''}`}
        onClick={() => onSelectTab('logView')}
      >
        <History size={16} />
        <span>سجل الإنجازات</span>
      </button>

      <button
        className={`tab-btn ${currentTab === 'allTimeHeatmapView' ? 'active' : ''}`}
        onClick={() => onSelectTab('allTimeHeatmapView')}
        style={{
          borderLeft: currentTab === 'allTimeHeatmapView' ? 'none' : '1px solid var(--border-subtle)',
          color: currentTab === 'allTimeHeatmapView' ? 'var(--accent-primary)' : undefined
        }}
      >
        <Grid size={16} />
        <span>المصفوفة الكبرى (كل الأيام) ⚡</span>
      </button>

      <button
        className={`tab-btn ${currentTab === 'quickStatsView' ? 'active' : ''}`}
        onClick={() => onSelectTab('quickStatsView')}
        title="شاشة قراءة فقط لساعات اليوم والسلسلة والمتراكم (?view=stats)"
      >
        <Gauge size={16} />
        <span>ملخص الإحصائيات (قراءة فقط)</span>
      </button>
    </nav>
  );
};
