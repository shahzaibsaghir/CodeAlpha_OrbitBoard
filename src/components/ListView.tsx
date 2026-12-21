import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowUpDown, MessageSquare, Plus } from 'lucide-react';
import { PRIORITY_META, formatShortDate, isOverdue } from '../lib/format';
import type { BoardColumn, ProjectMember, Task } from '../types';
import { Avatar } from './Avatar';

interface ListViewProps {
  columns: BoardColumn[];
  tasks: Task[];
  members: ProjectMember[];
  canEdit: boolean;
  onSelectTask: (taskId: string) => void;
  onChangeStatus: (taskId: string, toColumnId: string) => void;
  onQuickCreateTask: (columnId: string) => void;
}

type SortField = 'key' | 'priority' | 'dueDate' | 'status';

export function ListView({
  columns,
  tasks,
  members,
  canEdit,
  onSelectTask,
  onChangeStatus,
  onQuickCreateTask,
}: ListViewProps) {
  const [sortBy, setSortBy] = useState<SortField>('priority');
  const [sortAsc, setSortAsc] = useState(true);

  const memberMap = useMemo(() => new Map(members.map((m) => [m.userId, m.user])), [members]);
  const colMap = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns]);

  const sortedTasks = useMemo(() => {
    const arr = [...tasks];
    arr.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'priority') {
        cmp = PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank;
      } else if (sortBy === 'dueDate') {
        cmp = (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31');
      } else if (sortBy === 'status') {
        const posA = colMap.get(a.columnId)?.position ?? 0;
        const posB = colMap.get(b.columnId)?.position ?? 0;
        cmp = posA - posB;
      } else {
        cmp = a.key.localeCompare(b.key);
      }
      return sortAsc ? cmp : -cmp;
    });
    return arr;
  }, [tasks, sortBy, sortAsc, colMap]);

  function toggleSort(field: SortField) {
    if (sortBy === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(field);
      setSortAsc(true);
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden px-5 pb-6 pt-4 animate-view-switch">
      <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-[#1F2533] bg-[#11141B]">
        <div className="overflow-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead className="sticky top-0 z-10 border-b border-[#1F2533] bg-[#131722]">
              <tr className="text-[11px] font-medium text-[#7D879E]">
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('key')}
                    className="inline-flex items-center gap-1 hover:text-[#EDF0F7]"
                  >
                    <span>Key</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-[#EDF0F7]"
                  >
                    <span>Status</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('priority')}
                    className="inline-flex items-center gap-1 hover:text-[#EDF0F7]"
                  >
                    <span>Priority</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3">Assignee</th>
                <th className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('dueDate')}
                    className="inline-flex items-center gap-1 hover:text-[#EDF0F7]"
                  >
                    <span>Due</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1C212E] text-[13px]">
              {sortedTasks.map((task) => {
                const col = colMap.get(task.columnId);
                const assignee = task.assigneeId ? memberMap.get(task.assigneeId) : undefined;
                const pMeta = PRIORITY_META[task.priority];
                const overdue = isOverdue(task.dueDate, col?.category === 'done');

                return (
                  <tr
                    key={task.id}
                    className="group transition-colors hover:bg-[#171C28]"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-[#7E889E]">
                      {task.key}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onSelectTask(task.id)}
                        className="flex min-w-0 items-center gap-2 text-left font-medium text-[#EDF0F7] group-hover:text-white"
                      >
                        <span className="truncate max-w-[360px]">{task.title}</span>
                        {task.isBlocked && (
                          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-normal text-[#F87171]">
                            <AlertTriangle className="h-3 w-3" />
                            Blocked
                          </span>
                        )}
                      </button>
                      {task.labels.length > 0 && (
                        <p className="mt-0.5 text-[11px] text-[#758096]">
                          {task.labels.join(' · ')}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {canEdit ? (
                        <select
                          value={task.columnId}
                          aria-label={`Change status for ${task.key}`}
                          onChange={(e) => onChangeStatus(task.id, e.target.value)}
                          className="rounded-md border border-[#252C3C] bg-[#0F1219] px-2 py-1 text-xs text-[#C8D0E0] focus:border-[#5B7CFA] focus:outline-none"
                        >
                          {columns.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.title}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-[#9CA6BA]">{col?.title ?? '—'}</span>
                      )}
                    </td>
                    <td className={`whitespace-nowrap px-4 py-3 text-xs font-medium ${pMeta.colorClass}`}>
                      {pMeta.label}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {assignee ? (
                        <div className="flex items-center gap-2">
                          <Avatar name={assignee.name} src={assignee.avatarUrl} size="xs" />
                          <span className="text-xs text-[#C5CEE0]">{assignee.name}</span>
                        </div>
                      ) : (
                        <span className="text-xs text-[#697387]">Unassigned</span>
                      )}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums ${
                        overdue ? 'text-[#F87171]' : 'text-[#8C96AA]'
                      }`}
                    >
                      {formatShortDate(task.dueDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-[#7E889E]">
                      <span className="inline-flex items-center justify-end gap-1">
                        <MessageSquare className="h-3 w-3" />
                        {task.commentCount ?? 0}
                      </span>
                    </td>
                  </tr>
                );
              })}

              {sortedTasks.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-[#788299]">
                    No tasks match your current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {canEdit && columns[0] && (
          <div className="border-t border-[#1F2533] bg-[#0F1219]/80 px-4 py-2.5">
            <button
              type="button"
              onClick={() => onQuickCreateTask(columns[0].id)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8BA2FF] hover:text-[#A9BAFF]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add task</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
