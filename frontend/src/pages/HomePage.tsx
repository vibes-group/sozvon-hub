import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Check, Pencil, X } from 'lucide-react';
import {
  createRoom,
  fetchMe,
  fetchRoom,
  listJoinedRooms,
  listMyRooms,
  login,
  register,
  renameRoom,
  roomUrl,
  type RoomCreated,
  type RoomSummary,
  type User,
} from '../api';
import { AccountButtons, AppHeader } from '../components/AppHeader';
import { SettingsSheet } from '../components/SettingsSheet';
import { ShareButtons } from '../components/ShareButtons';
import {
  listRecentRooms,
  removeRecentRoom,
  type RecentRoom,
} from '../utils/storage';
import { AdminUsersCard, InvitesCard, ProfileCard } from './accountCards';
import { errText, fmtDateTime } from './accountShared';

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const inviteToken = searchParams.get('invite');
  // `/settings` redirects here with `?settings` so old links open the window.
  const [settingsOpen, setSettingsOpen] = useState(() => searchParams.has('settings'));
  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
    setSearchParams(
      (p) => {
        p.delete('settings');
        return p;
      },
      { replace: true },
    );
  }, [setSearchParams]);

  const [me, setMe] = useState<User | null>(null);
  const [loaded, setLoaded] = useState(false);
  // Login is tucked behind a corner button — a guest's primary content is their
  // recent rooms, not the sign-in form.
  const [showLogin, setShowLogin] = useState(false);

  useEffect(() => {
    fetchMe()
      .then((u) => {
        setMe(u);
        // `/settings` while signed out lands here; don't pop the window after sign-in.
        if (!u) setSettingsOpen(false);
      })
      .catch(() => setMe(null))
      .finally(() => setLoaded(true));
  }, []);

  if (!loaded) {
    return (
      <main className="min-h-dvh grid place-items-center lobby text-muted-2">
        <span className="text-[13px]">Загрузка…</span>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col lobby text-body">
      <AppHeader>
        {me && (
          <AccountButtons
            settingsOpen={settingsOpen}
            onToggleSettings={() => setSettingsOpen((v) => !v)}
            onLogout={() => {
              setMe(null);
              setSettingsOpen(false);
            }}
          />
        )}
        {!me && !inviteToken && !showLogin && (
          <button
            className="btn btn-secondary btn-mini h-9 pointer-coarse:h-11"
            onClick={() => setShowLogin(true)}
          >
            Войти
          </button>
        )}
      </AppHeader>
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rise-list">
          {me ? (
            <RoomsCard />
          ) : inviteToken ? (
            <RegisterForm inviteToken={inviteToken} onAuthed={setMe} />
          ) : showLogin ? (
            <div className="grid gap-3">
              <LoginForm onAuthed={setMe} />
              <button
                type="button"
                onClick={() => setShowLogin(false)}
                className="text-center text-[12px] text-muted-2 transition-colors hover:text-muted"
              >
                Назад
              </button>
            </div>
          ) : (
            <RecentRoomsCard />
          )}
        </div>
      </div>
      {me && settingsOpen && (
        <SettingsSheet title="Настройки" onClose={closeSettings}>
          <ProfileCard user={me} onUpdated={setMe} />
          {(me.canInvite || me.isAdmin) && <InvitesCard isAdmin={me.isAdmin} />}
          {me.isAdmin && <AdminUsersCard />}
        </SettingsSheet>
      )}
    </main>
  );
}

function LoginForm({ onAuthed }: { onAuthed: (u: User) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = useCallback(
    async (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (busy) return;
      setBusy(true);
      setError(null);
      try {
        onAuthed(await login(username.trim(), password));
      } catch (err) {
        setError(errText(err));
      } finally {
        setBusy(false);
      }
    },
    [username, password, busy, onAuthed],
  );

  return (
    <form className="card grid gap-4" onSubmit={submit}>
      <h2 className="card-title">Вход</h2>
      <label className="grid gap-1">
        <span className="section-label">Логин</span>
        <input
          className="input-field"
          value={username}
          autoComplete="username"
          onChange={(e) => setUsername(e.target.value)}
        />
      </label>
      <label className="grid gap-1">
        <span className="section-label">Пароль</span>
        <input
          className="input-field"
          type="password"
          value={password}
          autoComplete="current-password"
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && <p className="text-[13px] text-danger">{error}</p>}
      <button className="btn btn-primary justify-center" disabled={busy || !username.trim() || !password}>
        {busy ? 'Вхожу…' : 'Войти'}
      </button>
      <p className="text-[12px] text-muted-2 text-center">
        Регистрация только по приглашению.
      </p>
    </form>
  );
}

// Rooms opened on this device, shown to guests so they can rejoin a call
// without an account. Logged-in users get a server-backed list instead.
function RecentRoomsCard() {
  const [recent, setRecent] = useState<RecentRoom[]>(() => listRecentRooms());

  // Prune rooms that have ended or expired so dead links don't linger. A
  // transient network error keeps the entry (we only drop confirmed-dead ones).
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      listRecentRooms().map(async (r) => {
        try {
          const room = await fetchRoom(r.slug);
          return room && room.joinable ? null : r.slug; // dead → slug to drop
        } catch {
          return null; // keep on transient failure
        }
      }),
    ).then((toDrop) => {
      if (cancelled) return;
      const dead = toDrop.filter((s): s is string => s !== null);
      if (dead.length === 0) return;
      dead.forEach((slug) => removeRecentRoom(slug));
      setRecent(listRecentRooms());
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const forget = useCallback((slug: string) => {
    removeRecentRoom(slug);
    setRecent(listRecentRooms());
  }, []);

  return (
    <section className="card grid gap-3">
      <h2 className="card-title">Комнаты</h2>
      {recent.length === 0 && (
        <p className="text-[13px] text-muted-2">
          Пока пусто. Откройте ссылку на звонок, чтобы присоединиться.
        </p>
      )}
      {recent.length > 0 && (
      <ul className="grid gap-2 rise-list">
        {recent.map((r) => (
          <li
            key={r.slug}
            className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-line bg-bg-input pl-3.5 pr-2 py-2"
          >
            <a
              href={`/r/${r.slug}`}
              className="min-w-0 truncate text-[13px] text-accent underline decoration-accent/35 underline-offset-4 transition-colors hover:decoration-accent"
            >
              {r.name || r.slug}
            </a>
            <button
              className="btn btn-secondary btn-mini shrink-0"
              onClick={() => forget(r.slug)}
              title="Убрать из списка"
              aria-label="Убрать из списка"
            >
              <X size={15} />
            </button>
          </li>
        ))}
      </ul>
      )}
    </section>
  );
}

function RegisterForm({
  inviteToken,
  onAuthed,
}: {
  inviteToken: string;
  onAuthed: (u: User) => void;
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = useCallback(
    async (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (busy) return;
      setBusy(true);
      setError(null);
      try {
        onAuthed(await register(inviteToken, username.trim(), password));
      } catch (err) {
        setError(errText(err));
      } finally {
        setBusy(false);
      }
    },
    [inviteToken, username, password, busy, onAuthed],
  );

  return (
    <form className="card grid gap-4" onSubmit={submit}>
      <h2 className="card-title">Регистрация</h2>
      <p className="text-[12px] text-muted-2">Вы приглашены создать аккаунт.</p>
      <label className="grid gap-1">
        <span className="section-label">Логин</span>
        <input
          className="input-field"
          value={username}
          autoComplete="username"
          onChange={(e) => setUsername(e.target.value)}
        />
      </label>
      <label className="grid gap-1">
        <span className="section-label">Пароль</span>
        <input
          className="input-field"
          type="password"
          value={password}
          autoComplete="new-password"
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && <p className="text-[13px] text-danger">{error}</p>}
      <button
        className="btn btn-primary justify-center"
        disabled={busy || !username.trim() || password.length < 8}
      >
        {busy ? 'Создаю…' : 'Создать аккаунт'}
      </button>
    </form>
  );
}

function RoomsCard() {
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [joined, setJoined] = useState<RoomSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fresh, setFresh] = useState<RoomCreated | null>(null);
  const [newName, setNewName] = useState('');
  const [now, setNow] = useState(() => Date.now());

  const refresh = useCallback(() => {
    listMyRooms()
      .then(setRooms)
      .catch(() => {});
    listJoinedRooms()
      .then(setJoined)
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);
  useEffect(refresh, [refresh]);

  // Tick the relative labels and re-poll so participant counts / close timers
  // stay current without a manual reload.
  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
      refresh();
    }, 30_000);
    return () => clearInterval(id);
  }, [refresh]);

  const create = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      setFresh(await createRoom(newName));
      setNewName('');
      refresh();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }, [busy, refresh, newName]);

  const onRenamed = useCallback((slug: string, name: string) => {
    setRooms((prev) => prev.map((r) => (r.slug === slug ? { ...r, name } : r)));
  }, []);

  return (
    <section className="card grid gap-3">
      <h2 className="card-title">Комнаты</h2>

      <div className="grid gap-2">
        <input
          className="input-field mt-0"
          value={newName}
          maxLength={64}
          placeholder="Название (необязательно)"
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') create();
          }}
        />
        <button className="btn btn-primary justify-center" onClick={create} disabled={busy}>
          {busy ? 'Создаю…' : 'Создать комнату'}
        </button>
      </div>
      {error && <p className="text-[13px] text-danger">{error}</p>}

      {fresh && (
        <div className="rise grid gap-2 rounded-xl border border-accent/40 bg-accent/5 p-3">
          <a
            href={fresh.url}
            className="section-label min-w-0 break-words text-accent underline decoration-accent/35 underline-offset-4 transition-colors hover:decoration-accent"
          >
            Открыть комнату «{fresh.name}»
          </a>
          <div className="flex gap-2">
            <input
              className="input-field mt-0 min-w-0 flex-1"
              readOnly
              value={`${window.location.origin}${fresh.url}`}
              onFocus={(e) => e.target.select()}
            />
            <ShareButtons url={roomUrl(fresh.slug)} title="Созвон" />
          </div>
          {fresh.expiresAt && (
            <p className="text-[12px] text-muted-2">
              Действует до {fmtDateTime(fresh.expiresAt)}, пока никто не зашёл.
            </p>
          )}
        </div>
      )}

      {loaded && rooms.length === 0 && joined.length === 0 && (
        <p className="text-[13px] text-muted-2">Активных комнат нет.</p>
      )}

      {rooms.length > 0 && (
        <div className="grid gap-2">
          <span className="section-label">Мои комнаты</span>
          <ul className="grid gap-2 rise-list">
            {rooms.map((r) => (
              <CreatedRoomRow key={r.slug} room={r} now={now} onRenamed={onRenamed} />
            ))}
          </ul>
        </div>
      )}

      {joined.length > 0 && (
        <div className="grid gap-2">
          <span className="section-label">Куда заходил</span>
          <ul className="grid gap-2 rise-list">
            {joined.map((r) => (
              <JoinedRoomRow key={r.slug} room={r} now={now} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

// Status/expiry line shown under a room's name, e.g. "ожидает · истекает через
// 2 ч", "идёт · 2 в звонке", or "никого · закроется через 4 мин". Kept on its
// own line so it stays fully visible when the name is long or the card is narrow.
function RoomStatusTail({ room, now }: { room: RoomSummary; now: number }) {
  let text: string;
  if (room.status === 'active') {
    if (room.participants > 0) {
      text = `идёт · ${room.participants} в звонке`;
    } else {
      // Active but empty: the grace teardown is counting down.
      const tail = closeTail(room.closesAt, now);
      text = `никого${tail ? ` · ${tail}` : ''}`;
    }
  } else {
    const tail = expiryTail(room.expiresAt, now);
    text = `ожидает${tail ? ` · ${tail}` : ''}`;
  }
  return <span className="text-muted-2">{text}</span>;
}

type RoomRowProps = {
  room: RoomSummary;
  now: number;
};

// A room the caller created: name is renamable, plus share.
function CreatedRoomRow({
  room,
  now,
  onRenamed,
}: RoomRowProps & { onRenamed: (slug: string, name: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(room.name);
  const [saving, setSaving] = useState(false);

  const save = useCallback(async () => {
    const name = draft.trim();
    if (saving || !name) return;
    setSaving(true);
    try {
      await renameRoom(room.slug, name);
      onRenamed(room.slug, name);
      setEditing(false);
    } catch {
      /* leave the editor open so the user can retry */
    } finally {
      setSaving(false);
    }
  }, [draft, saving, room.slug, onRenamed]);

  const cancel = useCallback(() => {
    setDraft(room.name);
    setEditing(false);
  }, [room.name]);

  if (editing) {
    return (
      <li className="flex min-w-0 items-center gap-2 rounded-xl border border-line bg-bg-input pl-2 pr-2 py-2">
        <input
          className="input-field mt-0 min-w-0 flex-1"
          value={draft}
          maxLength={64}
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') save();
            if (e.key === 'Escape') cancel();
          }}
        />
        <button
          className="btn btn-secondary btn-mini shrink-0"
          onClick={save}
          disabled={saving || !draft.trim()}
          aria-label="Сохранить имя"
        >
          <Check size={15} />
        </button>
        <button
          className="btn btn-secondary btn-mini shrink-0"
          onClick={cancel}
          aria-label="Отмена"
        >
          <X size={15} />
        </button>
      </li>
    );
  }

  return (
    <li className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-line bg-bg-input pl-3.5 pr-2 py-2">
      <span className="flex min-w-0 flex-col text-[13px] text-muted">
        <a href={room.url} className="truncate text-accent underline decoration-accent/35 underline-offset-4 transition-colors hover:decoration-accent">
          {room.name || room.slug}
        </a>
        <RoomStatusTail room={room} now={now} />
      </span>
      <div className="flex items-center gap-2 shrink-0">
        <button
          className="btn btn-secondary btn-mini"
          onClick={() => {
            setDraft(room.name);
            setEditing(true);
          }}
          title="Переименовать"
          aria-label="Переименовать"
        >
          <Pencil size={15} />
        </button>
        <ShareButtons url={roomUrl(room.slug)} title="Созвон" />
      </div>
    </li>
  );
}

// A room the caller joined but does not own: read-only name, plus share.
function JoinedRoomRow({ room, now }: RoomRowProps) {
  return (
    <li className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-line bg-bg-input pl-3.5 pr-2 py-2">
      <span className="flex min-w-0 flex-col text-[13px] text-muted">
        <a href={room.url} className="truncate text-accent underline decoration-accent/35 underline-offset-4 transition-colors hover:decoration-accent">
          {room.name || room.slug}
        </a>
        <RoomStatusTail room={room} now={now} />
      </span>
      <div className="flex items-center gap-2 shrink-0">
        <ShareButtons url={roomUrl(room.slug)} title="Созвон" />
      </div>
    </li>
  );
}

// "{verb} через 4 мин" / "{verb} через 23 ч 10 мин" for a positive minute count.
function durationTail(min: number, verb: string): string {
  if (min < 60) return `${verb} через ${min} мин`;
  const h = Math.floor(min / 60);
  const rem = min % 60;
  return rem ? `${verb} через ${h} ч ${rem} мин` : `${verb} через ${h} ч`;
}

// Relative time left until a pending link expires, e.g. "истекает через 23 ч".
// Returns '' when there's nothing meaningful to show (no/invalid date).
function expiryTail(iso: string | undefined, now: number): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const ms = t - now;
  if (ms <= 60_000) return 'истекает';
  return durationTail(Math.round(ms / 60_000), 'истекает');
}

// Time left until an empty room auto-closes after the grace period, e.g.
// "закроется через 4 мин". Returns '' when there's no pending close.
function closeTail(iso: string | undefined, now: number): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const min = Math.round((t - now) / 60_000);
  if (min < 1) return 'закрывается';
  return durationTail(min, 'закроется');
}
