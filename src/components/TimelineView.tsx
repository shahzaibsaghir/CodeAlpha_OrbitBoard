import { useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import { PRIORITY_META, formatShortDate, isOverdue } from '../lib/format';
import type { BoardColumn, ProjectMember, Task } from '../types';
import { Avatar } from './Avatar';

interface TimelineViewProps {
  columns: BoardColumn[];
  tasks: Task[];
  members: ProjectMember[];
  onSelectTask: (taskId: string) => void;
}

function daysBetween(startIso: string, endIso: string): number {
  const a = new Date(`${startIso}T12:00:00Z`).getTime();
  const b = new Date(`${endIso}T12:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

function addDaysIso(baseIso: string, delta: number): string {
  const d = new Date(`${baseIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function TimelineView({ columns, tasks, members, onSelectTask }: TimelineViewProps) {
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const colMap = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns]);
  const memberMap = useMemo(() => new Map(members.map((m) => [m.userId, m.user])), [members]);

  const scheduled = useMemo(
    () =>
      tasks
        .filter((t) => t.startDate || t.dueDate)
        .map((t) => {
          const end = t.dueDate ?? addDaysIso(t.startDate!, 4);
          const start = t.startDate ?? addDaysIso(end, -4);
          return { task: t, start: start <= end ? start : end, end: end >= start ? end : start };
        })
        .sort((a, b) => a.start.localeCompare(b.start)),
    [tasks]
  );

  const windowStart = addDaysIso(todayIso, -10);
  const totalDays = 32;
  const days = useMemo(
    () => Array.from({ length: totalDays }, (_, i) => addDaysIso(windowStart, i)),
    [windowStart]
  );

  const todayOffsetPct = (daysBetween(windowStart, todayIso) / totalDays) * 100;
  const dayWidthPx = 42;
  const gridWidthPx = totalDays * dayWidthPx;

  return (
    <div className="flex h-full flex-col overflow-hidden px-5 pb-6 pt-4 animate-view-switch">
      <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-[#1F2533] bg-[#11141B]">
        <div className="flex-1 overflow-auto">
          <div style={{ minWidth: `${260 + gridWidthPx}px` }}>
            {/* Header row */}
            <div className="sticky top-0 z-20 flex border-b border-[#1F2533] bg-[#131722]">
              <div className="sticky left-0 z-30 w-[260px] shrink-0 border-r border-[#1F2533] bg-[#131722] px-4 py-3 text-[11px] font-medium text-[#7D879E]">
                Task & Status
              </div>
              <div className="relative flex" style={{ width: `${gridWidthPx}px` }}>
                {days.map((d) => {
                  const isToday = d === todayIso;
                  const label = d.slice(8);
                  const showMonth = label === '01' || d === windowStart;
                  const dateObj = new Date(`${d}T12:00:00Z`);
                  const monthShort = dateObj.toLocaleDateString('en-US', {
                    month: 'short',
                    timeZone: 'UTC',
                  });
                  return (
                    <div
                      key={d}
                      style={{ width: `${dayWidthPx}px` }}
                      className={`flex shrink-0 flex-col items-center justify-center border-r border-[#1A1F2B] py-2 font-mono text-[10px] tabular-nums ${
                        isToday ? 'bg-[#5B7CFA]/15 text-[#9BB0FF]' : 'text-[#6F7B94]'
                      }`}
                    >
                      <span className="h-3 text-[9px] text-[#5B667C]">
                        {showMonth ? monthShort : ''}
                      </span>
                      <span>{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Task rows */}
            <div className="divide-y divide-[#1A202C]">
              {scheduled.map(({ task, start, end }) => {
                const col = colMap.get(task.columnId);
                const assignee = task.assigneeId ? memberMap.get(task.assigneeId) : undefined;
                const pMeta = PRIORITY_META[task.priority];
                const overdue = isOverdue(task.dueDate, col?.category === 'done');

                const startIdx = Math.max(0, daysBetween(windowStart, start));
                const endIdx = Math.min(totalDays, daysBetween(windowStart, end) + 1);
                const spanDays = Math.max(1, endIdx - startIdx);
                const leftPx = startIdx * dayWidthPx + 4;
                const widthPx = Math.max(34, spanDays * dayWidthPx - 8);

                const barTone = task.isBlocked
                  ? 'border-[#EF4444]/60 bg-[#EF4444]/18 text-[#FECACA]'
                  : col?.category === 'done'
                    ? 'border-[#22C55E]/45 bg-[#22C55E]/14 text-[#BBF7D0]'
                    : 'border-[#5B7CFA]/50 bg-[#5B7CFA]/18 text-[#DCE5FF]';

                return (
                  <div key={task.id} className="flex hover:bg-[#151A25]">
                    <button
                      type="button"
                      onClick={() => onSelectTask(task.id)}
                      className="sticky left-0 z-10 flex w-[260px] shrink-0 items-center gap-2.5 border-r border-[#1F2533] bg-[#11141B] px-4 py-3 text-left hover:bg-[#171C28]"
                    >
                      {assignee ? (
                        <Avatar name={assignee.name} src={assignee.avatarUrl} size="xs" />
                      ) : (
                        <span className="h-5 w-5 shrink-0 rounded-full border border-dashed border-[#343D52]" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-[#EDF0F7]">{task.title}</p>
                        <p className="flex items-center gap-1.5 text-[11px] text-[#788299]">
                          <span className="font-mono">{task.key}</span>
                          <span aria-hidden="true">·</span>
                          <span>{col?.title ?? '—'}</span>
                        </p>
                      </div>
                    </button>

                    <div
                      className="relative flex items-center"
                      style={{ width: `${gridWidthPx}px`, height: '54px' }}
                    >
                      {/* Vertical today marker */}
                      <div
                        style={{ left: `${todayOffsetPct}%` }}
                        className="pointer-events-none absolute inset-y-0 w-px bg-[#5B7CFA]/45"
                      />

                      <button
                        type="button"
                        onClick={() => onSelectTask(task.id)}
                        style={{ left: `${leftPx}px`, width: `${widthPx}px` }}
                        title={`${task.key} · ${formatShortDate(start)} – ${formatShortDate(end)}`}
                        className={`absolute flex h-8 items-center justify-between gap-2 overflow-hidden rounded-md border px-2.5 text-left text-[11px] font-medium transition-transform hover:-translate-y-0.5 ${barTone}`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5 truncate">
                          {task.isBlocked && <AlertTriangle className="h-3 w-3 shrink-0" />}
                          <span className="truncate">{task.key}</span>
                        </span>
                        <span className={`shrink-0 font-mono text-[10px] ${overdue ? 'text-[#FCA5A5]' : 'opacity-80'}`}>
                          {pMeta.label}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}

              {scheduled.length === 0 && (
                <div className="px-6 py-12 text-center text-sm text-[#788299]">
                  Add start or due dates to tasks to plot them on the timeline.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
