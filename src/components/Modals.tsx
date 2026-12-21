import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { BoardColumn, ColumnCategory, ProjectMember, ProjectRole, TaskPriority } from '../types';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalShell({ title, onClose, children }: ModalShellProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px]" onClick={onClose} />
      <div className="animate-panel-in relative z-10 w-full max-w-[460px] rounded-xl border border-[#252D40] bg-[#11141C] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1F2533] px-5 py-3.5">
          <h3 className="font-display text-sm font-semibold text-[#EDF0F7]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-[#7C879E] hover:bg-[#1C2230] hover:text-[#EDF0F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function CreateProjectModal({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (payload: { key: string; name: string; description: string }) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit({ name, key, description });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title="Create project" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-[1fr_110px] gap-3">
          <label className="space-y-1">
            <span className="text-xs text-[#9CA6BA]">Project name</span>
            <input
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!key) {
                  setKey(
                    e.target.value
                      .replace(/[^A-Za-z]/g, '')
                      .slice(0, 3)
                      .toUpperCase()
                  );
                }
              }}
              placeholder="Telemetry Pipeline"
              className="w-full rounded-lg border border-[#252C3C] bg-[#0C0F15] px-3 py-2 text-sm text-[#EDF0F7] placeholder:text-[#5B6478] focus:border-[#5B7CFA] focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#9CA6BA]">Key</span>
            <input
              required
              maxLength={6}
              value={key}
              onChange={(e) => setKey(e.target.value.toUpperCase())}
              placeholder="TEL"
              className="w-full rounded-lg border border-[#252C3C] bg-[#0C0F15] px-3 py-2 font-mono text-sm uppercase text-[#EDF0F7] placeholder:text-[#5B6478] focus:border-[#5B7CFA] focus:outline-none"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-[#9CA6BA]">Description</span>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Scope, goals, and key milestones..."
            className="w-full resize-none rounded-lg border border-[#252C3C] bg-[#0C0F15] px-3 py-2 text-sm text-[#EDF0F7] placeholder:text-[#5B6478] focus:border-[#5B7CFA] focus:outline-none"
          />
        </label>

        {error && <p className="text-xs text-[#FCA5A5]">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3.5 py-2 text-xs font-medium text-[#9CA6BA] hover:bg-[#191F2E] hover:text-[#EDF0F7]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-[#5B7CFA] px-4 py-2 text-xs font-medium text-white hover:bg-[#708DFF] disabled:opacity-50"
          >
            Create project
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function CreateTaskModal({
  columns,
  members,
  defaultColumnId,
  onClose,
  onSubmit,
}: {
  columns: BoardColumn[];
  members: ProjectMember[];
  defaultColumnId: string;
  onClose: () => void;
  onSubmit: (payload: {
    columnId: string;
    title: string;
    description: string;
    priority: TaskPriority;
    assigneeId: string | null;
    labels: string[];
    startDate: string | null;
    dueDate: string | null;
    isBlocked: boolean;
    blockerReason: string;
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [columnId, setColumnId] = useState(defaultColumnId || columns[0]?.id || '');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [assigneeId, setAssigneeId] = useState('');
  const [labels, setLabels] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState('');
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockerReason, setBlockerReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit({
        columnId,
        title,
        description,
        priority,
        assigneeId: assigneeId || null,
        labels: labels
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        startDate: startDate || null,
        dueDate: dueDate || null,
        isBlocked,
        blockerReason,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title="New task" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <label className="block space-y-1">
          <span className="text-xs text-[#9CA6BA]">Title</span>
          <input
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ship WebSocket room presence delta"
            className="w-full rounded-lg border border-[#252C3C] bg-[#0C0F15] px-3 py-2 text-sm text-[#EDF0F7] placeholder:text-[#5B6478] focus:border-[#5B7CFA] focus:outline-none"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs text-[#9CA6BA]">Description</span>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Context, goals, or reproduction steps..."
            className="w-full resize-none rounded-lg border border-[#252C3C] bg-[#0C0F15] px-3 py-2 text-xs text-[#EDF0F7] placeholder:text-[#5B6478] focus:border-[#5B7CFA] focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs text-[#9CA6BA]">Column</span>
            <select
              value={columnId}
              onChange={(e) => setColumnId(e.target.value)}
              className="w-full rounded-lg border border-[#252C3C] bg-[#0C0F15] px-2.5 py-2 text-xs text-[#EDF0F7] focus:border-[#5B7CFA] focus:outline-none"
            >
              {columns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#9CA6BA]">Priority</span>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full rounded-lg border border-[#252C3C] bg-[#0C0F15] px-2.5 py-2 text-xs text-[#EDF0F7] focus:border-[#5B7CFA] focus:outline-none"
            >
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs text-[#9CA6BA]">Assignee</span>
            <select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="w-full rounded-lg border border-[#252C3C] bg-[#0C0F15] px-2.5 py-2 text-xs text-[#EDF0F7] focus:border-[#5B7CFA] focus:outline-none"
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
            <span className="text-xs text-[#9CA6BA]">Labels</span>
            <input
              value={labels}
              onChange={(e) => setLabels(e.target.value)}
              placeholder="Backend, UX"
              className="w-full rounded-lg border border-[#252C3C] bg-[#0C0F15] px-2.5 py-2 text-xs text-[#EDF0F7] placeholder:text-[#5B6478] focus:border-[#5B7CFA] focus:outline-none"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs text-[#9CA6BA]">Start date</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-[#252C3C] bg-[#0C0F15] px-2.5 py-2 font-mono text-xs text-[#EDF0F7] focus:border-[#5B7CFA] focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#9CA6BA]">Due date</span>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-[#252C3C] bg-[#0C0F15] px-2.5 py-2 font-mono text-xs text-[#EDF0F7] focus:border-[#5B7CFA] focus:outline-none"
            />
          </label>
        </div>

        <label className="flex items-center justify-between pt-1 text-xs text-[#C5CEE0]">
          <span>Mark as blocked</span>
          <input
            type="checkbox"
            checked={isBlocked}
            onChange={(e) => setIsBlocked(e.target.checked)}
            className="h-4 w-4 rounded accent-[#EF4444]"
          />
        </label>
        {isBlocked && (
          <input
            value={blockerReason}
            onChange={(e) => setBlockerReason(e.target.value)}
            placeholder="Blocker reason..."
            className="w-full rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FEE2E2] placeholder:text-[#FCA5A5]/60 focus:outline-none"
          />
        )}

        {error && <p className="text-xs text-[#FCA5A5]">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3.5 py-2 text-xs font-medium text-[#9CA6BA] hover:bg-[#191F2E] hover:text-[#EDF0F7]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-[#5B7CFA] px-4 py-2 text-xs font-medium text-white hover:bg-[#708DFF] disabled:opacity-50"
          >
            Create task
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function CreateColumnModal({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (payload: { title: string; category: ColumnCategory; wipLimit: number | null }) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ColumnCategory>('todo');
  const [wipLimit, setWipLimit] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit({
        title,
        category,
        wipLimit: wipLimit ? Number(wipLimit) : null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create column.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title="Add board column" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block space-y-1">
          <span className="text-xs text-[#9CA6BA]">Column title</span>
          <input
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="QA Verification"
            className="w-full rounded-lg border border-[#252C3C] bg-[#0C0F15] px-3 py-2 text-sm text-[#EDF0F7] placeholder:text-[#5B6478] focus:border-[#5B7CFA] focus:outline-none"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs text-[#9CA6BA]">Stage category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ColumnCategory)}
              className="w-full rounded-lg border border-[#252C3C] bg-[#0C0F15] px-2.5 py-2 text-xs text-[#EDF0F7] focus:border-[#5B7CFA] focus:outline-none"
            >
              <option value="backlog">Backlog</option>
              <option value="todo">Ready</option>
              <option value="in_progress">In Progress</option>
              <option value="review">Review</option>
              <option value="done">Done</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#9CA6BA]">WIP limit (optional)</span>
            <input
              type="number"
              min={1}
              max={99}
              value={wipLimit}
              onChange={(e) => setWipLimit(e.target.value)}
              placeholder="No limit"
              className="w-full rounded-lg border border-[#252C3C] bg-[#0C0F15] px-2.5 py-2 font-mono text-xs text-[#EDF0F7] placeholder:text-[#5B6478] focus:border-[#5B7CFA] focus:outline-none"
            />
          </label>
        </div>
        {error && <p className="text-xs text-[#FCA5A5]">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3.5 py-2 text-xs font-medium text-[#9CA6BA] hover:bg-[#191F2E] hover:text-[#EDF0F7]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-[#5B7CFA] px-4 py-2 text-xs font-medium text-white hover:bg-[#708DFF] disabled:opacity-50"
          >
            Add column
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function InviteMemberModal({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (payload: {
    email: string;
    name?: string;
    role: Exclude<ProjectRole, 'owner'>;
  }) => Promise<void>;
}) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<Exclude<ProjectRole, 'owner'>>('editor');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit({ email, name: name.trim() || undefined, role });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to invite member.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title="Invite team member" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block space-y-1">
          <span className="text-xs text-[#9CA6BA]">Work email</span>
          <input
            type="email"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teammate@helioslabs.io"
            className="w-full rounded-lg border border-[#252C3C] bg-[#0C0F15] px-3 py-2 text-sm text-[#EDF0F7] placeholder:text-[#5B6478] focus:border-[#5B7CFA] focus:outline-none"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs text-[#9CA6BA]">Display name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-lg border border-[#252C3C] bg-[#0C0F15] px-3 py-2 text-xs text-[#EDF0F7] placeholder:text-[#5B6478] focus:border-[#5B7CFA] focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#9CA6BA]">Project role</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Exclude<ProjectRole, 'owner'>)}
              className="w-full rounded-lg border border-[#252C3C] bg-[#0C0F15] px-2.5 py-2 text-xs text-[#EDF0F7] focus:border-[#5B7CFA] focus:outline-none"
            >
              <option value="admin">Admin</option>
              <option value="editor">Editor</option>
              <option value="viewer">Viewer</option>
            </select>
          </label>
        </div>
        {error && <p className="text-xs text-[#FCA5A5]">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3.5 py-2 text-xs font-medium text-[#9CA6BA] hover:bg-[#191F2E] hover:text-[#EDF0F7]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-[#5B7CFA] px-4 py-2 text-xs font-medium text-white hover:bg-[#708DFF] disabled:opacity-50"
          >
            Add member
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
