import { Plus } from 'lucide-react';
import { Avatar } from './Avatar';
import type { StatusPost } from '../types';

export interface StatusGroup {
  ownerId: string;
  ownerName: string;
  ownerPhotoURL: string;
  items: StatusPost[];
  hasUnread: boolean;
}

interface StatusBarProps {
  currentUserName: string;
  currentUserPhoto: string;
  myStatuses: StatusPost[];
  contactGroups: StatusGroup[];
  onAddStatus: () => void;
  onOpenMyStatus: () => void;
  onOpenGroup: (group: StatusGroup) => void;
}

export function StatusBar({
  currentUserName,
  currentUserPhoto,
  myStatuses,
  contactGroups,
  onAddStatus,
  onOpenMyStatus,
  onOpenGroup,
}: StatusBarProps) {
  const hasMine = myStatuses.length > 0;

  return (
    <section className="border-b border-white/5 px-3 pt-2.5 pb-3">
      <div className="flex items-center justify-between px-1 mb-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-royal-300/80">
          Status
        </span>
        <span className="text-[10px] font-medium text-emeraldGlow-400/85">
          {contactGroups.length > 0
            ? `${contactGroups.length} ${contactGroups.length === 1 ? 'contact' : 'contacts'} · ${hasMine ? `${myStatuses.length} yours` : '24h'}`
            : hasMine
              ? `${myStatuses.length} active`
              : '24h updates'}
        </span>
      </div>

      <div className="flex items-start gap-3 overflow-x-auto pb-1 no-scrollbar">
        {/* My Status */}
        <div className="flex shrink-0 flex-col items-center gap-1.5 w-[64px]">
          <div className="relative">
            <button
              type="button"
              onClick={hasMine ? onOpenMyStatus : onAddStatus}
              className={`block rounded-full p-[2.5px] transition hover:scale-105 ${
                hasMine
                  ? 'bg-gradient-to-tr from-royal-600 via-royal-400 to-emeraldGlow-400 shadow-md shadow-royal-700/35'
                  : 'border border-dashed border-royal-300/45'
              }`}
              title={hasMine ? 'View your status' : 'Add status'}
            >
              <div className="rounded-full bg-obsidian-900 p-[2px]">
                <Avatar name={currentUserName} photoURL={currentUserPhoto} size="md" />
              </div>
            </button>
            <button
              type="button"
              onClick={onAddStatus}
              aria-label="Add status"
              title="Add Status"
              className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-emeraldGlow-500 text-obsidian-950 ring-2 ring-obsidian-900 shadow transition hover:scale-110 hover:bg-emeraldGlow-400"
            >
              <Plus className="h-3.5 w-3.5 stroke-[3]" />
            </button>
          </div>
          <span className="w-full truncate text-center text-[11px] font-semibold text-white/90">
            My Status
          </span>
        </div>

        {/* Contact Statuses */}
        {contactGroups.map((group) => {
          const shortName = group.ownerName.split(/\s+/)[0] || group.ownerName;
          return (
            <button
              key={group.ownerId}
              type="button"
              onClick={() => onOpenGroup(group)}
              className="flex shrink-0 flex-col items-center gap-1.5 w-[64px] group"
            >
              <div
                className={`rounded-full p-[2.5px] transition group-hover:scale-105 ${
                  group.hasUnread
                    ? 'bg-gradient-to-tr from-royal-600 via-royal-400 to-emeraldGlow-400 shadow-md shadow-emeraldGlow-600/25'
                    : 'bg-white/20'
                }`}
              >
                <div className="rounded-full bg-obsidian-900 p-[2px]">
                  <Avatar
                    name={group.ownerName}
                    photoURL={group.ownerPhotoURL}
                    size="md"
                  />
                </div>
              </div>
              <span className="w-full truncate text-center text-[11px] font-medium text-royal-300/90 group-hover:text-white">
                {shortName}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
