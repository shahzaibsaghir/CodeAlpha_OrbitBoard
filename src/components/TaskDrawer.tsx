import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CornerDownRight,
  ExternalLink,
  Link2,
  MessageSquare,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatRelativeTime, isSafeLink } from '../lib/format';
import type {
  ActivityLog,
  Attachment,
  AttachmentKind,
  BoardColumn,
  Comment,
  ProjectMember,
  Task,
  TaskPriority,
} from '../types';
import { Avatar } from './Avatar';

interface TaskDrawerProps {
  taskId: string | null;
  columns: BoardColumn[];
  members: ProjectMember[];
  canEdit: boolean;
  refreshSignal: number;
  onClose: () => void;
  onTaskMutated: (task: Task) => void;
  onTaskDeleted: (taskId: string) => void;
}

export function TaskDrawer({
  taskId,
  columns,
  members,
  canEdit,
  refreshSignal,
  onClose,
  onTaskMutated,
  onTaskDeleted,
}: TaskDrawerProps) {
  const [task, setTask] = useState<Task | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [activity, setActivity] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'comments' | 'links' | 'activity'>('comments');

  // Edit drafts
  const [titleDraft, setTitleDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');
  const [labelDraft, setLabelDraft] = useState('');
  const [blockerDraft, setBlockerDraft] = useState('');

  // Comment composer
  const [commentBody, setCommentBody] = useState('');
  const [replyToId, setReplyToId] = useState<string | null>(null);

  // Attachment composer
  const [attTitle, setAttTitle] = useState('');
  const [attUrl, setAttUrl] = useState('');
  const [attKind, setAttKind] = useState<AttachmentKind>('link');

  useEffect(() => {
    if (!taskId) {
      setTask(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    api
      .getTask(taskId)
      .then((res) => {
        if (!active) return;
        setTask(res.task);
        setComments(res.comments);
        setAttachments(res.attachments);
        setActivity(res.activity);
        setTitleDraft(res.task.title);
        setDescDraft(res.task.description);
        setLabelDraft(res.task.labels.join(', '));
        setBlockerDraft(res.task.blockerReason);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load task details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [taskId, refreshSignal]);

  if (!taskId) return null;

  async function patchTask(patch: Parameters<typeof api.updateTask>[1]) {
    if (!task || !canEdit) return;
    try {
      setError('');
      const res = await api.updateTask(task.id, patch);
      setTask(res.task);
      onTaskMutated(res.task);
      const detail = await api.getTask(task.id);
      setActivity(detail.activity);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  }

  async function handleAddComment(e: FormEvent) {
    e.preventDefault();
    if (!task || !commentBody.trim() || !canEdit) return;
    try {
      setError('');
      const res = await api.addComment(task.id, commentBody.trim(), replyToId);
      setComments((prev) => (prev.some((c) => c.id === res.comment.id) ? prev : [...prev, res.comment]));
      setTask(res.task);
      onTaskMutated(res.task);
      setCommentBody('');
      setReplyToId(null);
      const detail = await api.getTask(task.id);
      setActivity(detail.activity);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post comment.');
    }
  }

  async function handleAddAttachment(e: FormEvent) {
    e.preventDefault();
    if (!task || !attTitle.trim() || !attUrl.trim() || !canEdit) return;
    if (!isSafeLink(attUrl.trim())) {
      setError('Links must start with http:// or https://');
      return;
    }
    try {
      setError('');
      const res = await api.addAttachment(task.id, {
        title: attTitle.trim(),
        url: attUrl.trim(),
        kind: attKind,
      });
      setAttachments((prev) => [res.attachment, ...prev]);
      setTask(res.task);
      onTaskMutated(res.task);
      setAttTitle('');
      setAttUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add link.');
    }
  }

  async function handleRemoveAttachment(id: string) {
    if (!task || !canEdit) return;
    try {
      await api.deleteAttachment(id);
      setAttachments((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove link.');
    }
  }

  async function handleDeleteTask() {
    if (!task || !canEdit) return;
    try {
      await api.deleteTask(task.id);
      onTaskDeleted(task.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete task.');
    }
  }

  const rootComments = comments.filter((c) => !c.parentId);
  const repliesByParent = new Map<string, Comment[]>();
  comments
    .filter((c) => c.parentId)
    .forEach((reply) => {
      const list = repliesByParent.get(reply.parentId!) ?? [];
      list.push(reply);
      repliesByParent.set(reply.parentId!, list);
    });

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <aside className="animate-drawer-in relative z-10 flex h-full w-full max-w-[540px] flex-col border-l border-[#232938] bg-[#0F1219] shadow-2xl">
        {/* Header */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#1F2533] px-5">
          <div className="flex items-center gap-2 font-mono text-xs text-[#8C96AA]">
            <span>{task?.key ?? 'Loading...'}</span>
            {task?.isBlocked && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#F87171]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Blocked
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {canEdit && task && (
              <button
                type="button"
                onClick={handleDeleteTask}
                title="Delete task"
                aria-label="Delete task"
                className="rounded-md p-1.5 text-[#7C879E] transition-colors hover:bg-[#EF4444]/15 hover:text-[#F87171]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="rounded-md p-1.5 text-[#7C879E] transition-colors hover:bg-[#1B2230] hover:text-[#EDF0F7]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {loading && !task && (
            <div className="space-y-3">
              <div className="h-7 w-3/4 animate-pulse rounded bg-[#181D28]" />
              <div className="h-20 w-full animate-pulse rounded bg-[#181D28]" />
            </div>
          )}

          {error && (
            <p className="mb-4 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
              {error}
            </p>
          )}

          {task && (
            <div className="space-y-6">
              {/* Editable Title & Description */}
              <div className="space-y-3">
                <input
                  value={titleDraft}
                  disabled={!canEdit}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={() => {
                    if (titleDraft.trim() && titleDraft.trim() !== task.title) {
                      patchTask({ title: titleDraft.trim() });
                    }
                  }}
                  className="w-full rounded-md bg-transparent font-display text-lg font-semibold leading-snug text-[#EDF0F7] focus:bg-[#151924] focus:outline-none focus:ring-1 focus:ring-[#5B7CFA] disabled:opacity-90"
                />
                <textarea
                  value={descDraft}
                  disabled={!canEdit}
                  rows={4}
                  placeholder="Add task context, acceptance criteria, or notes..."
                  onChange={(e) => setDescDraft(e.target.value)}
                  onBlur={() => {
                    if (descDraft !== task.description) {
                      patchTask({ description: descDraft });
                    }
                  }}
                  className="w-full resize-none rounded-lg border border-[#212736] bg-[#131722] px-3 py-2.5 text-sm leading-relaxed text-[#C9D2E3] placeholder:text-[#5E677C] focus:border-[#5B7CFA] focus:outline-none disabled:opacity-80"
                />
              </div>

              {/* Property grid */}
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#1E2433] bg-[#121620] p-4 text-xs">
                <label className="space-y-1">
                  <span className="text-[#788299]">Status</span>
                  <select
                    value={task.columnId}
                    disabled={!canEdit}
                    onChange={(e) => patchTask({ columnId: e.target.value })}
                    className="w-full rounded-md border border-[#262E40] bg-[#0F1219] px-2.5 py-1.5 text-xs text-[#EDF0F7] focus:border-[#5B7CFA] focus:outline-none"
                  >
                    {columns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#788299]">Priority</span>
                  <select
                    value={task.priority}
                    disabled={!canEdit}
                    onChange={(e) => patchTask({ priority: e.target.value as TaskPriority })}
                    className="w-full rounded-md border border-[#262E40] bg-[#0F1219] px-2.5 py-1.5 text-xs text-[#EDF0F7] focus:border-[#5B7CFA] focus:outline-none"
                  >
                    <option value="urgent">Urgent</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#788299]">Assignee</span>
                  <select
                    value={task.assigneeId ?? ''}
                    disabled={!canEdit}
                    onChange={(e) => patchTask({ assigneeId: e.target.value || null })}
                    className="w-full rounded-md border border-[#262E40] bg-[#0F1219] px-2.5 py-1.5 text-xs text-[#EDF0F7] focus:border-[#5B7CFA] focus:outline-none"
                  >
                    <option value="">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.user.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#788299]">Due date</span>
                  <input
                    type="date"
                    value={task.dueDate ?? ''}
                    disabled={!canEdit}
                    onChange={(e) => patchTask({ dueDate: e.target.value || null })}
                    className="w-full rounded-md border border-[#262E40] bg-[#0F1219] px-2.5 py-1.5 font-mono text-xs text-[#EDF0F7] focus:border-[#5B7CFA] focus:outline-none"
                  />
                </label>

                <label className="col-span-2 space-y-1">
                  <span className="text-[#788299]">Labels (comma separated)</span>
                  <input
                    value={labelDraft}
                    disabled={!canEdit}
                    onChange={(e) => setLabelDraft(e.target.value)}
                    onBlur={() => {
                      const next = labelDraft
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      if (next.join(',') !== task.labels.join(',')) {
                        patchTask({ labels: next });
                      }
                    }}
                    placeholder="Spatial UI, Backend, Security"
                    className="w-full rounded-md border border-[#262E40] bg-[#0F1219] px-2.5 py-1.5 text-xs text-[#EDF0F7] placeholder:text-[#5B6478] focus:border-[#5B7CFA] focus:outline-none"
                  />
                </label>

                <div className="col-span-2 space-y-2 border-t border-[#1E2433] pt-3">
                  <label className="flex items-center justify-between gap-2">
                    <span className="text-[#C8D0E0]">Flag as blocked</span>
                    <input
                      type="checkbox"
                      checked={task.isBlocked}
                      disabled={!canEdit}
                      onChange={(e) => patchTask({ isBlocked: e.target.checked })}
                      className="h-4 w-4 rounded accent-[#EF4444]"
                    />
                  </label>
                  {task.isBlocked && (
                    <input
                      value={blockerDraft}
                      disabled={!canEdit}
                      onChange={(e) => setBlockerDraft(e.target.value)}
                      onBlur={() => {
                        if (blockerDraft !== task.blockerReason) {
                          patchTask({ blockerReason: blockerDraft });
                        }
                      }}
                      placeholder="Describe what is blocking this task..."
                      className="w-full rounded-md border border-[#EF4444]/35 bg-[#EF4444]/10 px-2.5 py-1.5 text-xs text-[#FEE2E2] placeholder:text-[#FCA5A5]/60 focus:outline-none"
                    />
                  )}
                </div>
              </div>

              {/* Drawer tabs */}
              <div className="space-y-4">
                <div className="flex items-center gap-5 border-b border-[#1F2533] text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setTab('comments')}
                    className={`border-b-2 pb-2.5 transition-colors whitespace-nowrap ${
                      tab === 'comments'
                        ? 'border-[#5B7CFA] text-[#EDF0F7]'
                        : 'border-transparent text-[#7C879E] hover:text-[#EDF0F7]'
                    }`}
                  >
                    Comments ({comments.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('links')}
                    className={`border-b-2 pb-2.5 transition-colors whitespace-nowrap ${
                      tab === 'links'
                        ? 'border-[#5B7CFA] text-[#EDF0F7]'
                        : 'border-transparent text-[#7C879E] hover:text-[#EDF0F7]'
                    }`}
                  >
                    Links & files ({attachments.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('activity')}
                    className={`border-b-2 pb-2.5 transition-colors whitespace-nowrap ${
                      tab === 'activity'
                        ? 'border-[#5B7CFA] text-[#EDF0F7]'
                        : 'border-transparent text-[#7C879E] hover:text-[#EDF0F7]'
                    }`}
                  >
                    Activity ({activity.length})
                  </button>
                </div>

                {/* Threaded Comments */}
                {tab === 'comments' && (
                  <div className="space-y-4">
                    <div className="space-y-3">
                      {rootComments.map((comment) => {
                        const replies = repliesByParent.get(comment.id) ?? [];
                        return (
                          <div key={comment.id} className="space-y-2.5 rounded-lg border border-[#1E2433] bg-[#121620] p-3.5">
                            <div className="flex items-start gap-2.5">
                              <Avatar
                                name={comment.author?.name ?? 'User'}
                                src={comment.author?.avatarUrl}
                                size="sm"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 text-xs">
                                  <span className="font-medium text-[#EDF0F7]">
                                    {comment.author?.name ?? 'Team member'}
                                  </span>
                                  <span className="font-mono text-[11px] text-[#6E788E]">
                                    {formatRelativeTime(comment.createdAt)}
                                  </span>
                                </div>
                                <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-[#C5CEE0]">
                                  {comment.body}
                                </p>
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => setReplyToId(comment.id)}
                                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-[#7D96FF] hover:text-[#A4B6FF]"
                                  >
                                    <CornerDownRight className="h-3 w-3" />
                                    Reply
                                  </button>
                                )}
                              </div>
                            </div>

                            {replies.length > 0 && (
                              <div className="ml-6 space-y-2.5 border-t border-[#1E2433] pt-2.5">
                                {replies.map((reply) => (
                                  <div key={reply.id} className="flex items-start gap-2.5">
                                    <Avatar
                                      name={reply.author?.name ?? 'User'}
                                      src={reply.author?.avatarUrl}
                                      size="xs"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-2 text-[11px]">
                                        <span className="font-medium text-[#DCE3F0]">
                                          {reply.author?.name ?? 'Team member'}
                                        </span>
                                        <span className="font-mono text-[#6E788E]">
                                          {formatRelativeTime(reply.createdAt)}
                                        </span>
                                      </div>
                                      <p className="mt-0.5 whitespace-pre-wrap text-xs leading-relaxed text-[#B6C0D4]">
                                        {reply.body}
                                      </p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {rootComments.length === 0 && (
                        <div className="flex flex-col items-center py-6 text-center text-xs text-[#6E788E]">
                          <MessageSquare className="mb-1.5 h-4 w-4" />
                          <span>No comments yet. Start the thread below.</span>
                        </div>
                      )}
                    </div>

                    {canEdit && (
                      <form onSubmit={handleAddComment} className="space-y-2">
                        {replyToId && (
                          <div className="flex items-center justify-between text-[11px] text-[#8C96AA]">
                            <span>Replying to thread</span>
                            <button
                              type="button"
                              onClick={() => setReplyToId(null)}
                              className="text-[#9BB0FF] hover:underline"
                            >
                              Cancel reply
                            </button>
                          </div>
                        )}
                        <textarea
                          rows={2}
                          value={commentBody}
                          onChange={(e) => setCommentBody(e.target.value)}
                          placeholder="Write an update or reply..."
                          className="w-full resize-none rounded-lg border border-[#252C3C] bg-[#131722] px-3 py-2 text-xs text-[#EDF0F7] placeholder:text-[#5E677C] focus:border-[#5B7CFA] focus:outline-none"
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={!commentBody.trim()}
                            className="rounded-md bg-[#5B7CFA] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#708DFF] disabled:opacity-45"
                          >
                            {replyToId ? 'Post reply' : 'Post comment'}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {/* Attachments & Links */}
                {tab === 'links' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      {attachments.map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-[#1E2433] bg-[#121620] px-3 py-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Link2 className="h-4 w-4 shrink-0 text-[#7D96FF]" />
                            <div className="min-w-0">
                              {isSafeLink(att.url) ? (
                                <a
                                  href={att.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex max-w-full items-center gap-1 truncate text-xs font-medium text-[#EDF0F7] hover:text-[#9BB0FF]"
                                >
                                  <span className="truncate">{att.title}</span>
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                </a>
                              ) : (
                                <span className="truncate text-xs text-[#EDF0F7]">{att.title}</span>
                              )}
                              <p className="truncate font-mono text-[11px] capitalize text-[#6E788E]">
                                {att.kind} · {att.uploadedBy?.name ?? 'Member'}
                              </p>
                            </div>
                          </div>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleRemoveAttachment(att.id)}
                              aria-label="Remove attachment"
                              className="rounded p-1 text-[#6E788E] hover:bg-[#EF4444]/15 hover:text-[#F87171]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                      {attachments.length === 0 && (
                        <p className="py-4 text-center text-xs text-[#6E788E]">
                          No links attached yet.
                        </p>
                      )}
                    </div>

                    {canEdit && (
                      <form onSubmit={handleAddAttachment} className="space-y-2 rounded-lg border border-[#1E2433] bg-[#121620] p-3">
                        <p className="text-[11px] font-medium text-[#8C96AA]">Attach link or spec</p>
                        <input
                          required
                          value={attTitle}
                          onChange={(e) => setAttTitle(e.target.value)}
                          placeholder="Title (e.g. Architecture spec)"
                          className="w-full rounded-md border border-[#252C3C] bg-[#0F1219] px-2.5 py-1.5 text-xs text-[#EDF0F7] placeholder:text-[#5E677C] focus:border-[#5B7CFA] focus:outline-none"
                        />
                        <div className="flex gap-2">
                          <input
                            required
                            type="url"
                            value={attUrl}
                            onChange={(e) => setAttUrl(e.target.value)}
                            placeholder="https://..."
                            className="flex-1 rounded-md border border-[#252C3C] bg-[#0F1219] px-2.5 py-1.5 font-mono text-xs text-[#EDF0F7] placeholder:text-[#5E677C] focus:border-[#5B7CFA] focus:outline-none"
                          />
                          <select
                            value={attKind}
                            onChange={(e) => setAttKind(e.target.value as AttachmentKind)}
                            className="rounded-md border border-[#252C3C] bg-[#0F1219] px-2 py-1.5 text-xs text-[#EDF0F7] focus:border-[#5B7CFA] focus:outline-none"
                          >
                            <option value="link">Link</option>
                            <option value="spec">Spec</option>
                            <option value="design">Design</option>
                            <option value="pr">PR</option>
                            <option value="doc">Doc</option>
                          </select>
                        </div>
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#1D2434] px-3 py-1.5 text-xs font-medium text-[#DCE5FF] transition-colors hover:bg-[#273147]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add link
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {/* Activity Log */}
                {tab === 'activity' && (
                  <div className="space-y-2.5">
                    {activity.map((entry) => (
                      <div key={entry.id} className="flex items-start gap-2.5 text-xs">
                        <Avatar
                          name={entry.actor?.name ?? 'User'}
                          src={entry.actor?.avatarUrl}
                          size="xs"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[#C5CEE0]">
                            <span className="font-medium text-[#EDF0F7]">
                              {entry.actor?.name ?? 'Member'}
                            </span>{' '}
                            {entry.summary}
                          </p>
                          <p className="font-mono text-[11px] text-[#6E788E]">
                            {formatRelativeTime(entry.createdAt)}
                          </p>
                        </div>
                      </div>
                    ))}
                    {activity.length === 0 && (
                      <p className="py-4 text-center text-xs text-[#6E788E]">
                        No activity recorded yet.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
