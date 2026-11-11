import { useState } from 'react';
import type { ConnectionStatus, Peer } from '../collab/hooks';
import { MAX_NAME_LENGTH, type User } from '../collab/identity';
import { Icon } from './icons';
import { readableInk } from './color';

const STATUS: Record<ConnectionStatus, { label: string; detail: string }> = {
  connected: { label: 'Live', detail: 'Changes reach everyone instantly.' },
  connecting: { label: 'Connecting', detail: 'Reaching the board server.' },
  disconnected: { label: 'Offline', detail: 'Keep drawing: your edits merge when the connection returns.' },
};
const MAX_AVATARS = 4;

interface TopBarProps {
  roomId: string;
  status: ConnectionStatus;
  user: User;
  peers: readonly Peer[];
  onRename: (name: string) => void;
  onShare: () => void;
  onExport: (format: 'png' | 'svg') => void;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();

function Avatar({ user }: { user: User }) {
  return (
    <span className="avatar" style={{ background: user.color, color: readableInk(user.color) }} title={user.name}>
      {initials(user.name)}
    </span>
  );
}

function NameEditor({ user, onRename }: { user: User; onRename: (name: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(user.name);

  if (!editing) {
    return (
      <button
        type="button"
        className="me"
        title="Change your name"
        onClick={() => {
          setValue(user.name);
          setEditing(true);
        }}
      >
        <Avatar user={user} />
        <span className="me-name">{user.name}</span>
      </button>
    );
  }
  const save = () => {
    const name = value.trim().slice(0, MAX_NAME_LENGTH);
    if (name && name !== user.name) onRename(name);
    setEditing(false);
  };
  return (
    <form
      className="me"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Avatar user={user} />
      <input
        className="me-input"
        aria-label="Your name"
        value={value}
        maxLength={MAX_NAME_LENGTH}
        autoFocus
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}
      />
    </form>
  );
}

export function TopBar({ roomId, status, user, peers, onRename, onShare, onExport }: TopBarProps) {
  const shown = peers.slice(0, MAX_AVATARS);
  const { label, detail } = STATUS[status];
  return (
    <header className="topbar">
      <div className="topbar-group">
        <a className="wordmark" href="/" aria-label="sketchroom home">
          sketchroom
        </a>
        <span className="room-code" title="Board id">
          {roomId}
        </span>
        <span className={`status status-${status}`} title={detail} role="status">
          <span className="status-dot" aria-hidden="true" />
          {label}
          <span className="visually-hidden">. {detail}</span>
        </span>
      </div>
      <div className="topbar-group">
        <div className="presence" aria-label={`${peers.length + 1} on this board`}>
          {shown.map((peer) => (
            <Avatar key={peer.clientId} user={peer.user} />
          ))}
          {peers.length > MAX_AVATARS && <span className="avatar avatar-more">+{peers.length - MAX_AVATARS}</span>}
          <NameEditor user={user} onRename={onRename} />
        </div>
        <div className="export" role="group" aria-labelledby="export-label">
          <span id="export-label" className="export-label">Export</span>
          <button type="button" className="pill-button pill-quiet" onClick={() => onExport('png')}>
            PNG
          </button>
          <button type="button" className="pill-button pill-quiet" onClick={() => onExport('svg')}>
            SVG
          </button>
        </div>
        <button type="button" className="pill-button" onClick={onShare}>
          <Icon name="link" />
          Share link
        </button>
      </div>
    </header>
  );
}
