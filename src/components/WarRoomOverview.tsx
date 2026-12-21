import { AlertTriangle, ArrowUpRight, CheckCircle2, X } from 'lucide-react';
import { isOverdue } from '../lib/format';
import type { BoardColumn, Task } from '../types';

interface WarRoomOverviewProps {
  columns: BoardColumn[];
  tasks: Task[];
  onClose: () => void;
  onFocusColumn: (columnId: string) => void;
  onSelectTask: (taskId: string) => void;
}

export function WarRoomOverview({
  columns,
  tasks,
  onClose,
  onFocusColumn,
  onSelectTask,
}: WarRoomOverviewProps) {
  const doneColIds = new Set(columns.filter((c) => c.category === 'done').map((c) => c.id));
  const totalTasks = tasks.length;
  const doneTasks = tasks.filter((t) => doneColIds.has(t.columnId)).length;
  const progressPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const blockedTasks = tasks.filter((t) => t.isBlocked);
  const overdueTasks = tasks.filter((t) => !doneColIds.has(t.columnId) && isOverdue(t.dueDate));

  return (
    <section className="border-b border-[#1F2533] bg-[#0D1017] px-5 py-4 animate-panel-in">
      <div className="mb-3 flex items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="font-display text-sm font-semibold text-[#EDF0F7]">
            War Room depth overview
          </h2>
          <p className="font-mono text-xs tabular-nums text-[#8C96AA]">
            {doneTasks}/{totalTasks} shipped ({progressPct}%)
            <span aria-hidden="true"> · </span>
            <span className={blockedTasks.length > 0 ? 'text-[#F87171]' : ''}>
              {blockedTasks.length} blocked
            </span>
            <span aria-hidden="true"> · </span>
            <span className={overdueTasks.length > 0 ? 'text-[#FBBF24]' : ''}>
              {overdueTasks.length} overdue
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Hide War Room overview"
          className="rounded-md p-1 text-[#7C879E] transition-colors hover:bg-[#19202D] hover:text-[#EDF0F7]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        {/* 3D Isometric Spatial Mini-Map */}
        <div className="warroom-stage relative flex min-h-[168px] items-center justify-center overflow-hidden rounded-xl border border-[#1E2433] bg-[#090B10] px-6 py-4">
          <div className="warroom-deck flex items-end gap-3">
            {columns.map((col) => {
              const colTasks = tasks.filter((t) => t.columnId === col.id);
              const blockedHere = colTasks.filter((t) => t.isBlocked).length;
              const planeHeight = Math.max(54, Math.min(126, 46 + colTasks.length * 16));

              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => onFocusColumn(col.id)}
                  style={{ height: `${planeHeight}px` }}
                  className="group relative flex w-[84px] flex-col justify-between rounded-lg border border-[#2B3347] bg-[#131824]/95 p-2 text-left shadow-[0_18px_32px_-10px_rgba(0,0,0,0.85)] transition-all hover:-translate-y-2 hover:border-[#5B7CFA] hover:bg-[#182032]"
                >
                  <div className="space-y-1">
                    {colTasks.slice(0, 5).map((t) => (
                      <div
                        key={t.id}
                        className={`h-2 w-full rounded-[2px] ${
                          t.isBlocked
                            ? 'bg-[#EF4444]'
                            : col.category === 'done'
                              ? 'bg-[#22C55E]/80'
                              : t.priority === 'urgent'
                                ? 'bg-[#F97316]'
                                : 'bg-[#5B7CFA]/75'
                        }`}
                      />
                    ))}
                    {colTasks.length > 5 && (
                      <div className="font-mono text-[9px] text-[#7E889E]">
                        +{colTasks.length - 5} more
                      </div>
                    )}
                  </div>

                  <div className="pt-1.5">
                    <p className="truncate text-[10px] font-medium text-[#CBD5E1] group-hover:text-white">
                      {col.title}
                    </p>
                    <p className="font-mono text-[9px] tabular-nums text-[#7C879E]">
                      {colTasks.length}
                      {blockedHere > 0 ? ` · ${blockedHere} blk` : ''}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Blocker & Progress Radar */}
        <div className="flex flex-col justify-between rounded-xl border border-[#1E2433] bg-[#10141C] p-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#DCE3F0]">Delivery progress</span>
              <span className="font-mono tabular-nums text-[#9CA6BA]">{progressPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1C2230]">
              <div
                className="h-full rounded-full bg-[#5B7CFA] transition-transform duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <p className="text-[11px] font-medium text-[#7D879E]">Active blockers</p>
            {blockedTasks.length > 0 ? (
              <div className="space-y-1.5 max-h-[82px] overflow-y-auto pr-1">
                {blockedTasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onSelectTask(task.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#EF4444]/25 bg-[#EF4444]/8 px-2.5 py-1.5 text-left transition-colors hover:border-[#EF4444]/50"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#F87171]" />
                      <span className="truncate text-xs text-[#FEE2E2]">
                        <span className="font-mono text-[#FCA5A5]">{task.key}</span> {task.title}
                      </span>
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#FCA5A5]" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-lg border border-[#22C55E]/20 bg-[#22C55E]/8 px-3 py-2 text-xs text-[#BBF7D0]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#4ADE80]" />
                <span>No blocked tasks on this board.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
