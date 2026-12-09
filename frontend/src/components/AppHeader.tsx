import { Link } from 'react-router';
import { LogOut, Settings } from 'lucide-react';
import { logout } from '../api';
import { PaletteMenu } from './PalettePicker';

type Props = {
  // Muted text after the brand, e.g. the room on the call screen.
  subtitle?: string;
  // Replaces the brand's home link, e.g. leaving the call first.
  onHome?: () => void;
  // Screen-specific status and buttons, placed before the palette.
  actions?: React.ReactNode;
  // Settings and account buttons, placed after the palette.
  children?: React.ReactNode;
};

const BRAND = 'wordmark text-[16px] transition-colors hover:text-accent';

// Top bar shared by every screen: brand on the left, buttons on the right.
export function AppHeader({ subtitle, onHome, actions, children }: Props) {
  return (
    <header className="flex w-full shrink-0 items-center justify-between gap-2 border-b border-line px-3 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] sm:gap-3 sm:px-5 short:pb-1.5 short:pt-[calc(env(safe-area-inset-top)+0.375rem)]">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        {onHome ? (
          <button type="button" onClick={onHome} title="На главную" className={BRAND}>
            sozvon
          </button>
        ) : (
          <Link to="/" title="На главную" className={BRAND}>
            sozvon
          </Link>
        )}
        {subtitle && <span className="truncate text-[12px] text-muted-2">{subtitle}</span>}
      </div>
      <div className="flex min-w-0 items-center gap-1.5 max-sm:shrink-0 sm:gap-3">
        {actions}
        <PaletteMenu />
        {children}
      </div>
    </header>
  );
}

// Account settings and logout for a signed-in user.
export function AccountButtons({
  settingsOpen,
  onToggleSettings,
  onLogout,
}: {
  settingsOpen: boolean;
  onToggleSettings: () => void;
  onLogout: () => void;
}) {
  // Leave the signed-in view even if the server call fails.
  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      /* ignore */
    }
    onLogout();
  };

  return (
    <>
      <HeaderButton label="Настройки" active={settingsOpen} onClick={onToggleSettings}>
        <Settings size={18} />
      </HeaderButton>
      <button type="button" className="icon-btn" onClick={handleLogout} title="Выйти" aria-label="Выйти">
        <LogOut size={18} />
      </button>
    </>
  );
}

export function HeaderButton({
  label,
  active = false,
  badge = 0,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  badge?: number;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={badge > 0 ? `${label}, непрочитанных: ${badge}` : label}
      aria-pressed={active}
      title={label}
      className="icon-btn"
    >
      {children}
      {badge > 0 && (
        <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold tabular-nums text-accent-ink ring-2 ring-bg-0">
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </button>
  );
}
