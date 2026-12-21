export type WorkspaceRole = 'owner' | 'admin' | 'member';
export type ProjectRole = 'owner' | 'admin' | 'editor' | 'viewer';
export type ColumnCategory = 'backlog' | 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';
export type AttachmentKind = 'link' | 'spec' | 'design' | 'pr' | 'doc';
export type BoardViewMode = 'board' | 'list' | 'timeline';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  title: string;
  avatarUrl: string | null;
  createdAt: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
}

export interface ProjectMember {
  id: string;
  projectId: string;
  userId: string;
  role: ProjectRole;
  addedAt: string;
  user: PublicUser;
}

export interface Project {
  id: string;
  workspaceId: string;
  key: string;
  name: string;
  description: string;
  leadId: string;
  createdAt: string;
  memberCount?: number;
  taskCount?: number;
  doneCount?: number;
  blockedCount?: number;
}

export interface BoardColumn {
  id: string;
  projectId: string;
  title: string;
  position: number;
  wipLimit: number | null;
  category: ColumnCategory;
}

export interface Task {
  id: string;
  projectId: string;
  columnId: string;
  key: string;
  title: string;
  description: string;
  priority: TaskPriority;
  isBlocked: boolean;
  blockerReason: string;
  assigneeId: string | null;
  reporterId: string;
  labels: string[];
  startDate: string | null;
  dueDate: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  commentCount?: number;
  attachmentCount?: number;
}

export interface Comment {
  id: string;
  taskId: string;
  authorId: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  author?: PublicUser;
}

export interface Attachment {
  id: string;
  taskId: string;
  uploadedById: string;
  title: string;
  url: string;
  kind: AttachmentKind;
  createdAt: string;
  uploadedBy?: PublicUser;
}

export interface ActivityLog {
  id: string;
  projectId: string;
  taskId: string | null;
  actorId: string;
  action: string;
  summary: string;
  createdAt: string;
  actor?: PublicUser;
}

export interface ProjectSnapshot {
  project: Project;
  columns: BoardColumn[];
  tasks: Task[];
  members: ProjectMember[];
  activity: ActivityLog[];
}

export interface TaskDetailPayload {
  task: Task;
  comments: Comment[];
  attachments: Attachment[];
  activity: ActivityLog[];
}

export interface PresenceUser {
  id: string;
  name: string;
  avatarUrl: string | null;
  role: WorkspaceRole;
  projectId: string | null;
}

export interface RealtimeNotification {
  id: string;
  type: 'task:moved' | 'task:created' | 'task:updated' | 'task:deleted' | 'comment:created' | 'member:added' | 'project:created';
  message: string;
  actorName: string;
  projectId: string;
  taskId?: string | null;
  timestamp: string;
  read: boolean;
}

export type ServerWsEvent =
  | { type: 'connected'; userId: string; activeUsers: PresenceUser[] }
  | { type: 'presence:updated'; projectId: string; activeUsers: PresenceUser[] }
  | { type: 'task:created'; projectId: string; task: Task; actor: PublicUser; notification: RealtimeNotification }
  | { type: 'task:updated'; projectId: string; task: Task; actor: PublicUser; notification: RealtimeNotification }
  | { type: 'task:moved'; projectId: string; task: Task; fromColumnId: string; toColumnId: string; actor: PublicUser; notification: RealtimeNotification }
  | { type: 'task:deleted'; projectId: string; taskId: string; actor: PublicUser; notification: RealtimeNotification }
  | { type: 'comment:created'; projectId: string; taskId: string; comment: Comment; actor: PublicUser; notification: RealtimeNotification }
  | { type: 'attachment:created'; projectId: string; taskId: string; attachment: Attachment; actor: PublicUser }
  | { type: 'attachment:deleted'; projectId: string; taskId: string; attachmentId: string }
  | { type: 'activity:created'; projectId: string; entry: ActivityLog }
  | { type: 'member:added'; projectId: string; member: ProjectMember; actor: PublicUser; notification: RealtimeNotification }
  | { type: 'project:created'; project: Project; actor: PublicUser; notification: RealtimeNotification }
  | { type: 'column:created'; projectId: string; column: BoardColumn }
  | { type: 'pong'; ts: number };
