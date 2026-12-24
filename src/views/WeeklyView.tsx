import React, { useState } from 'react';
import { Subject, WeeklyTask, Session, ExamRecord, Lecture, ArchivedWeek, ChangelogEntry, OfficialExam } from '../types';
import { PastWeeksAnalytics } from '../components/PastWeeksAnalytics';
import { DynamicScheduleBoard } from '../components/DynamicScheduleBoard';
import { CalendarCheck, BarChart3 } from 'lucide-react';
import { ZHero } from '../components/ZHero';

interface WeeklyViewProps {
  tasks: WeeklyTask[];
  subjects: Subject[];
  completedTaskIds: Set<string | number>;
  onToggleTask: (taskId: string | number) => void;
  onOpenNewTaskModal: (initialDate?: string) => void;
  onOpenEditTask: (task: WeeklyTask) => void;
  onDeleteTask?: (taskId: string | number) => void;
  onUpdateAllTasks?: (tasks: WeeklyTask[]) => void;
  sessions?: Session[];
  exams?: ExamRecord[];
  lectures?: Lecture[];
  onStartFocus?: (subjId: string) => void;
  archivedWeeks?: ArchivedWeek[];
  onArchiveWeek?: (archive: ArchivedWeek, cleanTasks: WeeklyTask[]) => void;
  onOpenNotificationsCenter?: () => void;
  activeWeekStartKey?: string;
  changelog?: ChangelogEntry[];
  officialExams?: OfficialExam[];
  onLogEvent?: (entry: Omit<ChangelogEntry, 'id' | 'timestamp'>) => void;
}

export const WeeklyView: React.FC<WeeklyViewProps> = ({
  tasks,
  subjects,
  completedTaskIds,
  onToggleTask,
  onOpenNewTaskModal,
  onOpenEditTask,
  onDeleteTask,
  onUpdateAllTasks,
  sessions = [],
  exams = [],
  lectures = [],
  onStartFocus,
  archivedWeeks = [],
  onArchiveWeek,
  onOpenNotificationsCenter,
  activeWeekStartKey,
  changelog = [],
  officialExams = [],
  onLogEvent
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'tasks' | 'history'>('tasks');

  return (
    <section className="view-panel active z-dash">
      {/* العنوان والتبديل — نفس غلاف باقي الشاشات */}
      <ZHero
        tag="الجدول والمهام"
        when="حتى ١٥ خانة في اليوم"
        title="الجدول الأسبوعي والمهام"
        sub="كل تعديل وتاريخ وإنجاز بيتحفظ تلقائي"
        extra={
          <div className="z-seg">
            <button type="button" className={`z-seg-btn${activeSubTab === 'tasks' ? ' on' : ''}`} onClick={() => setActiveSubTab('tasks')}>
              <CalendarCheck size={13} style={{ verticalAlign: -2, marginInlineEnd: 4 }} />
              الجدول والمهام
            </button>
            <button type="button" className={`z-seg-btn${activeSubTab === 'history' ? ' on' : ''}`} onClick={() => setActiveSubTab('history')}>
              <BarChart3 size={13} style={{ verticalAlign: -2, marginInlineEnd: 4 }} />
              تحليلات سابقة
            </button>
          </div>
        }
      />

      {activeSubTab === 'tasks' && (
        <DynamicScheduleBoard
          tasks={tasks}
          subjects={subjects}
          completedTaskIds={completedTaskIds}
          onToggleTask={onToggleTask}
          onOpenNewTaskModal={() => onOpenNewTaskModal()}
          onOpenNewTaskForDate={(dateStr) => onOpenNewTaskModal(dateStr)}
          onOpenEditTask={onOpenEditTask}
          onDeleteTask={onDeleteTask}
          onUpdateAllTasks={onUpdateAllTasks}
          archivedWeeks={archivedWeeks}
          onArchiveWeek={onArchiveWeek}
          lectures={lectures}
          onOpenNotificationsCenter={onOpenNotificationsCenter}
          activeWeekStartKey={activeWeekStartKey}
          changelog={changelog}
          officialExams={officialExams}
          onLogEvent={onLogEvent}
        />
      )}

      {activeSubTab === 'history' && (
        <PastWeeksAnalytics
          sessions={sessions}
          subjects={subjects}
          exams={exams}
          weeklyTasks={tasks}
          completedTaskIds={completedTaskIds}
          lectures={lectures}
          archivedWeeks={archivedWeeks}
          onStartFocus={onStartFocus}
        />
      )}
    </section>
  );
};
