import type {
  ActivityLog,
  Attachment,
  AttachmentKind,
  BoardColumn,
  ColumnCategory,
  Comment,
  PresenceUser,
  Project,
  ProjectMember,
  ProjectRole,
  PublicUser,
  Task,
  TaskDetailPayload,
  TaskPriority,
  Workspace,
} from '../types';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(path, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface AuthResponse {
  user: PublicUser;
  token: string;
  expiresAt: string;
}

export interface SnapshotResponse {
  project: Project;
  columns: BoardColumn[];
  tasks: Task[];
  members: ProjectMember[];
  activity: ActivityLog[];
  activeUsers: PresenceUser[];
}

export const api = {
  demoUsers: () =>
    request<{ enabled: boolean; users: PublicUser[] }>('/api/auth/demo-users'),

  demoLogin: (userId?: string) =>
    request<AuthResponse>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),

  login: (email: string, password: string) =>
    request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: { name: string; email: string; password: string; title?: string }) =>
    request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  workspace: () =>
    request<{ workspace: Workspace; users: PublicUser[]; projects: Project[] }>('/api/workspace'),

  search: (q: string) =>
    request<{ projects: Project[]; tasks: Task[]; users: PublicUser[] }>(
      `/api/search?q=${encodeURIComponent(q)}`
    ),

  createProject: (payload: { key: string; name: string; description: string }) =>
    request<{ project: Project }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  projectSnapshot: (projectId: string) =>
    request<SnapshotResponse>(`/api/projects/${encodeURIComponent(projectId)}/snapshot`),

  createColumn: (
    projectId: string,
    payload: { title: string; category: ColumnCategory; wipLimit?: number | null }
  ) =>
    request<{ column: BoardColumn }>(`/api/projects/${encodeURIComponent(projectId)}/columns`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  inviteMember: (
    projectId: string,
    payload: { email: string; name?: string; role: Exclude<ProjectRole, 'owner'> }
  ) =>
    request<{ member: ProjectMember }>(`/api/projects/${encodeURIComponent(projectId)}/members`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createTask: (
    projectId: string,
    payload: {
      columnId: string;
      title: string;
      description?: string;
      priority: TaskPriority;
      assigneeId?: string | null;
      labels?: string[];
      startDate?: string | null;
      dueDate?: string | null;
      isBlocked?: boolean;
      blockerReason?: string;
    }
  ) =>
    request<{ task: Task }>(`/api/projects/${encodeURIComponent(projectId)}/tasks`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getTask: (taskId: string) =>
    request<TaskDetailPayload>(`/api/tasks/${encodeURIComponent(taskId)}`),

  updateTask: (
    taskId: string,
    patch: Partial<{
      title: string;
      description: string;
      priority: TaskPriority;
      isBlocked: boolean;
      blockerReason: string;
      assigneeId: string | null;
      labels: string[];
      startDate: string | null;
      dueDate: string | null;
      columnId: string;
    }>
  ) =>
    request<{ task: Task }>(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  moveTask: (taskId: string, toColumnId: string, toPosition: number) =>
    request<{ task: Task }>(`/api/tasks/${encodeURIComponent(taskId)}/move`, {
      method: 'POST',
      body: JSON.stringify({ toColumnId, toPosition }),
    }),

  deleteTask: (taskId: string) =>
    request<{ ok: boolean; taskId: string }>(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'DELETE',
    }),

  addComment: (taskId: string, body: string, parentId: string | null = null) =>
    request<{ comment: Comment; task: Task }>(`/api/tasks/${encodeURIComponent(taskId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body, parentId }),
    }),

  addAttachment: (
    taskId: string,
    payload: { title: string; url: string; kind: AttachmentKind }
  ) =>
    request<{ attachment: Attachment; task: Task }>(
      `/api/tasks/${encodeURIComponent(taskId)}/attachments`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  deleteAttachment: (attachmentId: string) =>
    request<{ ok: boolean }>(`/api/attachments/${encodeURIComponent(attachmentId)}`, {
      method: 'DELETE',
    }),
};
