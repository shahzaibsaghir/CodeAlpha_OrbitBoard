import { useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  MessageSquare,
  Paperclip,
  Plus,
} from 'lucide-react';
import { PRIORITY_META, formatShortDate, isOverdue } from '../lib/format';
import type { BoardColumn, ProjectMember, Task } from '../types';
import { Avatar } from './Avatar';

interface BoardViewProps {
  columns: BoardColumn[];
  tasks: Task[];
  members: ProjectMember[];
  highlightedColumnId: string | null;
  canEdit: boolean;
  onMoveTask: (taskId: string, toColumnId: string, toPosition: number) => void;
  onSelectTask: (taskId: string) => void;
  onQuickCreateTask: (columnId: string) => void;
  onOpenNewColumn: () => void;
}

export function BoardView({
  columns,
  tasks,
  members,
  highlightedColumnId,
  canEdit,
  onMoveTask,
  onSelectTask,
  onQuickCreateTask,
  onOpenNewColumn,
}: BoardViewProps) {
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dragOriginColIdx, setDragOriginColIdx] = useState<number>(-1);
  const [hoverColId, setHoverColId] = useState<string | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const memberMap = new Map(members.map((m) => [m.userId, m.user]));

  function resetDragState() {
    setDraggingTaskId(null);
    setDragOriginColIdx(-1);
    setHoverColId(null);
    setHoverIndex(null);
  }

  function handleDragStart(e: DragEvent<HTMLButtonElement>, task: Task, colIdx: number) {
    if (!canEdit) {
      e.preventDefault();
      return;
    }
    setDraggingTaskId(task.id);
    setDragOriginColIdx(colIdx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', task.id);
  }

  function handleColumnDragOver(e: DragEvent<HTMLElement>, colId: string, fallbackIndex: number) {
    if (!draggingTaskId || !canEdit) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (hoverColId !== colId) {
      setHoverColId(colId);
      setHoverIndex(fallbackIndex);
    }
  }

  function handleCardDragOver(e: DragEvent<HTMLDivElement>, colId: string, index: number) {
    if (!draggingTaskId || !canEdit) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const afterMid = e.clientY > rect.top + rect.height / 2;
    setHoverColId(colId);
    setHoverIndex(afterMid ? index + 1 : index);
  }

  function handleDrop(e: DragEvent<HTMLElement>, colId: string, colTasks: Task[]) {
    e.preventDefault();
    const taskId = draggingTaskId || e.dataTransfer.getData('text/plain');
    if (!taskId || !canEdit) {
      resetDragState();
      return;
    }
    const targetPos = hoverIndex !== null ? hoverIndex : colTasks.length;
    onMoveTask(taskId, colId, targetPos);
    resetDragState();
  }

  function getColumnTiltClass(colId: string, colIdx: number): string {
    if (!draggingTaskId || hoverColId !== colId) return '';
    if (dragOriginColIdx === -1 || colIdx === dragOriginColIdx) {
      return 'spatial-column-target-center';
    }
    return colIdx > dragOriginColIdx
      ? 'spatial-column-target-right'
      : 'spatial-column-target-left';
  }

  return (
    <div className="spatial-stage flex h-full w-full items-start gap-4 overflow-x-auto overflow-y-hidden px-5 pb-6 pt-4 animate-view-switch">
      {columns.map((column, colIdx) => {
        const colTasks = tasks
          .filter((t) => t.columnId === column.id)
          .sort((a, b) => a.position - b.position);
        const overWip = column.wipLimit !== null && colTasks.length > column.wipLimit;
        const isHighlighted = highlightedColumnId === column.id;
        const isDoneCol = column.category === 'done';
        const tiltClass = getColumnTiltClass(column.id, colIdx);

        return (
          <section
            key={column.id}
            id={`board-col-${column.id}`}
            onDragOver={(e) => handleColumnDragOver(e, column.id, colTasks.length)}
            onDrop={(e) => handleDrop(e, column.id, colTasks)}
            className={`spatial-column flex max-h-full w-[304px] shrink-0 flex-col rounded-xl border bg-[#11141B]/95 ${
              isHighlighted
                ? 'border-[#5B7CFA] ring-1 ring-[#5B7CFA]/40'
                : hoverColId === column.id && draggingTaskId
                  ? 'border-[#5B7CFA]/70 bg-[#141926]'
                  : 'border-[#1F2533]'
            } ${tiltClass}`}
          >
            {/* Column header */}
            <div className="flex items-center justify-between gap-2 px-3.5 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <h3 className="truncate font-display text-[13px] font-semibold text-[#EDF0F7]">
                  {column.title}
                </h3>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    overWip ? 'text-[#F59E0B]' : 'text-[#6E788E]'
                  }`}
                >
                  {colTasks.length}
                  {column.wipLimit !== null ? `/${column.wipLimit}` : ''}
                </span>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onQuickCreateTask(column.id)}
                  aria-label={`Add task to ${column.title}`}
                  className="rounded-md p-1 text-[#7C879E] transition-colors hover:bg-[#1B2130] hover:text-[#EDF0F7]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              )}
            </div>

            {overWip && (
              <p className="px-3.5 pb-2 text-[11px] text-[#FBBF24]">
                Above WIP limit ({column.wipLimit})
              </p>
            )}

            {/* Cards list */}
            <div className="flex-1 space-y-2.5 overflow-y-auto px-2.5 pb-3">
              {colTasks.map((task, idx) => {
                const assignee = task.assigneeId ? memberMap.get(task.assigneeId) : undefined;
                const pMeta = PRIORITY_META[task.priority];
                const overdue = isOverdue(task.dueDate, isDoneCol);
                const showDropBefore =
                  Boolean(draggingTaskId) &&
                  hoverColId === column.id &&
                  hoverIndex === idx &&
                  draggingTaskId !== task.id;

                return (
                  <div
                    key={task.id}
                    onDragOver={(e) => handleCardDragOver(e, column.id, idx)}
                    className="relative"
                  >
                    {showDropBefore && (
                      <div className="mb-2 h-0.5 w-full rounded-full bg-[#5B7CFA]" />
                    )}
                    <button
                      type="button"
                      draggable={canEdit}
                      onDragStart={(e) => handleDragStart(e, task, colIdx)}
                      onDragEnd={resetDragState}
                      onClick={() => onSelectTask(task.id)}
                      className={`spatial-card w-full rounded-lg border bg-[#161A23] p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B7CFA] ${
                        task.isBlocked
                          ? 'border-[#EF4444]/40 hover:border-[#EF4444]/70'
                          : 'border-[#232938] hover:border-[#37425D] hover:bg-[#191E29]'
                      } ${draggingTaskId === task.id ? 'spatial-card-dragging' : ''}`}
                    >
                      {/* Clean unboxed top metadata row */}
                      <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex min-w-0 items-center gap-1.5 text-[#7E889E]">
                          <span className="font-mono tabular-nums">{task.key}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-medium ${pMeta.colorClass}`}>{pMeta.label}</span>
                        </div>
                        {assignee && (
                          <Avatar name={assignee.name} src={assignee.avatarUrl} size="xs" />
                        )}
                      </div>

                      <p className="text-[13px] font-medium leading-snug text-[#EDF0F7]">
                        {task.title}
                      </p>

                      {task.isBlocked && (
                        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#F87171]">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">Blocked</span>
                        </div>
                      )}

                      {task.labels.length > 0 && (
                        <p className="mt-2 truncate text-[11px] text-[#7D879D]">
                          {task.labels.join(' · ')}
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between border-t border-[#202635] pt-2.5 text-[11px] text-[#7E889E]">
                        <span
                          className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                            overdue ? 'text-[#F87171]' : ''
                          }`}
                        >
                          <Calendar className="h-3 w-3" />
                          {task.dueDate ? formatShortDate(task.dueDate) : 'Unscheduled'}
                          {overdue ? ' overdue' : ''}
                        </span>
                        <span className="flex items-center gap-2.5 font-mono tabular-nums">
                          {(task.commentCount ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <MessageSquare className="h-3 w-3" />
                              {task.commentCount}
                            </span>
                          )}
                          {(task.attachmentCount ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Paperclip className="h-3 w-3" />
                              {task.attachmentCount}
                            </span>
                          )}
                        </span>
                      </div>
                    </button>
                  </div>
                );
              })}

              {Boolean(draggingTaskId) &&
                hoverColId === column.id &&
                hoverIndex !== null &&
                hoverIndex >= colTasks.length && (
                  <div className="h-0.5 w-full rounded-full bg-[#5B7CFA]" />
                )}

              {colTasks.length === 0 && (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#232938] px-4 py-8 text-center">
                  <p className="text-xs text-[#6E788E]">No tasks in {column.title}</p>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onQuickCreateTask(column.id)}
                      className="mt-2 text-xs font-medium text-[#7C96FF] hover:text-[#9CB0FF]"
                    >
                      Add task
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        );
      })}

      {/* Add column control */}
      {canEdit && (
        <button
          type="button"
          onClick={onOpenNewColumn}
          className="flex h-12 w-[240px] shrink-0 items-center justify-center gap-2 rounded-xl border border-dashed border-[#252C3D] bg-[#0F1219]/60 px-4 text-xs font-medium text-[#8C96AA] transition-colors hover:border-[#3A4663] hover:bg-[#141822] hover:text-[#EDF0F7]"
        >
          <Plus className="h-4 w-4" />
          <span>Add column</span>
        </button>
      )}
    </div>
  );
}
