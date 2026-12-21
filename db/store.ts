import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ActivityLog,
  Attachment,
  AttachmentKind,
  BoardColumn,
  ColumnCategory,
  Comment,
  Project,
  ProjectMember,
  ProjectRole,
  PublicUser,
  Task,
  TaskPriority,
  Workspace,
  WorkspaceRole,
} from '../src/types.ts';

export interface UserRecord extends PublicUser {
  passwordHash: string;
}

export interface SessionRecord {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface ProjectMemberRecord {
  id: string;
  projectId: string;
  userId: string;
  role: ProjectRole;
  addedAt: string;
}

export interface DatabaseSchema {
  version: number;
  workspaces: Workspace[];
  users: UserRecord[];
  sessions: SessionRecord[];
  projects: Project[];
  projectMembers: ProjectMemberRecord[];
  columns: BoardColumn[];
  tasks: Task[];
  comments: Comment[];
  attachments: Attachment[];
  activityLogs: ActivityLog[];
  taskCounters: Record<string, number>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DEFAULT_STORE_PATH = process.env.DATA_FILE
  ? path.resolve(process.cwd(), process.env.DATA_FILE)
  : path.join(DATA_DIR, 'orbitboard.store.json');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(keyHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function createId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function toPublicUser(user: UserRecord): PublicUser {
  const { passwordHash: _passwordHash, ...pub } = user;
  return pub;
}

function isoDaysFromNow(days: number): string {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoHoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

export function buildSeedDatabase(): DatabaseSchema {
  const workspace: Workspace = {
    id: 'ws_helios',
    name: 'Helios Labs',
    slug: 'helios-labs',
    createdAt: isoHoursAgo(720),
  };

  const users: UserRecord[] = [
    {
      id: 'usr_maya',
      name: 'Maya Chen',
      email: 'maya@helioslabs.io',
      passwordHash: '',
      role: 'owner',
      title: 'Staff Product Lead',
      avatarUrl: '/src/assets/images/avatar_maya_1797859199691.jpg',
      createdAt: isoHoursAgo(720),
    },
    {
      id: 'usr_devon',
      name: 'Devon Brooks',
      email: 'devon@helioslabs.io',
      passwordHash: '',
      role: 'admin',
      title: 'Principal Systems Engineer',
      avatarUrl: '/src/assets/images/avatar_devon_1797859197853.jpg',
      createdAt: isoHoursAgo(680),
    },
    {
      id: 'usr_priya',
      name: 'Priya Patel',
      email: 'priya@helioslabs.io',
      passwordHash: '',
      role: 'member',
      title: 'Design Director',
      avatarUrl: '/src/assets/images/avatar_priya_1797859197948.jpg',
      createdAt: isoHoursAgo(620),
    },
    {
      id: 'usr_tomas',
      name: 'Tomas Lindqvist',
      email: 'tomas@helioslabs.io',
      passwordHash: '',
      role: 'member',
      title: 'Infrastructure Engineer',
      avatarUrl: '/src/assets/images/avatar_tomas_1797859198025.jpg',
      createdAt: isoHoursAgo(540),
    },
  ];

  const projects: Project[] = [
    {
      id: 'prj_orbit',
      workspaceId: workspace.id,
      key: 'ORB',
      name: 'OrbitBoard Platform',
      description: 'Spatial 3D Kanban command center, War Room overview, and collaborative task drawer.',
      leadId: 'usr_maya',
      createdAt: isoHoursAgo(480),
    },
    {
      id: 'prj_relay',
      workspaceId: workspace.id,
      key: 'RLY',
      name: 'Edge Relay Core',
      description: 'Real-time WebSocket fan-out cluster, presence synchronization, and regional failover.',
      leadId: 'usr_tomas',
      createdAt: isoHoursAgo(360),
    },
  ];

  const projectMembers: ProjectMemberRecord[] = [
    { id: 'pm_1', projectId: 'prj_orbit', userId: 'usr_maya', role: 'owner', addedAt: isoHoursAgo(480) },
    { id: 'pm_2', projectId: 'prj_orbit', userId: 'usr_devon', role: 'admin', addedAt: isoHoursAgo(460) },
    { id: 'pm_3', projectId: 'prj_orbit', userId: 'usr_priya', role: 'editor', addedAt: isoHoursAgo(420) },
    { id: 'pm_4', projectId: 'prj_orbit', userId: 'usr_tomas', role: 'editor', addedAt: isoHoursAgo(400) },
    { id: 'pm_5', projectId: 'prj_relay', userId: 'usr_tomas', role: 'owner', addedAt: isoHoursAgo(360) },
    { id: 'pm_6', projectId: 'prj_relay', userId: 'usr_devon', role: 'admin', addedAt: isoHoursAgo(340) },
    { id: 'pm_7', projectId: 'prj_relay', userId: 'usr_maya', role: 'viewer', addedAt: isoHoursAgo(320) },
  ];

  const columns: BoardColumn[] = [
    { id: 'col_orb_backlog', projectId: 'prj_orbit', title: 'Backlog', position: 0, wipLimit: null, category: 'backlog' },
    { id: 'col_orb_todo', projectId: 'prj_orbit', title: 'Ready', position: 1, wipLimit: 6, category: 'todo' },
    { id: 'col_orb_progress', projectId: 'prj_orbit', title: 'In Progress', position: 2, wipLimit: 4, category: 'in_progress' },
    { id: 'col_orb_review', projectId: 'prj_orbit', title: 'In Review', position: 3, wipLimit: 3, category: 'review' },
    { id: 'col_orb_done', projectId: 'prj_orbit', title: 'Shipped', position: 4, wipLimit: null, category: 'done' },

    { id: 'col_rly_todo', projectId: 'prj_relay', title: 'Queued', position: 0, wipLimit: null, category: 'todo' },
    { id: 'col_rly_progress', projectId: 'prj_relay', title: 'Building', position: 1, wipLimit: 3, category: 'in_progress' },
    { id: 'col_rly_review', projectId: 'prj_relay', title: 'Verification', position: 2, wipLimit: 3, category: 'review' },
    { id: 'col_rly_done', projectId: 'prj_relay', title: 'Deployed', position: 3, wipLimit: null, category: 'done' },
  ];

  const tasks: Task[] = [
    {
      id: 'tsk_orb_101',
      projectId: 'prj_orbit',
      columnId: 'col_orb_progress',
      key: 'ORB-101',
      title: 'Tune 3D column perspective tilt and drop physics',
      description: 'Refine rotateY tilt curve when dragging cards across columns so spatial depth remains calm and readable on 1440px and ultrawide displays. Respect prefers-reduced-motion automatically.',
      priority: 'high',
      isBlocked: false,
      blockerReason: '',
      assigneeId: 'usr_priya',
      reporterId: 'usr_maya',
      labels: ['Spatial UI', 'Frontend'],
      startDate: isoDaysFromNow(-4),
      dueDate: isoDaysFromNow(2),
      position: 0,
      createdAt: isoHoursAgo(96),
      updatedAt: isoHoursAgo(3),
    },
    {
      id: 'tsk_orb_102',
      projectId: 'prj_orbit',
      columnId: 'col_orb_progress',
      key: 'ORB-102',
      title: 'Resolve WebSocket reconnect race on duplicate task moves',
      description: 'Clients reconnecting during rapid drags occasionally receive stale position payloads. Apply idempotent sequence checks and reconcile snapshots on socket reopen.',
      priority: 'urgent',
      isBlocked: true,
      blockerReason: 'Awaiting load-test replay capture from Edge Relay staging cluster.',
      assigneeId: 'usr_devon',
      reporterId: 'usr_tomas',
      labels: ['Realtime', 'Backend'],
      startDate: isoDaysFromNow(-6),
      dueDate: isoDaysFromNow(1),
      position: 1,
      createdAt: isoHoursAgo(120),
      updatedAt: isoHoursAgo(1),
    },
    {
      id: 'tsk_orb_103',
      projectId: 'prj_orbit',
      columnId: 'col_orb_review',
      key: 'ORB-103',
      title: 'Spotlight command palette keyboard navigation',
      description: 'Verify Cmd/Ctrl+K focus trapping, instant filtering across tasks, projects, and team members, and jump-to-task drawer opening.',
      priority: 'medium',
      isBlocked: false,
      blockerReason: '',
      assigneeId: 'usr_maya',
      reporterId: 'usr_priya',
      labels: ['UX', 'Search'],
      startDate: isoDaysFromNow(-3),
      dueDate: isoDaysFromNow(3),
      position: 0,
      createdAt: isoHoursAgo(72),
      updatedAt: isoHoursAgo(5),
    },
    {
      id: 'tsk_orb_104',
      projectId: 'prj_orbit',
      columnId: 'col_orb_todo',
      key: 'ORB-104',
      title: 'Add timeline milestone markers and overdue indicators',
      description: 'Surface sprint boundary lines and clear text + icon indicators for blocked or overdue tasks inside the horizontal timeline view.',
      priority: 'high',
      isBlocked: false,
      blockerReason: '',
      assigneeId: 'usr_priya',
      reporterId: 'usr_maya',
      labels: ['Timeline', 'Design'],
      startDate: isoDaysFromNow(1),
      dueDate: isoDaysFromNow(7),
      position: 0,
      createdAt: isoHoursAgo(60),
      updatedAt: isoHoursAgo(18),
    },
    {
      id: 'tsk_orb_105',
      projectId: 'prj_orbit',
      columnId: 'col_orb_todo',
      key: 'ORB-105',
      title: 'Harden role-based permissions for member invitations',
      description: 'Ensure only project owners and admins can invite collaborators or mutate member role assignments while preserving viewer read-only safety.',
      priority: 'urgent',
      isBlocked: true,
      blockerReason: 'Pending security review on guest session upgrade path.',
      assigneeId: 'usr_devon',
      reporterId: 'usr_maya',
      labels: ['Security', 'Auth'],
      startDate: isoDaysFromNow(0),
      dueDate: isoDaysFromNow(4),
      position: 1,
      createdAt: isoHoursAgo(48),
      updatedAt: isoHoursAgo(6),
    },
    {
      id: 'tsk_orb_106',
      projectId: 'prj_orbit',
      columnId: 'col_orb_backlog',
      key: 'ORB-106',
      title: 'Bulk archive shipped cards older than 90 days',
      description: 'Add a workspace maintenance action that moves completed tasks into an archived partition while keeping audit history searchable.',
      priority: 'low',
      isBlocked: false,
      blockerReason: '',
      assigneeId: null,
      reporterId: 'usr_maya',
      labels: ['Operations'],
      startDate: isoDaysFromNow(9),
      dueDate: isoDaysFromNow(16),
      position: 0,
      createdAt: isoHoursAgo(140),
      updatedAt: isoHoursAgo(100),
    },
    {
      id: 'tsk_orb_107',
      projectId: 'prj_orbit',
      columnId: 'col_orb_backlog',
      key: 'ORB-107',
      title: 'Export sprint snapshot as structured JSON and CSV',
      description: 'Provide project leads with a one-click export of active tasks, assignees, priorities, and blocker status for executive reviews.',
      priority: 'medium',
      isBlocked: false,
      blockerReason: '',
      assigneeId: 'usr_tomas',
      reporterId: 'usr_maya',
      labels: ['Data', 'Backend'],
      startDate: isoDaysFromNow(6),
      dueDate: isoDaysFromNow(12),
      position: 1,
      createdAt: isoHoursAgo(110),
      updatedAt: isoHoursAgo(42),
    },
    {
      id: 'tsk_orb_108',
      projectId: 'prj_orbit',
      columnId: 'col_orb_done',
      key: 'ORB-108',
      title: 'Threaded task comments with activity audit trail',
      description: 'Delivered nested reply threads inside the task detail drawer paired with chronological state-change logs.',
      priority: 'high',
      isBlocked: false,
      blockerReason: '',
      assigneeId: 'usr_devon',
      reporterId: 'usr_maya',
      labels: ['Collaboration'],
      startDate: isoDaysFromNow(-11),
      dueDate: isoDaysFromNow(-3),
      position: 0,
      createdAt: isoHoursAgo(240),
      updatedAt: isoHoursAgo(24),
    },
    {
      id: 'tsk_orb_109',
      projectId: 'prj_orbit',
      columnId: 'col_orb_done',
      key: 'ORB-109',
      title: 'Dark obsidian design tokens and tabular numerals',
      description: 'Standardized slate surface elevation, Plus Jakarta Sans display hierarchy, and JetBrains Mono alignment across keys and timestamps.',
      priority: 'medium',
      isBlocked: false,
      blockerReason: '',
      assigneeId: 'usr_priya',
      reporterId: 'usr_priya',
      labels: ['Design System'],
      startDate: isoDaysFromNow(-13),
      dueDate: isoDaysFromNow(-5),
      position: 1,
      createdAt: isoHoursAgo(290),
      updatedAt: isoHoursAgo(36),
    },
    {
      id: 'tsk_orb_110',
      projectId: 'prj_orbit',
      columnId: 'col_orb_review',
      key: 'ORB-110',
      title: 'War Room isometric depth overview interactions',
      description: 'Render live column elevation planes with blocker highlights and direct jump-to-column focus scrolling.',
      priority: 'high',
      isBlocked: false,
      blockerReason: '',
      assigneeId: 'usr_maya',
      reporterId: 'usr_priya',
      labels: ['War Room', 'Spatial UI'],
      startDate: isoDaysFromNow(-2),
      dueDate: isoDaysFromNow(2),
      position: 1,
      createdAt: isoHoursAgo(52),
      updatedAt: isoHoursAgo(2),
    },
    {
      id: 'tsk_orb_111',
      projectId: 'prj_orbit',
      columnId: 'col_orb_todo',
      key: 'ORB-111',
      title: 'Automated PostgreSQL migration verification hook',
      description: 'Add a lightweight CI verification step that checks 001_init.sql and seed.sql apply cleanly on fresh PostgreSQL 16 containers.',
      priority: 'medium',
      isBlocked: false,
      blockerReason: '',
      assigneeId: 'usr_tomas',
      reporterId: 'usr_devon',
      labels: ['Database', 'Infra'],
      startDate: isoDaysFromNow(2),
      dueDate: isoDaysFromNow(8),
      position: 2,
      createdAt: isoHoursAgo(44),
      updatedAt: isoHoursAgo(12),
    },

    // Edge Relay Core project
    {
      id: 'tsk_rly_201',
      projectId: 'prj_relay',
      columnId: 'col_rly_progress',
      key: 'RLY-201',
      title: 'Benchmark fan-out latency across 10k active rooms',
      description: 'Measure p95 and p99 message broadcast times under bursty task-move traffic and tune batch flushing intervals.',
      priority: 'urgent',
      isBlocked: false,
      blockerReason: '',
      assigneeId: 'usr_tomas',
      reporterId: 'usr_tomas',
      labels: ['Performance', 'Infra'],
      startDate: isoDaysFromNow(-5),
      dueDate: isoDaysFromNow(2),
      position: 0,
      createdAt: isoHoursAgo(130),
      updatedAt: isoHoursAgo(4),
    },
    {
      id: 'tsk_rly_202',
      projectId: 'prj_relay',
      columnId: 'col_rly_review',
      key: 'RLY-202',
      title: 'Graceful polling fallback when proxy blocks upgrades',
      description: 'Detect repeated WebSocket upgrade failures and transition clients cleanly to lightweight 8-second delta sync without duplicate events.',
      priority: 'high',
      isBlocked: false,
      blockerReason: '',
      assigneeId: 'usr_devon',
      reporterId: 'usr_tomas',
      labels: ['Realtime', 'Resilience'],
      startDate: isoDaysFromNow(-3),
      dueDate: isoDaysFromNow(1),
      position: 0,
      createdAt: isoHoursAgo(88),
      updatedAt: isoHoursAgo(7),
    },
    {
      id: 'tsk_rly_203',
      projectId: 'prj_relay',
      columnId: 'col_rly_todo',
      key: 'RLY-203',
      title: 'Provision EU-North regional standby node',
      description: 'Replicate session invalidation signals across US-West and EU-North relay shards with automatic DNS failover.',
      priority: 'medium',
      isBlocked: true,
      blockerReason: 'Waiting on regional TLS certificate rotation approval.',
      assigneeId: 'usr_tomas',
      reporterId: 'usr_devon',
      labels: ['Security', 'Cloud'],
      startDate: isoDaysFromNow(3),
      dueDate: isoDaysFromNow(11),
      position: 0,
      createdAt: isoHoursAgo(64),
      updatedAt: isoHoursAgo(19),
    },
    {
      id: 'tsk_rly_204',
      projectId: 'prj_relay',
      columnId: 'col_rly_done',
      key: 'RLY-204',
      title: 'Heartbeat ping/pong presence eviction',
      description: 'Reap stale sockets after 30s missed heartbeat and emit room presence deltas to remaining collaborators.',
      priority: 'high',
      isBlocked: false,
      blockerReason: '',
      assigneeId: 'usr_devon',
      reporterId: 'usr_tomas',
      labels: ['Presence'],
      startDate: isoDaysFromNow(-9),
      dueDate: isoDaysFromNow(-2),
      position: 0,
      createdAt: isoHoursAgo(210),
      updatedAt: isoHoursAgo(30),
    },
  ];

  const comments: Comment[] = [
    {
      id: 'cmt_1',
      taskId: 'tsk_orb_102',
      authorId: 'usr_devon',
      parentId: null,
      body: 'Captured a repro when dragging across three columns while dropping the socket mid-flight. The server position wins, so I am tightening client reconciliation.',
      createdAt: isoHoursAgo(8),
    },
    {
      id: 'cmt_2',
      taskId: 'tsk_orb_102',
      authorId: 'usr_tomas',
      parentId: 'cmt_1',
      body: 'Edge Relay staging trace is running now. I will attach the replay log here once the 15-minute window completes.',
      createdAt: isoHoursAgo(6),
    },
    {
      id: 'cmt_3',
      taskId: 'tsk_orb_102',
      authorId: 'usr_maya',
      parentId: 'cmt_1',
      body: 'Thanks both — flagged this as urgent blocker in the War Room so we clear it before Friday review.',
      createdAt: isoHoursAgo(4),
    },
    {
      id: 'cmt_4',
      taskId: 'tsk_orb_101',
      authorId: 'usr_priya',
      parentId: null,
      body: 'Capped the column tilt at 4 degrees rotateY and kept translateZ subtle so card copy stays razor-sharp during hover and drop.',
      createdAt: isoHoursAgo(5),
    },
    {
      id: 'cmt_5',
      taskId: 'tsk_orb_110',
      authorId: 'usr_maya',
      parentId: null,
      body: 'War Room isometric planes now highlight blocked tasks in crimson with an explicit blocker count badge so risk pops immediately.',
      createdAt: isoHoursAgo(2),
    },
  ];

  const attachments: Attachment[] = [
    {
      id: 'att_1',
      taskId: 'tsk_orb_101',
      uploadedById: 'usr_priya',
      title: 'Spatial Elevation & Depth Spec',
      url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/perspective',
      kind: 'spec',
      createdAt: isoHoursAgo(20),
    },
    {
      id: 'att_2',
      taskId: 'tsk_orb_102',
      uploadedById: 'usr_devon',
      title: 'WebSocket Event Protocol Notes',
      url: 'https://datatracker.ietf.org/doc/html/rfc6455',
      kind: 'doc',
      createdAt: isoHoursAgo(14),
    },
    {
      id: 'att_3',
      taskId: 'tsk_orb_103',
      uploadedById: 'usr_maya',
      title: 'Keyboard Shortcut Accessibility Checklist',
      url: 'https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/',
      kind: 'design',
      createdAt: isoHoursAgo(11),
    },
  ];

  const activityLogs: ActivityLog[] = [
    {
      id: 'act_1',
      projectId: 'prj_orbit',
      taskId: 'tsk_orb_102',
      actorId: 'usr_devon',
      action: 'task:blocked',
      summary: 'marked ORB-102 as blocked awaiting staging trace',
      createdAt: isoHoursAgo(1),
    },
    {
      id: 'act_2',
      projectId: 'prj_orbit',
      taskId: 'tsk_orb_110',
      actorId: 'usr_maya',
      action: 'task:moved',
      summary: 'moved ORB-110 from In Progress to In Review',
      createdAt: isoHoursAgo(2),
    },
    {
      id: 'act_3',
      projectId: 'prj_orbit',
      taskId: 'tsk_orb_101',
      actorId: 'usr_priya',
      action: 'comment:created',
      summary: 'commented on ORB-101 about tilt damping curves',
      createdAt: isoHoursAgo(5),
    },
    {
      id: 'act_4',
      projectId: 'prj_orbit',
      taskId: 'tsk_orb_108',
      actorId: 'usr_devon',
      action: 'task:moved',
      summary: 'shipped ORB-108 to Shipped',
      createdAt: isoHoursAgo(24),
    },
    {
      id: 'act_5',
      projectId: 'prj_relay',
      taskId: 'tsk_rly_201',
      actorId: 'usr_tomas',
      action: 'task:created',
      summary: 'created RLY-201 in Building',
      createdAt: isoHoursAgo(130),
    },
  ];

  return {
    version: 1,
    workspaces: [workspace],
    users,
    sessions: [],
    projects,
    projectMembers,
    columns,
    tasks,
    comments,
    attachments,
    activityLogs,
    taskCounters: {
      prj_orbit: 111,
      prj_relay: 204,
    },
  };
}

class OrbitStore {
  private data: DatabaseSchema;
  private filePath: string;

  constructor(filePath = DEFAULT_STORE_PATH) {
    this.filePath = filePath;
    this.data = this.load();
  }

  private load(): DatabaseSchema {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseSchema;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.projects)) {
          return parsed;
        }
      }
    } catch (err) {
      console.error('Failed to read existing store, initializing fresh seed:', err);
    }
    const seeded = buildSeedDatabase();
    this.persist(seeded);
    return seeded;
  }

  private persist(next: DatabaseSchema = this.data): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf-8');
    fs.renameSync(tmpPath, this.filePath);
  }

  resetToSeed(): void {
    this.data = buildSeedDatabase();
    this.persist();
  }

  // ---- Auth & Users ----
  getWorkspace(): Workspace {
    return this.data.workspaces[0];
  }

  listUsers(): PublicUser[] {
    return this.data.users.map(toPublicUser);
  }

  findUserById(userId: string): UserRecord | undefined {
    return this.data.users.find((u) => u.id === userId);
  }

  findUserByEmail(email: string): UserRecord | undefined {
    const normalized = email.trim().toLowerCase();
    return this.data.users.find((u) => u.email.toLowerCase() === normalized);
  }

  createUser(input: {
    name: string;
    email: string;
    password: string;
    title?: string;
    role?: WorkspaceRole;
  }): PublicUser {
    const email = input.email.trim().toLowerCase();
    if (this.findUserByEmail(email)) {
      throw new Error('EMAIL_EXISTS');
    }
    const user: UserRecord = {
      id: createId('usr'),
      name: input.name.trim(),
      email,
      passwordHash: hashPassword(input.password),
      role: input.role ?? 'member',
      title: input.title?.trim() || 'Product Engineer',
      avatarUrl: null,
      createdAt: new Date().toISOString(),
    };
    this.data.users.push(user);

    // Grant membership to the default project so new members immediately see a board
    const defaultProject = this.data.projects[0];
    if (defaultProject) {
      this.data.projectMembers.push({
        id: createId('pm'),
        projectId: defaultProject.id,
        userId: user.id,
        role: 'editor',
        addedAt: new Date().toISOString(),
      });
    }

    this.persist();
    return toPublicUser(user);
  }

  createSession(userId: string): { token: string; expiresAt: string } {
    const now = Date.now();
    // Prune expired sessions opportunistically
    this.data.sessions = this.data.sessions.filter(
      (s) => new Date(s.expiresAt).getTime() > now
    );
    const token = generateToken();
    const expiresAt = new Date(now + 24 * 60 * 60 * 1000).toISOString();
    this.data.sessions.push({
      tokenHash: hashToken(token),
      userId,
      createdAt: new Date(now).toISOString(),
      expiresAt,
    });
    this.persist();
    return { token, expiresAt };
  }

  verifySession(rawToken: string): PublicUser | null {
    if (!rawToken) return null;
    const tokenHash = hashToken(rawToken);
    const session = this.data.sessions.find((s) => s.tokenHash === tokenHash);
    if (!session) return null;
    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      this.data.sessions = this.data.sessions.filter((s) => s.tokenHash !== tokenHash);
      this.persist();
      return null;
    }
    const user = this.findUserById(session.userId);
    return user ? toPublicUser(user) : null;
  }

  revokeSession(rawToken: string): void {
    const tokenHash = hashToken(rawToken);
    const before = this.data.sessions.length;
    this.data.sessions = this.data.sessions.filter((s) => s.tokenHash !== tokenHash);
    if (this.data.sessions.length !== before) {
      this.persist();
    }
  }

  // ---- Projects & Membership ----
  getUserProjectRole(projectId: string, userId: string): ProjectRole | null {
    const m = this.data.projectMembers.find(
      (pm) => pm.projectId === projectId && pm.userId === userId
    );
    return m ? m.role : null;
  }

  listProjectsForUser(userId: string): Project[] {
    const user = this.findUserById(userId);
    const isWorkspacePrivileged = user?.role === 'owner' || user?.role === 'admin';
    const memberProjectIds = new Set(
      this.data.projectMembers
        .filter((pm) => pm.userId === userId)
        .map((pm) => pm.projectId)
    );

    return this.data.projects
      .filter((p) => isWorkspacePrivileged || memberProjectIds.has(p.id))
      .map((p) => this.enrichProject(p));
  }

  enrichProject(project: Project): Project {
    const projectTasks = this.data.tasks.filter((t) => t.projectId === project.id);
    const doneColIds = new Set(
      this.data.columns
        .filter((c) => c.projectId === project.id && c.category === 'done')
        .map((c) => c.id)
    );
    const memberCount = this.data.projectMembers.filter((m) => m.projectId === project.id).length;
    return {
      ...project,
      memberCount,
      taskCount: projectTasks.length,
      doneCount: projectTasks.filter((t) => doneColIds.has(t.columnId)).length,
      blockedCount: projectTasks.filter((t) => t.isBlocked).length,
    };
  }

  getProject(projectId: string): Project | undefined {
    const p = this.data.projects.find((proj) => proj.id === projectId);
    return p ? this.enrichProject(p) : undefined;
  }

  createProject(input: {
    key: string;
    name: string;
    description: string;
    leadId: string;
  }): Project {
    const normalizedKey = input.key.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (!normalizedKey) throw new Error('INVALID_KEY');
    if (this.data.projects.some((p) => p.key === normalizedKey)) {
      throw new Error('KEY_EXISTS');
    }

    const project: Project = {
      id: createId('prj'),
      workspaceId: this.getWorkspace().id,
      key: normalizedKey,
      name: input.name.trim(),
      description: input.description.trim(),
      leadId: input.leadId,
      createdAt: new Date().toISOString(),
    };

    this.data.projects.push(project);
    this.data.taskCounters[project.id] = 100;

    this.data.projectMembers.push({
      id: createId('pm'),
      projectId: project.id,
      userId: input.leadId,
      role: 'owner',
      addedAt: new Date().toISOString(),
    });

    const defaultCols: Array<{ title: string; category: ColumnCategory; wipLimit: number | null }> = [
      { title: 'Backlog', category: 'backlog', wipLimit: null },
      { title: 'Ready', category: 'todo', wipLimit: 6 },
      { title: 'In Progress', category: 'in_progress', wipLimit: 4 },
      { title: 'In Review', category: 'review', wipLimit: 3 },
      { title: 'Shipped', category: 'done', wipLimit: null },
    ];
    defaultCols.forEach((c, idx) => {
      this.data.columns.push({
        id: createId('col'),
        projectId: project.id,
        title: c.title,
        position: idx,
        wipLimit: c.wipLimit,
        category: c.category,
      });
    });

    this.recordActivity(project.id, null, input.leadId, 'project:created', `created project ${project.name} (${project.key})`);
    this.persist();
    return this.enrichProject(project);
  }

  getProjectMembers(projectId: string): ProjectMember[] {
    return this.data.projectMembers
      .filter((pm) => pm.projectId === projectId)
      .map((pm) => {
        const user = this.findUserById(pm.userId);
        if (!user) return null;
        return {
          ...pm,
          user: toPublicUser(user),
        };
      })
      .filter((x): x is ProjectMember => x !== null);
  }

  addProjectMember(input: {
    projectId: string;
    email: string;
    name?: string;
    role: ProjectRole;
    actorId: string;
  }): ProjectMember {
    const email = input.email.trim().toLowerCase();
    let user = this.findUserByEmail(email);
    if (!user) {
      // Create invited workspace account (password login disabled until set or SSO)
      const derivedName =
        input.name?.trim() ||
        email
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (ch) => ch.toUpperCase());
      user = {
        id: createId('usr'),
        name: derivedName,
        email,
        passwordHash: '',
        role: 'member',
        title: 'Collaborator',
        avatarUrl: null,
        createdAt: new Date().toISOString(),
      };
      this.data.users.push(user);
    }

    const existing = this.data.projectMembers.find(
      (pm) => pm.projectId === input.projectId && pm.userId === user!.id
    );
    if (existing) {
      existing.role = input.role;
      this.recordActivity(
        input.projectId,
        null,
        input.actorId,
        'member:updated',
        `updated ${user.name}'s role to ${input.role}`
      );
      this.persist();
      return { ...existing, user: toPublicUser(user) };
    }

    const member: ProjectMemberRecord = {
      id: createId('pm'),
      projectId: input.projectId,
      userId: user.id,
      role: input.role,
      addedAt: new Date().toISOString(),
    };
    this.data.projectMembers.push(member);
    this.recordActivity(
      input.projectId,
      null,
      input.actorId,
      'member:added',
      `invited ${user.name} as ${input.role}`
    );
    this.persist();
    return { ...member, user: toPublicUser(user) };
  }

  // ---- Columns ----
  getColumns(projectId: string): BoardColumn[] {
    return this.data.columns
      .filter((c) => c.projectId === projectId)
      .sort((a, b) => a.position - b.position);
  }

  createColumn(input: {
    projectId: string;
    title: string;
    category: ColumnCategory;
    wipLimit: number | null;
    actorId: string;
  }): BoardColumn {
    const existing = this.getColumns(input.projectId);
    const col: BoardColumn = {
      id: createId('col'),
      projectId: input.projectId,
      title: input.title.trim(),
      position: existing.length,
      wipLimit: input.wipLimit,
      category: input.category,
    };
    this.data.columns.push(col);
    this.recordActivity(
      input.projectId,
      null,
      input.actorId,
      'column:created',
      `added column ${col.title}`
    );
    this.persist();
    return col;
  }

  // ---- Tasks ----
  getTasks(projectId: string): Task[] {
    return this.data.tasks
      .filter((t) => t.projectId === projectId)
      .sort((a, b) => a.position - b.position)
      .map((t) => this.enrichTask(t));
  }

  enrichTask(task: Task): Task {
    const commentCount = this.data.comments.filter((c) => c.taskId === task.id).length;
    const attachmentCount = this.data.attachments.filter((a) => a.taskId === task.id).length;
    return { ...task, commentCount, attachmentCount };
  }

  findTask(taskId: string): Task | undefined {
    const t = this.data.tasks.find((item) => item.id === taskId);
    return t ? this.enrichTask(t) : undefined;
  }

  searchAll(userId: string, query: string): { projects: Project[]; tasks: Task[]; users: PublicUser[] } {
    const q = query.trim().toLowerCase();
    const visibleProjects = this.listProjectsForUser(userId);
    const visibleIds = new Set(visibleProjects.map((p) => p.id));

    const projects = q
      ? visibleProjects.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.key.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q)
        )
      : visibleProjects;

    const tasks = this.data.tasks
      .filter((t) => visibleIds.has(t.projectId))
      .filter((t) => {
        if (!q) return true;
        return (
          t.key.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.labels.some((l) => l.toLowerCase().includes(q)) ||
          t.priority.toLowerCase().includes(q)
        );
      })
      .slice(0, 20)
      .map((t) => this.enrichTask(t));

    const users = this.listUsers()
      .filter(
        (u) =>
          !q ||
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.title.toLowerCase().includes(q)
      )
      .slice(0, 10);

    return { projects, tasks, users };
  }

  createTask(input: {
    projectId: string;
    columnId: string;
    title: string;
    description: string;
    priority: TaskPriority;
    assigneeId: string | null;
    reporterId: string;
    labels: string[];
    startDate: string | null;
    dueDate: string | null;
    isBlocked?: boolean;
    blockerReason?: string;
  }): Task {
    const project = this.data.projects.find((p) => p.id === input.projectId);
    const col = this.data.columns.find(
      (c) => c.id === input.columnId && c.projectId === input.projectId
    );
    if (!project || !col) {
      throw new Error('INVALID_TARGET');
    }

    const nextNum = (this.data.taskCounters[project.id] ?? 100) + 1;
    this.data.taskCounters[project.id] = nextNum;

    const colTasks = this.data.tasks.filter((t) => t.columnId === col.id);
    const now = new Date().toISOString();
    const task: Task = {
      id: createId('tsk'),
      projectId: project.id,
      columnId: col.id,
      key: `${project.key}-${nextNum}`,
      title: input.title.trim(),
      description: input.description.trim(),
      priority: input.priority,
      isBlocked: Boolean(input.isBlocked),
      blockerReason: input.blockerReason?.trim() || '',
      assigneeId: input.assigneeId || null,
      reporterId: input.reporterId,
      labels: input.labels.map((l) => l.trim()).filter(Boolean).slice(0, 6),
      startDate: input.startDate || null,
      dueDate: input.dueDate || null,
      position: colTasks.length,
      createdAt: now,
      updatedAt: now,
    };

    this.data.tasks.push(task);
    this.recordActivity(
      project.id,
      task.id,
      input.reporterId,
      'task:created',
      `created ${task.key} in ${col.title}`
    );
    this.persist();
    return this.enrichTask(task);
  }

  updateTask(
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
    }>,
    actorId: string
  ): Task {
    const task = this.data.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error('NOT_FOUND');

    const changes: string[] = [];
    if (typeof patch.title === 'string' && patch.title.trim() && patch.title.trim() !== task.title) {
      task.title = patch.title.trim();
      changes.push('renamed');
    }
    if (typeof patch.description === 'string' && patch.description !== task.description) {
      task.description = patch.description.trim();
      changes.push('updated description');
    }
    if (patch.priority && patch.priority !== task.priority) {
      task.priority = patch.priority;
      changes.push(`set priority to ${patch.priority}`);
    }
    if (typeof patch.isBlocked === 'boolean' && patch.isBlocked !== task.isBlocked) {
      task.isBlocked = patch.isBlocked;
      changes.push(patch.isBlocked ? 'marked as blocked' : 'cleared blocker');
    }
    if (typeof patch.blockerReason === 'string') {
      task.blockerReason = patch.blockerReason.trim();
    }
    if (patch.assigneeId !== undefined && patch.assigneeId !== task.assigneeId) {
      task.assigneeId = patch.assigneeId;
      const assignee = patch.assigneeId ? this.findUserById(patch.assigneeId)?.name : 'Unassigned';
      changes.push(`assigned to ${assignee ?? 'Unassigned'}`);
    }
    if (Array.isArray(patch.labels)) {
      task.labels = patch.labels.map((l) => l.trim()).filter(Boolean).slice(0, 6);
    }
    if (patch.startDate !== undefined) task.startDate = patch.startDate;
    if (patch.dueDate !== undefined) task.dueDate = patch.dueDate;

    if (patch.columnId && patch.columnId !== task.columnId) {
      const targetCol = this.data.columns.find(
        (c) => c.id === patch.columnId && c.projectId === task.projectId
      );
      if (targetCol) {
        const oldCol = this.data.columns.find((c) => c.id === task.columnId);
        task.columnId = targetCol.id;
        task.position = this.data.tasks.filter((t) => t.columnId === targetCol.id && t.id !== task.id).length;
        changes.push(`moved from ${oldCol?.title ?? 'previous'} to ${targetCol.title}`);
      }
    }

    task.updatedAt = new Date().toISOString();
    if (changes.length > 0) {
      this.recordActivity(
        task.projectId,
        task.id,
        actorId,
        'task:updated',
        `${changes.join(', ')} on ${task.key}`
      );
    }
    this.persist();
    return this.enrichTask(task);
  }

  moveTask(
    taskId: string,
    toColumnId: string,
    toPosition: number,
    actorId: string
  ): { task: Task; fromColumnId: string; toColumnId: string } {
    const task = this.data.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error('NOT_FOUND');

    const toCol = this.data.columns.find(
      (c) => c.id === toColumnId && c.projectId === task.projectId
    );
    if (!toCol) throw new Error('INVALID_COLUMN');

    const fromColumnId = task.columnId;
    const fromCol = this.data.columns.find((c) => c.id === fromColumnId);

    // Reorder destination column cleanly
    const destTasks = this.data.tasks
      .filter((t) => t.columnId === toColumnId && t.id !== task.id)
      .sort((a, b) => a.position - b.position);

    const clampedPos = Math.max(0, Math.min(toPosition, destTasks.length));
    task.columnId = toColumnId;
    destTasks.splice(clampedPos, 0, task);
    destTasks.forEach((t, idx) => {
      t.position = idx;
    });

    // Reindex origin column if changed
    if (fromColumnId !== toColumnId) {
      const srcTasks = this.data.tasks
        .filter((t) => t.columnId === fromColumnId)
        .sort((a, b) => a.position - b.position);
      srcTasks.forEach((t, idx) => {
        t.position = idx;
      });
      this.recordActivity(
        task.projectId,
        task.id,
        actorId,
        'task:moved',
        `moved ${task.key} from ${fromCol?.title ?? 'previous'} to ${toCol.title}`
      );
    }

    task.updatedAt = new Date().toISOString();
    this.persist();
    return { task: this.enrichTask(task), fromColumnId, toColumnId };
  }

  deleteTask(taskId: string, actorId: string): Task {
    const idx = this.data.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) throw new Error('NOT_FOUND');
    const [removed] = this.data.tasks.splice(idx, 1);

    this.data.comments = this.data.comments.filter((c) => c.taskId !== taskId);
    this.data.attachments = this.data.attachments.filter((a) => a.taskId !== taskId);

    this.recordActivity(
      removed.projectId,
      null,
      actorId,
      'task:deleted',
      `deleted ${removed.key} (${removed.title})`
    );
    this.persist();
    return removed;
  }

  // ---- Comments & Attachments ----
  getTaskDetail(taskId: string): {
    task: Task;
    comments: Comment[];
    attachments: Attachment[];
    activity: ActivityLog[];
  } | null {
    const task = this.findTask(taskId);
    if (!task) return null;

    const comments = this.data.comments
      .filter((c) => c.taskId === taskId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((c) => {
        const author = this.findUserById(c.authorId);
        return { ...c, author: author ? toPublicUser(author) : undefined };
      });

    const attachments = this.data.attachments
      .filter((a) => a.taskId === taskId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((a) => {
        const uploader = this.findUserById(a.uploadedById);
        return { ...a, uploadedBy: uploader ? toPublicUser(uploader) : undefined };
      });

    const activity = this.getActivity(task.projectId, taskId);
    return { task, comments, attachments, activity };
  }

  addComment(input: {
    taskId: string;
    authorId: string;
    parentId: string | null;
    body: string;
  }): { comment: Comment; task: Task } {
    const task = this.data.tasks.find((t) => t.id === input.taskId);
    if (!task) throw new Error('NOT_FOUND');

    const parentValid =
      !input.parentId ||
      this.data.comments.some((c) => c.id === input.parentId && c.taskId === input.taskId);

    const comment: Comment = {
      id: createId('cmt'),
      taskId: input.taskId,
      authorId: input.authorId,
      parentId: parentValid ? input.parentId : null,
      body: input.body.trim(),
      createdAt: new Date().toISOString(),
    };
    this.data.comments.push(comment);
    task.updatedAt = comment.createdAt;

    this.recordActivity(
      task.projectId,
      task.id,
      input.authorId,
      'comment:created',
      `commented on ${task.key}`
    );
    this.persist();

    const author = this.findUserById(comment.authorId);
    return {
      comment: { ...comment, author: author ? toPublicUser(author) : undefined },
      task: this.enrichTask(task),
    };
  }

  addAttachment(input: {
    taskId: string;
    uploadedById: string;
    title: string;
    url: string;
    kind: AttachmentKind;
  }): { attachment: Attachment; task: Task } {
    const task = this.data.tasks.find((t) => t.id === input.taskId);
    if (!task) throw new Error('NOT_FOUND');

    const attachment: Attachment = {
      id: createId('att'),
      taskId: input.taskId,
      uploadedById: input.uploadedById,
      title: input.title.trim(),
      url: input.url.trim(),
      kind: input.kind,
      createdAt: new Date().toISOString(),
    };
    this.data.attachments.push(attachment);
    this.recordActivity(
      task.projectId,
      task.id,
      input.uploadedById,
      'attachment:created',
      `attached "${attachment.title}" to ${task.key}`
    );
    this.persist();

    const uploader = this.findUserById(attachment.uploadedById);
    return {
      attachment: { ...attachment, uploadedBy: uploader ? toPublicUser(uploader) : undefined },
      task: this.enrichTask(task),
    };
  }

  findAttachment(attachmentId: string): Attachment | undefined {
    return this.data.attachments.find((a) => a.id === attachmentId);
  }

  deleteAttachment(attachmentId: string, actorId: string): Attachment {
    const idx = this.data.attachments.findIndex((a) => a.id === attachmentId);
    if (idx === -1) throw new Error('NOT_FOUND');
    const [removed] = this.data.attachments.splice(idx, 1);
    const task = this.data.tasks.find((t) => t.id === removed.taskId);
    if (task) {
      this.recordActivity(
        task.projectId,
        task.id,
        actorId,
        'attachment:deleted',
        `removed link "${removed.title}" from ${task.key}`
      );
    }
    this.persist();
    return removed;
  }

  // ---- Activity ----
  getActivity(projectId: string, taskId?: string): ActivityLog[] {
    return this.data.activityLogs
      .filter((a) => a.projectId === projectId && (!taskId || a.taskId === taskId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 60)
      .map((a) => {
        const actor = this.findUserById(a.actorId);
        return { ...a, actor: actor ? toPublicUser(actor) : undefined };
      });
  }

  recordActivity(
    projectId: string,
    taskId: string | null,
    actorId: string,
    action: string,
    summary: string
  ): ActivityLog {
    const entry: ActivityLog = {
      id: createId('act'),
      projectId,
      taskId,
      actorId,
      action,
      summary,
      createdAt: new Date().toISOString(),
    };
    this.data.activityLogs.unshift(entry);
    if (this.data.activityLogs.length > 400) {
      this.data.activityLogs = this.data.activityLogs.slice(0, 400);
    }
    return entry;
  }

  enrichActivity(entry: ActivityLog): ActivityLog {
    const actor = this.findUserById(entry.actorId);
    return { ...entry, actor: actor ? toPublicUser(actor) : undefined };
  }
}

export const store = new OrbitStore();
