import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarRange,
  Kanban,
  ListFilter,
  Menu,
  Plus,
  Search,
  TableProperties,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { Avatar } from './components/Avatar';
import { BoardView } from './components/BoardView';
import { ListView } from './components/ListView';
import {
  CreateColumnModal,
  CreateProjectModal,
  CreateTaskModal,
  InviteMemberModal,
} from './components/Modals';
import { Sidebar } from './components/Sidebar';
import { SpotlightSearch } from './components/SpotlightSearch';
import { TaskDrawer } from './components/TaskDrawer';
import { TimelineView } from './components/TimelineView';
import { WarRoomOverview } from './components/WarRoomOverview';
import { api, getAuthToken, setAuthToken } from './lib/api';
import { formatRelativeTime } from './lib/format';
import { RealtimeClient, type ConnectionState } from './lib/ws';
import type {
  BoardColumn,
  BoardViewMode,
  ColumnCategory,
  PresenceUser,
  Project,
  ProjectMember,
  ProjectRole,
  PublicUser,
  RealtimeNotification,
  ServerWsEvent,
  Task,
  TaskPriority,
  Workspace,
} from './types';

export default function App() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [columns, setColumns] = useState<BoardColumn[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [activeUsers, setActiveUsers] = useState<PresenceUser[]>([]);
  const [loadingProject, setLoadingProject] = useState(false);
  const [bannerError, setBannerError] = useState('');

  // UI state
  const [viewMode, setViewMode] = useState<BoardViewMode>('board');
  const [warRoomOpen, setWarRoomOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'urgent' | 'high' | 'blocked'>('all');
  const [highlightedColId, setHighlightedColId] = useState<string | null>(null);

  // Drawers & Modals
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [drawerRefresh, setDrawerRefresh] = useState(0);
  const [createTaskColId, setCreateTaskColId] = useState<string | null>(null);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [createColumnOpen, setCreateColumnOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);

  // Real-time notifications & connection
  const [connState, setConnState] = useState<ConnectionState>('disconnected');
  const [notifications, setNotifications] = useState<RealtimeNotification[]>([]);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const [toast, setToast] = useState<RealtimeNotification | null>(null);

  const activeProjectIdRef = useRef<string | null>(null);
  const userRef = useRef<PublicUser | null>(null);
  const wsClientRef = useRef<RealtimeClient | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    activeProjectIdRef.current = activeProjectId;
  }, [activeProjectId]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const showToast = useCallback((notification: RealtimeNotification) => {
    setNotifications((prev) => [notification, ...prev].slice(0, 25));
    setToast(notification);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4200);
  }, []);

  const loadSnapshot = useCallback(async (projectId: string, silent = false) => {
    if (!silent) setLoadingProject(true);
    try {
      setBannerError('');
      const snap = await api.projectSnapshot(projectId);
      setColumns(snap.columns);
      setTasks(snap.tasks);
      setMembers(snap.members);
      setActiveUsers(snap.activeUsers);
      setProjects((prev) => prev.map((p) => (p.id === snap.project.id ? snap.project : p)));
    } catch (err) {
      if (!silent) {
        setBannerError(err instanceof Error ? err.message : 'Unable to load project board.');
      }
    } finally {
      if (!silent) setLoadingProject(false);
    }
  }, []);

  const loadWorkspace = useCallback(async (preferredProjectId?: string) => {
    const data = await api.workspace();
    setWorkspace(data.workspace);
    setProjects(data.projects);
    const targetId =
      preferredProjectId && data.projects.some((p) => p.id === preferredProjectId)
        ? preferredProjectId
        : data.projects[0]?.id ?? null;
    setActiveProjectId(targetId);
    if (targetId) {
      await loadSnapshot(targetId);
    }
  }, [loadSnapshot]);

  // Global Cmd/Ctrl+K shortcut
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (userRef.current) setSearchOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // WebSocket event handler (idempotent!)
  const handleWsEvent = useCallback(
    (event: ServerWsEvent) => {
      const currentProjectId = activeProjectIdRef.current;
      const myId = userRef.current?.id;

      if (event.type === 'connected') {
        setActiveUsers(event.activeUsers);
        return;
      }

      if (event.type === 'presence:updated') {
        if (event.projectId === currentProjectId) {
          setActiveUsers(event.activeUsers);
        }
        return;
      }

      if (event.type === 'project:created') {
        setProjects((prev) =>
          prev.some((p) => p.id === event.project.id) ? prev : [...prev, event.project]
        );
        if (event.actor.id !== myId) showToast(event.notification);
        return;
      }

      if (event.type === 'column:created') {
        if (event.projectId === currentProjectId) {
          setColumns((prev) =>
            prev.some((c) => c.id === event.column.id) ? prev : [...prev, event.column]
          );
        }
        return;
      }

      if (event.type === 'member:added') {
        if (event.projectId === currentProjectId) {
          setMembers((prev) => {
            const exists = prev.some((m) => m.id === event.member.id || m.userId === event.member.userId);
            return exists
              ? prev.map((m) => (m.userId === event.member.userId ? event.member : m))
              : [...prev, event.member];
          });
        }
        if (event.actor.id !== myId) showToast(event.notification);
        return;
      }

      if (event.type === 'task:created') {
        if (event.projectId === currentProjectId) {
          setTasks((prev) =>
            prev.some((t) => t.id === event.task.id) ? prev : [...prev, event.task]
          );
        }
        if (event.actor.id !== myId) showToast(event.notification);
        return;
      }

      if (event.type === 'task:updated') {
        if (event.projectId === currentProjectId) {
          setTasks((prev) => prev.map((t) => (t.id === event.task.id ? event.task : t)));
          setDrawerRefresh((n) => n + 1);
        }
        if (event.actor.id !== myId) showToast(event.notification);
        return;
      }

      if (event.type === 'task:moved') {
        if (event.projectId === currentProjectId) {
          // Reconcile server-authoritative order quietly
          loadSnapshot(currentProjectId, true);
        }
        if (event.actor.id !== myId) showToast(event.notification);
        return;
      }

      if (event.type === 'task:deleted') {
        if (event.projectId === currentProjectId) {
          setTasks((prev) => prev.filter((t) => t.id !== event.taskId));
          setSelectedTaskId((cur) => (cur === event.taskId ? null : cur));
        }
        if (event.actor.id !== myId) showToast(event.notification);
        return;
      }

      if (event.type === 'comment:created') {
        if (event.projectId === currentProjectId) {
          setTasks((prev) =>
            prev.map((t) =>
              t.id === event.taskId
                ? { ...t, commentCount: (t.commentCount ?? 0) + (event.actor.id !== myId ? 1 : 0) }
                : t
            )
          );
          setDrawerRefresh((n) => n + 1);
        }
        if (event.actor.id !== myId) showToast(event.notification);
        return;
      }

      if (event.type === 'attachment:created' || event.type === 'attachment:deleted') {
        if (event.projectId === currentProjectId) {
          loadSnapshot(currentProjectId, true);
          setDrawerRefresh((n) => n + 1);
        }
      }
    },
    [loadSnapshot, showToast]
  );

  // Manage WebSocket lifecycle when authenticated
  useEffect(() => {
    if (!user) {
      wsClientRef.current?.stop();
      wsClientRef.current = null;
      return;
    }

    const client = new RealtimeClient({
      getToken: getAuthToken,
      getProjectId: () => activeProjectIdRef.current,
      onEvent: handleWsEvent,
      onStatusChange: setConnState,
      onFallbackPoll: () => {
        if (activeProjectIdRef.current) {
          loadSnapshot(activeProjectIdRef.current, true);
        }
      },
    });
    wsClientRef.current = client;
    client.start();

    return () => {
      client.stop();
      wsClientRef.current = null;
    };
  }, [user, handleWsEvent, loadSnapshot]);

  // Keep WS room subscription synchronized with active project
  useEffect(() => {
    if (activeProjectId && wsClientRef.current) {
      wsClientRef.current.subscribeProject(activeProjectId);
    }
  }, [activeProjectId]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  );

  const myProjectRole = useMemo<ProjectRole | null>(() => {
    if (!user) return null;
    if (user.role === 'owner' || user.role === 'admin') return user.role;
    return members.find((m) => m.userId === user.id)?.role ?? null;
  }, [user, members]);

  const canEdit = myProjectRole === 'owner' || myProjectRole === 'admin' || myProjectRole === 'editor';
  const canManageMembers = myProjectRole === 'owner' || myProjectRole === 'admin';

  const visibleTasks = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return tasks.filter((t) => {
      if (filterMode === 'urgent' && t.priority !== 'urgent') return false;
      if (filterMode === 'high' && t.priority !== 'high' && t.priority !== 'urgent') return false;
      if (filterMode === 'blocked' && !t.isBlocked) return false;
      if (!q) return true;
      return (
        t.key.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.labels.some((l) => l.toLowerCase().includes(q))
      );
    });
  }, [tasks, filterText, filterMode]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  // ---- Actions ----
  async function handleAuthenticated(authedUser: PublicUser) {
    setUser(authedUser);
    await loadWorkspace();
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // ignore if token already expired
    }
    wsClientRef.current?.stop();
    setAuthToken(null);
    setUser(null);
    setProjects([]);
    setActiveProjectId(null);
    setColumns([]);
    setTasks([]);
    setMembers([]);
    setSelectedTaskId(null);
    setNotifications([]);
  }

  async function handleSelectProject(projectId: string) {
    if (projectId === activeProjectId) return;
    setActiveProjectId(projectId);
    setSelectedTaskId(null);
    setFilterText('');
    await loadSnapshot(projectId);
  }

  async function handleMoveTask(taskId: string, toColumnId: string, toPosition: number) {
    const previousTasks = tasks;
    // Optimistic update
    setTasks((prev) => {
      const target = prev.find((t) => t.id === taskId);
      if (!target) return prev;
      const updatedTarget: Task = { ...target, columnId: toColumnId, position: toPosition };
      const rest = prev.filter((t) => t.id !== taskId);
      const destCol = rest
        .filter((t) => t.columnId === toColumnId)
        .sort((a, b) => a.position - b.position);
      destCol.splice(Math.max(0, Math.min(toPosition, destCol.length)), 0, updatedTarget);
      const reindexedDest = new Map(destCol.map((t, idx) => [t.id, { ...t, position: idx }]));
      return rest
        .filter((t) => t.columnId !== toColumnId)
        .concat(Array.from(reindexedDest.values()));
    });

    try {
      await api.moveTask(taskId, toColumnId, toPosition);
      if (activeProjectId) await loadSnapshot(activeProjectId, true);
    } catch (err) {
      setTasks(previousTasks);
      setBannerError(err instanceof Error ? err.message : 'Could not move task.');
    }
  }

  async function handleCreateTask(payload: {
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
  }) {
    if (!activeProjectId) return;
    const res = await api.createTask(activeProjectId, payload);
    setTasks((prev) => (prev.some((t) => t.id === res.task.id) ? prev : [...prev, res.task]));
  }

  async function handleCreateProject(payload: { key: string; name: string; description: string }) {
    const res = await api.createProject(payload);
    setProjects((prev) => (prev.some((p) => p.id === res.project.id) ? prev : [...prev, res.project]));
    await handleSelectProject(res.project.id);
  }

  async function handleCreateColumn(payload: {
    title: string;
    category: ColumnCategory;
    wipLimit: number | null;
  }) {
    if (!activeProjectId) return;
    const res = await api.createColumn(activeProjectId, payload);
    setColumns((prev) => (prev.some((c) => c.id === res.column.id) ? prev : [...prev, res.column]));
  }

  async function handleInviteMember(payload: {
    email: string;
    name?: string;
    role: Exclude<ProjectRole, 'owner'>;
  }) {
    if (!activeProjectId) return;
    const res = await api.inviteMember(activeProjectId, payload);
    setMembers((prev) => {
      const exists = prev.some((m) => m.userId === res.member.userId);
      return exists
        ? prev.map((m) => (m.userId === res.member.userId ? res.member : m))
        : [...prev, res.member];
    });
  }

  function focusColumn(columnId: string) {
    setViewMode('board');
    setHighlightedColId(columnId);
    setTimeout(() => {
      document.getElementById(`board-col-${columnId}`)?.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }, 80);
    setTimeout(() => setHighlightedColId(null), 1800);
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#0B0D11] text-[#EDF0F7]">
      <Sidebar
        workspace={workspace}
        currentUser={user}
        projects={projects}
        activeProjectId={activeProjectId}
        members={members}
        warRoomOpen={warRoomOpen}
        mobileOpen={mobileMenuOpen}
        canManageMembers={canManageMembers}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectProject={handleSelectProject}
        onOpenNewProject={() => setCreateProjectOpen(true)}
        onOpenInvite={() => setInviteOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
        onToggleWarRoom={() => setWarRoomOpen((prev) => !prev)}
        onLogout={handleLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top contextual header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#1F2533] bg-[#0F1219] px-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="rounded-md p-1.5 text-[#8C96AA] hover:bg-[#1A202D] hover:text-[#EDF0F7] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden truncate text-[#7D879E] sm:inline">
                {workspace?.name ?? 'Workspace'}
              </span>
              <span className="hidden text-[#4B5568] sm:inline">/</span>
              <h1 className="truncate font-display font-semibold text-[#EDF0F7]">
                {activeProject?.name ?? 'Select project'}
              </h1>
              {activeProject && (
                <span className="hidden font-mono text-xs text-[#6E788E] md:inline">
                  {activeProject.key}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {/* Live presence avatars */}
            {activeUsers.length > 0 && (
              <div className="hidden items-center -space-x-1.5 sm:flex" title="Active in this board">
                {activeUsers.slice(0, 4).map((p) => (
                  <Avatar
                    key={p.id}
                    name={p.name}
                    src={p.avatarUrl}
                    size="sm"
                    className="ring-2 ring-[#0F1219]"
                  />
                ))}
              </div>
            )}

            <span className="hidden text-[11px] font-mono text-[#768199] md:inline whitespace-nowrap">
              {connState === 'live'
                ? 'Live'
                : connState === 'polling'
                  ? 'Syncing'
                  : 'Connecting'}
            </span>

            {/* Notifications popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifMenuOpen((prev) => !prev);
                  setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                }}
                aria-label="Notifications"
                className="relative rounded-lg border border-[#232938] bg-[#141822] p-2 text-[#9CA6BA] transition-colors hover:border-[#343E54] hover:text-[#EDF0F7]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#5B7CFA] px-1 font-mono text-[9px] font-semibold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setNotifMenuOpen(false)}
                  />
                  <div className="animate-panel-in absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border border-[#252D40] bg-[#11141C] shadow-2xl">
                    <div className="flex items-center justify-between border-b border-[#1F2533] px-4 py-2.5">
                      <span className="text-xs font-semibold text-[#EDF0F7]">Live updates</span>
                      {notifications.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setNotifications([])}
                          className="text-[11px] text-[#7D879E] hover:text-[#EDF0F7]"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-[#1B212E]">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-6 text-center text-xs text-[#6E788E]">
                          Real-time changes from teammates appear here.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setNotifMenuOpen(false);
                              if (n.projectId !== activeProjectId) {
                                handleSelectProject(n.projectId);
                              }
                              if (n.taskId) setSelectedTaskId(n.taskId);
                            }}
                            className="block w-full px-4 py-2.5 text-left transition-colors hover:bg-[#171C28]"
                          >
                            <p className="text-xs text-[#DCE3F0]">{n.message}</p>
                            <p className="mt-0.5 font-mono text-[10px] text-[#6E788E]">
                              {formatRelativeTime(n.timestamp)}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {canEdit && columns[0] && (
              <button
                type="button"
                onClick={() => setCreateTaskColId(columns[0].id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#5B7CFA] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#708DFF] whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New task</span>
              </button>
            )}
          </div>
        </header>

        {/* Workspace Toolbar: View Switcher + Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F2533] bg-[#0D1016] px-4 py-2.5 sm:px-5">
          <div className="flex items-center gap-1 rounded-lg border border-[#232938] bg-[#11141B] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'board'
                  ? 'bg-[#1F2636] text-[#EDF0F7]'
                  : 'text-[#8C96AA] hover:text-[#EDF0F7]'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              <span>Board</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-[#1F2636] text-[#EDF0F7]'
                  : 'text-[#8C96AA] hover:text-[#EDF0F7]'
              }`}
            >
              <TableProperties className="h-3.5 w-3.5" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'timeline'
                  ? 'bg-[#1F2636] text-[#EDF0F7]'
                  : 'text-[#8C96AA] hover:text-[#EDF0F7]'
              }`}
            >
              <CalendarRange className="h-3.5 w-3.5" />
              <span>Timeline</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#697387]" />
              <input
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter board..."
                className="w-40 rounded-lg border border-[#232938] bg-[#11141B] py-1.5 pl-8 pr-2.5 text-xs text-[#EDF0F7] placeholder:text-[#657087] focus:w-52 focus:border-[#5B7CFA] focus:outline-none sm:w-44"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-[#232938] bg-[#11141B] p-0.5 text-xs">
              <ListFilter className="mx-1.5 h-3.5 w-3.5 text-[#6C768C]" />
              {(['all', 'urgent', 'high', 'blocked'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setFilterMode(opt)}
                  className={`rounded-md px-2.5 py-1 capitalize transition-colors whitespace-nowrap ${
                    filterMode === opt
                      ? 'bg-[#1F2636] text-[#EDF0F7]'
                      : 'text-[#8C96AA] hover:text-[#EDF0F7]'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Optional War Room 3D Depth Mini-Map */}
        {warRoomOpen && activeProject && (
          <WarRoomOverview
            columns={columns}
            tasks={tasks}
            onClose={() => setWarRoomOpen(false)}
            onFocusColumn={focusColumn}
            onSelectTask={(taskId) => setSelectedTaskId(taskId)}
          />
        )}

        {bannerError && (
          <div className="border-b border-[#EF4444]/30 bg-[#EF4444]/10 px-5 py-2 text-xs text-[#FCA5A5]">
            {bannerError}
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="relative min-h-0 flex-1 overflow-hidden">
          {loadingProject ? (
            <div className="flex h-full items-start gap-4 px-5 pt-4">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-96 w-[304px] shrink-0 animate-pulse rounded-xl border border-[#1F2533] bg-[#11141B]"
                />
              ))}
            </div>
          ) : viewMode === 'board' ? (
            <BoardView
              columns={columns}
              tasks={visibleTasks}
              members={members}
              highlightedColumnId={highlightedColId}
              canEdit={canEdit}
              onMoveTask={handleMoveTask}
              onSelectTask={setSelectedTaskId}
              onQuickCreateTask={(colId) => setCreateTaskColId(colId)}
              onOpenNewColumn={() => setCreateColumnOpen(true)}
            />
          ) : viewMode === 'list' ? (
            <ListView
              columns={columns}
              tasks={visibleTasks}
              members={members}
              canEdit={canEdit}
              onSelectTask={setSelectedTaskId}
              onChangeStatus={(taskId, toColumnId) => handleMoveTask(taskId, toColumnId, 0)}
              onQuickCreateTask={(colId) => setCreateTaskColId(colId)}
            />
          ) : (
            <TimelineView
              columns={columns}
              tasks={visibleTasks}
              members={members}
              onSelectTask={setSelectedTaskId}
            />
          )}
        </main>
      </div>

      {/* Task Detail Drawer */}
      <TaskDrawer
        taskId={selectedTaskId}
        columns={columns}
        members={members}
        canEdit={canEdit}
        refreshSignal={drawerRefresh}
        onClose={() => setSelectedTaskId(null)}
        onTaskMutated={(updated) => {
          setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
        }}
        onTaskDeleted={(deletedId) => {
          setTasks((prev) => prev.filter((t) => t.id !== deletedId));
        }}
      />

      {/* Cmd/Ctrl+K Spotlight Search */}
      <SpotlightSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectProject={(projectId) => handleSelectProject(projectId)}
        onSelectTask={async (projectId, taskId) => {
          if (projectId !== activeProjectId) {
            await handleSelectProject(projectId);
          }
          setSelectedTaskId(taskId);
        }}
      />

      {/* Modals */}
      {createProjectOpen && (
        <CreateProjectModal
          onClose={() => setCreateProjectOpen(false)}
          onSubmit={handleCreateProject}
        />
      )}

      {createTaskColId && (
        <CreateTaskModal
          columns={columns}
          members={members}
          defaultColumnId={createTaskColId}
          onClose={() => setCreateTaskColId(null)}
          onSubmit={handleCreateTask}
        />
      )}

      {createColumnOpen && (
        <CreateColumnModal
          onClose={() => setCreateColumnOpen(false)}
          onSubmit={handleCreateColumn}
        />
      )}

      {inviteOpen && (
        <InviteMemberModal
          onClose={() => setInviteOpen(false)}
          onSubmit={handleInviteMember}
        />
      )}

      {/* Real-time toast notification */}
      {toast && (
        <button
          type="button"
          onClick={() => {
            if (toast.projectId !== activeProjectId) {
              handleSelectProject(toast.projectId);
            }
            if (toast.taskId) setSelectedTaskId(toast.taskId);
            setToast(null);
          }}
          className="animate-panel-in fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-[#5B7CFA]/45 bg-[#121622] px-4 py-3 text-left shadow-2xl transition-colors hover:border-[#5B7CFA]"
        >
          <p className="text-xs font-medium text-[#EDF0F7]">{toast.message}</p>
          <p className="mt-0.5 font-mono text-[10px] text-[#7D879E]">Live update · Click to view</p>
        </button>
      )}
    </div>
  );
}
