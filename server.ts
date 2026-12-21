import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import { createId, store, verifyPassword } from './db/store.ts';
import type {
  PresenceUser,
  ProjectRole,
  PublicUser,
  RealtimeNotification,
  ServerWsEvent,
} from './src/types.ts';

interface AuthRequest extends Request {
  user?: PublicUser;
  token?: string;
}

interface AuthedSocket extends WebSocket {
  isAlive: boolean;
  user?: PublicUser;
  projectId: string | null;
}

const PORT = Number(process.env.PORT || 3000);
const DEMO_LOGIN_ENABLED = process.env.DEMO_LOGIN_ENABLED !== 'false';
const IS_PROD = process.env.NODE_ENV === 'production';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// ---- Helpers & Validation ----
function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function canAccessProject(projectId: string, user: PublicUser): boolean {
  if (user.role === 'owner' || user.role === 'admin') return true;
  return store.getUserProjectRole(projectId, user.id) !== null;
}

function canEditProject(projectId: string, user: PublicUser): boolean {
  if (user.role === 'owner' || user.role === 'admin') return true;
  const role: ProjectRole | null = store.getUserProjectRole(projectId, user.id);
  return role === 'owner' || role === 'admin' || role === 'editor';
}

function canManageMembers(projectId: string, user: PublicUser): boolean {
  if (user.role === 'owner' || user.role === 'admin') return true;
  const role: ProjectRole | null = store.getUserProjectRole(projectId, user.id);
  return role === 'owner' || role === 'admin';
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const user = store.verifySession(token);
  if (!user) {
    res.status(401).json({ error: 'Session expired or invalid.' });
    return;
  }
  req.user = user;
  req.token = token;
  next();
}

function createNotification(
  type: RealtimeNotification['type'],
  message: string,
  actorName: string,
  projectId: string,
  taskId?: string | null
): RealtimeNotification {
  return {
    id: createId('ntf'),
    type,
    message,
    actorName,
    projectId,
    taskId: taskId ?? null,
    timestamp: new Date().toISOString(),
    read: false,
  };
}

// ---- HTTP + WebSocket Server ----
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const sockets = new Set<AuthedSocket>();

function getPresenceForProject(projectId: string | null): PresenceUser[] {
  const byUser = new Map<string, PresenceUser>();
  for (const ws of sockets) {
    if (ws.readyState !== WebSocket.OPEN || !ws.user) continue;
    if (projectId && ws.projectId !== projectId) continue;
    byUser.set(ws.user.id, {
      id: ws.user.id,
      name: ws.user.name,
      avatarUrl: ws.user.avatarUrl,
      role: ws.user.role,
      projectId: ws.projectId,
    });
  }
  return Array.from(byUser.values());
}

function sendEvent(ws: AuthedSocket, event: ServerWsEvent): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(event));
  }
}

function broadcastToProject(projectId: string, event: ServerWsEvent): void {
  for (const ws of sockets) {
    if (ws.readyState !== WebSocket.OPEN || !ws.user) continue;
    if (ws.projectId === projectId || canAccessProject(projectId, ws.user)) {
      if (event.type === 'presence:updated' && ws.projectId !== projectId) continue;
      sendEvent(ws, event);
    }
  }
}

function broadcastWorkspace(event: ServerWsEvent): void {
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN && ws.user) {
      sendEvent(ws, event);
    }
  }
}

const wsClientMsgSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('auth'),
    token: z.string().min(1),
    projectId: z.string().nullable().optional(),
  }),
  z.object({
    type: z.literal('subscribe'),
    projectId: z.string().min(1),
  }),
  z.object({
    type: z.literal('ping'),
  }),
]);

wss.on('connection', (rawSocket) => {
  const ws = rawSocket as AuthedSocket;
  ws.isAlive = true;
  ws.projectId = null;
  sockets.add(ws);

  const authTimer = setTimeout(() => {
    if (!ws.user) {
      ws.close(4001, 'Authentication timeout');
    }
  }, 8000);

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    try {
      const parsed = wsClientMsgSchema.safeParse(JSON.parse(raw.toString()));
      if (!parsed.success) return;
      const msg = parsed.data;

      if (msg.type === 'auth') {
        const user = store.verifySession(msg.token);
        if (!user) {
          ws.close(4001, 'Unauthorized');
          return;
        }
        clearTimeout(authTimer);
        ws.user = user;
        const targetProject = msg.projectId && canAccessProject(msg.projectId, user) ? msg.projectId : null;
        ws.projectId = targetProject;
        sendEvent(ws, {
          type: 'connected',
          userId: user.id,
          activeUsers: getPresenceForProject(targetProject),
        });
        if (targetProject) {
          broadcastToProject(targetProject, {
            type: 'presence:updated',
            projectId: targetProject,
            activeUsers: getPresenceForProject(targetProject),
          });
        }
        return;
      }

      if (!ws.user) {
        ws.close(4001, 'Unauthorized');
        return;
      }

      if (msg.type === 'subscribe') {
        if (!canAccessProject(msg.projectId, ws.user)) return;
        const previousProject = ws.projectId;
        ws.projectId = msg.projectId;
        if (previousProject && previousProject !== msg.projectId) {
          broadcastToProject(previousProject, {
            type: 'presence:updated',
            projectId: previousProject,
            activeUsers: getPresenceForProject(previousProject),
          });
        }
        broadcastToProject(msg.projectId, {
          type: 'presence:updated',
          projectId: msg.projectId,
          activeUsers: getPresenceForProject(msg.projectId),
        });
        return;
      }

      if (msg.type === 'ping') {
        sendEvent(ws, { type: 'pong', ts: Date.now() });
      }
    } catch {
      // Ignore malformed client frames
    }
  });

  ws.on('close', () => {
    clearTimeout(authTimer);
    const prevProject = ws.projectId;
    sockets.delete(ws);
    if (prevProject) {
      broadcastToProject(prevProject, {
        type: 'presence:updated',
        projectId: prevProject,
        activeUsers: getPresenceForProject(prevProject),
      });
    }
  });
});

const heartbeat = setInterval(() => {
  for (const ws of sockets) {
    if (!ws.isAlive) {
      ws.terminate();
      sockets.delete(ws);
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 25000);

server.on('close', () => {
  clearInterval(heartbeat);
});

// ---- Zod Schemas ----
const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(128),
  title: z.string().trim().max(80).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const demoLoginSchema = z.object({
  userId: z.string().min(1).optional(),
});

const createProjectSchema = z.object({
  key: z.string().trim().min(2).max(6),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional().default(''),
});

const createColumnSchema = z.object({
  title: z.string().trim().min(1).max(40),
  category: z.enum(['backlog', 'todo', 'in_progress', 'review', 'done']).default('todo'),
  wipLimit: z.number().int().min(1).max(99).nullable().optional().default(null),
});

const inviteMemberSchema = z.object({
  email: z.string().trim().email().max(120),
  name: z.string().trim().max(80).optional(),
  role: z.enum(['admin', 'editor', 'viewer']).default('editor'),
});

const createTaskSchema = z.object({
  columnId: z.string().min(1),
  title: z.string().trim().min(1).max(140),
  description: z.string().trim().max(4000).optional().default(''),
  priority: z.enum(['urgent', 'high', 'medium', 'low']).default('medium'),
  assigneeId: z.string().nullable().optional().default(null),
  labels: z.array(z.string().trim().max(28)).max(6).optional().default([]),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().default(null),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().default(null),
  isBlocked: z.boolean().optional().default(false),
  blockerReason: z.string().trim().max(300).optional().default(''),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(140).optional(),
  description: z.string().trim().max(4000).optional(),
  priority: z.enum(['urgent', 'high', 'medium', 'low']).optional(),
  isBlocked: z.boolean().optional(),
  blockerReason: z.string().trim().max(300).optional(),
  assigneeId: z.string().nullable().optional(),
  labels: z.array(z.string().trim().max(28)).max(6).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  columnId: z.string().min(1).optional(),
});

const moveTaskSchema = z.object({
  toColumnId: z.string().min(1),
  toPosition: z.number().int().min(0),
});

const createCommentSchema = z.object({
  body: z.string().trim().min(1).max(2000),
  parentId: z.string().nullable().optional().default(null),
});

const createAttachmentSchema = z.object({
  title: z.string().trim().min(1).max(120),
  url: z.string().trim().min(1).max(1000),
  kind: z.enum(['link', 'spec', 'design', 'pr', 'doc']).default('link'),
});

// ---- REST API Routes ----
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', wsClients: sockets.size });
});

app.get('/api/auth/demo-users', (_req, res) => {
  if (!DEMO_LOGIN_ENABLED) {
    res.json({ enabled: false, users: [] });
    return;
  }
  const showcaseIds = new Set(['usr_maya', 'usr_devon', 'usr_priya', 'usr_tomas']);
  const users = store.listUsers().filter((u) => showcaseIds.has(u.id));
  res.json({ enabled: true, users });
});

app.post('/api/auth/demo', (req, res) => {
  if (!DEMO_LOGIN_ENABLED) {
    res.status(403).json({ error: 'Workspace guest sign-in is disabled.' });
    return;
  }
  const parsed = demoLoginSchema.safeParse(req.body ?? {});
  const allowedIds = ['usr_maya', 'usr_devon', 'usr_priya', 'usr_tomas'];
  const requested = parsed.success && parsed.data.userId ? parsed.data.userId : 'usr_maya';
  const targetId = allowedIds.includes(requested) ? requested : 'usr_maya';
  const record = store.findUserById(targetId);
  if (!record) {
    res.status(404).json({ error: 'Workspace account not found.' });
    return;
  }
  const { passwordHash: _ph, ...pub } = record;
  const session = store.createSession(record.id);
  res.json({ user: pub, token: session.token, expiresAt: session.expiresAt });
});

app.post('/api/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid name, email, and password (8+ chars).' });
    return;
  }
  try {
    const user = store.createUser(parsed.data);
    const session = store.createSession(user.id);
    res.status(201).json({ user, token: session.token, expiresAt: session.expiresAt });
  } catch (err) {
    if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    console.error('Register failed:', err);
    res.status(500).json({ error: 'Could not create account.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide both email and password.' });
    return;
  }
  const record = store.findUserByEmail(parsed.data.email);
  if (!record || !verifyPassword(parsed.data.password, record.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const { passwordHash: _ph, ...pub } = record;
  const session = store.createSession(record.id);
  res.json({ user: pub, token: session.token, expiresAt: session.expiresAt });
});

app.post('/api/auth/logout', requireAuth, (req: AuthRequest, res) => {
  if (req.token) {
    store.revokeSession(req.token);
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

app.get('/api/workspace', requireAuth, (req: AuthRequest, res) => {
  res.json({
    workspace: store.getWorkspace(),
    users: store.listUsers(),
    projects: store.listProjectsForUser(req.user!.id),
  });
});

app.get('/api/search', requireAuth, (req: AuthRequest, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  res.json(store.searchAll(req.user!.id, q));
});

app.get('/api/projects', requireAuth, (req: AuthRequest, res) => {
  res.json({ projects: store.listProjectsForUser(req.user!.id) });
});

app.post('/api/projects', requireAuth, (req: AuthRequest, res) => {
  const parsed = createProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a project name and 2–6 character key.' });
    return;
  }
  try {
    const project = store.createProject({
      ...parsed.data,
      leadId: req.user!.id,
    });
    const notification = createNotification(
      'project:created',
      `${req.user!.name} created project ${project.name} (${project.key})`,
      req.user!.name,
      project.id
    );
    broadcastWorkspace({
      type: 'project:created',
      project,
      actor: req.user!,
      notification,
    });
    res.status(201).json({ project });
  } catch (err) {
    if (err instanceof Error && err.message === 'KEY_EXISTS') {
      res.status(409).json({ error: 'Project key already exists.' });
      return;
    }
    res.status(400).json({ error: 'Invalid project details.' });
  }
});

app.get('/api/projects/:projectId/snapshot', requireAuth, (req: AuthRequest, res) => {
  const { projectId } = req.params;
  const project = store.getProject(projectId);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (!canAccessProject(projectId, req.user!)) {
    res.status(403).json({ error: 'You do not have access to this project.' });
    return;
  }
  res.json({
    project,
    columns: store.getColumns(projectId),
    tasks: store.getTasks(projectId),
    members: store.getProjectMembers(projectId),
    activity: store.getActivity(projectId),
    activeUsers: getPresenceForProject(projectId),
  });
});

app.post('/api/projects/:projectId/columns', requireAuth, (req: AuthRequest, res) => {
  const { projectId } = req.params;
  if (!canEditProject(projectId, req.user!)) {
    res.status(403).json({ error: 'Insufficient permissions to add columns.' });
    return;
  }
  const parsed = createColumnSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid column title.' });
    return;
  }
  const column = store.createColumn({
    projectId,
    ...parsed.data,
    actorId: req.user!.id,
  });
  broadcastToProject(projectId, { type: 'column:created', projectId, column });
  res.status(201).json({ column });
});

app.post('/api/projects/:projectId/members', requireAuth, (req: AuthRequest, res) => {
  const { projectId } = req.params;
  if (!canManageMembers(projectId, req.user!)) {
    res.status(403).json({ error: 'Only project owners and admins can invite members.' });
    return;
  }
  const parsed = inviteMemberSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid email address and role.' });
    return;
  }
  const member = store.addProjectMember({
    projectId,
    ...parsed.data,
    actorId: req.user!.id,
  });
  const notification = createNotification(
    'member:added',
    `${req.user!.name} added ${member.user.name} as ${member.role}`,
    req.user!.name,
    projectId
  );
  broadcastToProject(projectId, {
    type: 'member:added',
    projectId,
    member,
    actor: req.user!,
    notification,
  });
  res.status(201).json({ member });
});

app.post('/api/projects/:projectId/tasks', requireAuth, (req: AuthRequest, res) => {
  const { projectId } = req.params;
  if (!canEditProject(projectId, req.user!)) {
    res.status(403).json({ error: 'Viewers cannot create tasks.' });
    return;
  }
  const parsed = createTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a task title and target column.' });
    return;
  }
  try {
    const task = store.createTask({
      projectId,
      ...parsed.data,
      reporterId: req.user!.id,
    });
    const notification = createNotification(
      'task:created',
      `${req.user!.name} created ${task.key}: ${task.title}`,
      req.user!.name,
      projectId,
      task.id
    );
    broadcastToProject(projectId, {
      type: 'task:created',
      projectId,
      task,
      actor: req.user!,
      notification,
    });
    res.status(201).json({ task });
  } catch {
    res.status(400).json({ error: 'Target column not found in project.' });
  }
});

app.get('/api/tasks/:taskId', requireAuth, (req: AuthRequest, res) => {
  const detail = store.getTaskDetail(req.params.taskId);
  if (!detail) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  if (!canAccessProject(detail.task.projectId, req.user!)) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  res.json(detail);
});

app.patch('/api/tasks/:taskId', requireAuth, (req: AuthRequest, res) => {
  const existing = store.findTask(req.params.taskId);
  if (!existing) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  if (!canEditProject(existing.projectId, req.user!)) {
    res.status(403).json({ error: 'Viewers cannot modify tasks.' });
    return;
  }
  const parsed = updateTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid task update fields.' });
    return;
  }
  const task = store.updateTask(existing.id, parsed.data, req.user!.id);
  const notification = createNotification(
    'task:updated',
    `${req.user!.name} updated ${task.key}`,
    req.user!.name,
    task.projectId,
    task.id
  );
  broadcastToProject(task.projectId, {
    type: 'task:updated',
    projectId: task.projectId,
    task,
    actor: req.user!,
    notification,
  });
  res.json({ task });
});

app.post('/api/tasks/:taskId/move', requireAuth, (req: AuthRequest, res) => {
  const existing = store.findTask(req.params.taskId);
  if (!existing) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  if (!canEditProject(existing.projectId, req.user!)) {
    res.status(403).json({ error: 'Viewers cannot move tasks.' });
    return;
  }
  const parsed = moveTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide destination column and position.' });
    return;
  }
  try {
    const moved = store.moveTask(existing.id, parsed.data.toColumnId, parsed.data.toPosition, req.user!.id);
    const cols = store.getColumns(moved.task.projectId);
    const toTitle = cols.find((c) => c.id === moved.toColumnId)?.title ?? 'column';
    const notification = createNotification(
      'task:moved',
      `${req.user!.name} moved ${moved.task.key} to ${toTitle}`,
      req.user!.name,
      moved.task.projectId,
      moved.task.id
    );
    broadcastToProject(moved.task.projectId, {
      type: 'task:moved',
      projectId: moved.task.projectId,
      task: moved.task,
      fromColumnId: moved.fromColumnId,
      toColumnId: moved.toColumnId,
      actor: req.user!,
      notification,
    });
    res.json({ task: moved.task });
  } catch {
    res.status(400).json({ error: 'Could not move task to that column.' });
  }
});

app.delete('/api/tasks/:taskId', requireAuth, (req: AuthRequest, res) => {
  const existing = store.findTask(req.params.taskId);
  if (!existing) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  if (!canEditProject(existing.projectId, req.user!)) {
    res.status(403).json({ error: 'Viewers cannot delete tasks.' });
    return;
  }
  const removed = store.deleteTask(existing.id, req.user!.id);
  const notification = createNotification(
    'task:deleted',
    `${req.user!.name} deleted ${removed.key}`,
    req.user!.name,
    removed.projectId
  );
  broadcastToProject(removed.projectId, {
    type: 'task:deleted',
    projectId: removed.projectId,
    taskId: removed.id,
    actor: req.user!,
    notification,
  });
  res.json({ ok: true, taskId: removed.id });
});

app.post('/api/tasks/:taskId/comments', requireAuth, (req: AuthRequest, res) => {
  const existing = store.findTask(req.params.taskId);
  if (!existing) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  if (!canEditProject(existing.projectId, req.user!)) {
    res.status(403).json({ error: 'Viewers cannot post comments.' });
    return;
  }
  const parsed = createCommentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Comment text is required.' });
    return;
  }
  const { comment, task } = store.addComment({
    taskId: existing.id,
    authorId: req.user!.id,
    parentId: parsed.data.parentId ?? null,
    body: parsed.data.body,
  });
  const notification = createNotification(
    'comment:created',
    `${req.user!.name} commented on ${task.key}`,
    req.user!.name,
    task.projectId,
    task.id
  );
  broadcastToProject(task.projectId, {
    type: 'comment:created',
    projectId: task.projectId,
    taskId: task.id,
    comment,
    actor: req.user!,
    notification,
  });
  res.status(201).json({ comment, task });
});

app.post('/api/tasks/:taskId/attachments', requireAuth, (req: AuthRequest, res) => {
  const existing = store.findTask(req.params.taskId);
  if (!existing) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  if (!canEditProject(existing.projectId, req.user!)) {
    res.status(403).json({ error: 'Viewers cannot add attachments.' });
    return;
  }
  const parsed = createAttachmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid title and URL.' });
    return;
  }
  if (!isSafeHttpUrl(parsed.data.url)) {
    res.status(400).json({ error: 'Attachment links must start with http:// or https://.' });
    return;
  }
  const { attachment, task } = store.addAttachment({
    taskId: existing.id,
    uploadedById: req.user!.id,
    ...parsed.data,
  });
  broadcastToProject(task.projectId, {
    type: 'attachment:created',
    projectId: task.projectId,
    taskId: task.id,
    attachment,
    actor: req.user!,
  });
  res.status(201).json({ attachment, task });
});

app.delete('/api/attachments/:attachmentId', requireAuth, (req: AuthRequest, res) => {
  const existing = store.findAttachment(req.params.attachmentId);
  if (!existing) {
    res.status(404).json({ error: 'Attachment not found.' });
    return;
  }
  const task = store.findTask(existing.taskId);
  if (task && !canEditProject(task.projectId, req.user!)) {
    res.status(403).json({ error: 'Viewers cannot remove attachments.' });
    return;
  }
  const removed = store.deleteAttachment(existing.id, req.user!.id);
  if (task) {
    broadcastToProject(task.projectId, {
      type: 'attachment:deleted',
      projectId: task.projectId,
      taskId: task.id,
      attachmentId: removed.id,
    });
  }
  res.json({ ok: true });
});

// ---- Vite Middleware / Static Serving ----
async function start() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`OrbitBoard server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start OrbitBoard server:', err);
  process.exit(1);
});
