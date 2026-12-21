import { useEffect, useRef, useState } from 'react';
import { FolderKanban, Search, X } from 'lucide-react';
import { api } from '../lib/api';
import { PRIORITY_META } from '../lib/format';
import type { Project, PublicUser, Task } from '../types';
import { Avatar } from './Avatar';

interface SpotlightSearchProps {
  open: boolean;
  onClose: () => void;
  onSelectProject: (projectId: string) => void;
  onSelectTask: (projectId: string, taskId: string) => void;
}

export function SpotlightSearch({
  open,
  onClose,
  onSelectProject,
  onSelectTask,
}: SpotlightSearchProps) {
  const [query, setQuery] = useState('');
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .search(query)
        .then((res) => {
          if (!active) return;
          setProjects(res.projects);
          setTasks(res.tasks);
          setUsers(res.users);
        })
        .catch(() => {
          // keep previous results gracefully
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 100);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]">
      <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px]" onClick={onClose} />
      <div className="animate-panel-in relative z-10 w-full max-w-[600px] overflow-hidden rounded-xl border border-[#273045] bg-[#11141C] shadow-2xl">
        <div className="flex items-center gap-3 border-b border-[#1F2533] px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-[#7C879E]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && tasks[0]) {
                onSelectTask(tasks[0].projectId, tasks[0].id);
                onClose();
              }
            }}
            placeholder="Search tasks, projects, labels, or teammates..."
            className="flex-1 bg-transparent text-sm text-[#EDF0F7] placeholder:text-[#657087] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded p-1 text-[#7C879E] hover:bg-[#1B2230] hover:text-[#EDF0F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[420px] space-y-4 overflow-y-auto p-3">
          {projects.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 text-[11px] font-medium text-[#6E788E]">Projects</p>
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSelectProject(p.id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-[#DCE3F0] transition-colors hover:bg-[#1A2130]"
                >
                  <span className="flex items-center gap-2.5">
                    <FolderKanban className="h-4 w-4 text-[#5B7CFA]" />
                    <span className="font-medium">{p.name}</span>
                  </span>
                  <span className="font-mono text-[#788299]">{p.key}</span>
                </button>
              ))}
            </div>
          )}

          {tasks.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 text-[11px] font-medium text-[#6E788E]">Tasks</p>
              {tasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onSelectTask(t.projectId, t.id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-[#1A2130]"
                >
                  <span className="min-w-0 flex-1 truncate text-[#EDF0F7]">
                    <span className="mr-2 font-mono text-[#7E889E]">{t.key}</span>
                    {t.title}
                  </span>
                  <span className={`shrink-0 font-medium ${PRIORITY_META[t.priority].colorClass}`}>
                    {PRIORITY_META[t.priority].label}
                  </span>
                </button>
              ))}
            </div>
          )}

          {users.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 text-[11px] font-medium text-[#6E788E]">Team</p>
              {users.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between rounded-lg px-2.5 py-2 text-xs text-[#C5CEE0]"
                >
                  <div className="flex items-center gap-2.5">
                    <Avatar name={u.name} src={u.avatarUrl} size="sm" />
                    <div>
                      <p className="font-medium text-[#EDF0F7]">{u.name}</p>
                      <p className="text-[11px] text-[#788299]">{u.email}</p>
                    </div>
                  </div>
                  <span className="capitalize text-[#7C879E]">{u.role}</span>
                </div>
              ))}
            </div>
          )}

          {!loading && projects.length === 0 && tasks.length === 0 && users.length === 0 && (
            <p className="py-10 text-center text-xs text-[#6E788E]">
              No matches found for &ldquo;{query}&rdquo;.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
