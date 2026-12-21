import {
  FolderKanban,
  Layers3,
  LogOut,
  Plus,
  Radar,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import type { Project, ProjectMember, PublicUser, Workspace } from '../types';
import { Avatar } from './Avatar';

interface SidebarProps {
  workspace: Workspace | null;
  currentUser: PublicUser;
  projects: Project[];
  activeProjectId: string | null;
  members: ProjectMember[];
  warRoomOpen: boolean;
  mobileOpen: boolean;
  canManageMembers: boolean;
  onCloseMobile: () => void;
  onSelectProject: (projectId: string) => void;
  onOpenNewProject: () => void;
  onOpenInvite: () => void;
  onOpenSearch: () => void;
  onToggleWarRoom: () => void;
  onLogout: () => void;
}

export function Sidebar({
  workspace,
  currentUser,
  projects,
  activeProjectId,
  members,
  warRoomOpen,
  mobileOpen,
  canManageMembers,
  onCloseMobile,
  onSelectProject,
  onOpenNewProject,
  onOpenInvite,
  onOpenSearch,
  onToggleWarRoom,
  onLogout,
}: SidebarProps) {
  const content = (
    <aside className="flex h-full w-[260px] shrink-0 flex-col border-r border-[#1F2533] bg-[#0F1219]">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between border-b border-[#1F2533] px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <Layers3 className="h-5 w-5 shrink-0 text-[#5B7CFA]" strokeWidth={1.9} />
          <div className="min-w-0">
            <p className="truncate font-display text-[15px] font-semibold tracking-tight text-[#EDF0F7]">
              OrbitBoard
            </p>
            <p className="truncate text-[11px] text-[#788299]">
              {workspace?.name ?? 'Workspace'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="rounded-md p-1 text-[#7C879E] hover:bg-[#1A202D] hover:text-[#EDF0F7] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Quick search trigger */}
      <div className="px-3 pt-3">
        <button
          type="button"
          onClick={() => {
            onOpenSearch();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-between rounded-lg border border-[#232938] bg-[#141822] px-3 py-2 text-xs text-[#8C96AA] transition-colors hover:border-[#343E54] hover:text-[#EDF0F7]"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" />
            <span>Spotlight search</span>
          </span>
          <kbd className="font-mono text-[10px] text-[#667085]">⌘K</kbd>
        </button>
      </div>

      {/* Navigation sections */}
      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        <div className="space-y-1">
          <p className="px-2 pb-1 text-[11px] font-medium text-[#6C768C]">Overview</p>
          <button
            type="button"
            onClick={() => {
              onToggleWarRoom();
              onCloseMobile();
            }}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
              warRoomOpen
                ? 'bg-[#5B7CFA]/15 text-[#DCE4FF]'
                : 'text-[#A2ACC0] hover:bg-[#171C27] hover:text-[#EDF0F7]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Radar className="h-4 w-4 shrink-0" />
              <span>War Room map</span>
            </span>
            <span className="font-mono text-[11px] text-[#6F7B94]">
              {warRoomOpen ? 'On' : 'Off'}
            </span>
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between px-2 pb-1">
            <p className="text-[11px] font-medium text-[#6C768C]">Projects</p>
            <button
              type="button"
              onClick={onOpenNewProject}
              title="Create project"
              className="rounded p-1 text-[#7C879E] transition-colors hover:bg-[#1A202D] hover:text-[#EDF0F7]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          {projects.map((project) => {
            const active = project.id === activeProjectId;
            return (
              <button
                key={project.id}
                type="button"
                onClick={() => {
                  onSelectProject(project.id);
                  onCloseMobile();
                }}
                className={`group flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition-colors ${
                  active
                    ? 'bg-[#191F2C] text-[#EDF0F7]'
                    : 'text-[#9CA6BA] hover:bg-[#151A24] hover:text-[#EDF0F7]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <FolderKanban
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-[#5B7CFA]' : 'text-[#6C768C] group-hover:text-[#9CA6BA]'
                    }`}
                  />
                  <span className="truncate text-[13px] font-medium">{project.name}</span>
                </span>
                <span className="ml-2 shrink-0 font-mono text-[11px] tabular-nums text-[#6F7B94]">
                  {project.key}
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between px-2">
            <p className="text-[11px] font-medium text-[#6C768C]">Team</p>
            {canManageMembers && (
              <button
                type="button"
                onClick={onOpenInvite}
                title="Invite member"
                className="rounded p-1 text-[#7C879E] transition-colors hover:bg-[#1A202D] hover:text-[#EDF0F7]"
              >
                <UserPlus className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="space-y-1">
            {members.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={member.user.name} src={member.user.avatarUrl} size="sm" />
                  <span className="truncate text-xs text-[#C5CEE0]">{member.user.name}</span>
                </div>
                <span className="shrink-0 text-[11px] capitalize text-[#6E788E]">
                  {member.role}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Signed-in user footer */}
      <div className="flex items-center justify-between border-t border-[#1F2533] px-3 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={currentUser.name} src={currentUser.avatarUrl} size="md" />
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-[#EDF0F7]">{currentUser.name}</p>
            <p className="truncate text-[11px] capitalize text-[#788299]">{currentUser.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          title="Sign out"
          aria-label="Sign out"
          className="rounded-md p-1.5 text-[#7C879E] transition-colors hover:bg-[#1A202D] hover:text-[#EDF0F7]"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden h-full lg:block">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="absolute inset-0 bg-black/65 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
