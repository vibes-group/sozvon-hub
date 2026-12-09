import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Palette } from 'lucide-react';
import { PALETTES, applyPalette, currentPalette, type PaletteId } from '../utils/palette';
import { applyMotion, motionOn } from '../utils/motion';
import { Toggle } from './Toggle';

// A newer pick skips the running wave; only the latest one may clear the class.
let activeWave: ViewTransition | null = null;

// Swatch grid; picking one applies and remembers it on this device. With
// motion on, the new palette spreads in a circle from the picked swatch.
export function PalettePicker() {
  const [current, setCurrent] = useState<PaletteId>(currentPalette);

  const pick = (id: PaletteId, from: HTMLElement) => {
    const commit = () => {
      applyPalette(id);
      setCurrent(id);
    };
    if (id === current || !motionOn() || typeof document.startViewTransition !== 'function') {
      commit();
      return;
    }
    const r = from.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const root = document.documentElement;
    root.classList.add('palette-wave');
    const t = document.startViewTransition(() => flushSync(commit));
    activeWave = t;
    t.ready
      .then(() =>
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 700, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
        ),
      )
      // `ready` rejects when the browser skips the transition; the palette still applies.
      .catch(() => {});
    t.finished
      .catch(() => {})
      .finally(() => {
        if (activeWave !== t) return;
        activeWave = null;
        root.classList.remove('palette-wave');
      });
  };

  return (
    <div className="grid grid-cols-3 gap-2">
      {PALETTES.map(({ id, name, swatch: [bg, card, accent] }) => (
        <button
          key={id}
          type="button"
          aria-pressed={current === id}
          onClick={(e) => pick(id, e.currentTarget)}
          className={`grid gap-1.5 rounded-xl border p-1.5 pb-2 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
            current === id
              ? 'border-accent bg-accent/10 text-text'
              : 'border-line text-muted hover:border-line-strong hover:text-text'
          }`}
        >
          <span
            className="relative block h-10 overflow-hidden rounded-lg border border-white/10"
            style={{ background: bg }}
          >
            <span
              className="absolute inset-x-2 bottom-0 top-2.5 rounded-t-md"
              style={{ background: card }}
            />
            <span
              className="absolute bottom-2 right-3 h-3 w-3 rounded-full"
              style={{ background: accent }}
            />
          </span>
          {name}
        </button>
      ))}
    </div>
  );
}

// Action-bar button that opens the picker in a popover.
export function PaletteMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className="icon-btn"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title="Оформление"
        aria-label="Оформление"
      >
        <Palette size={18} />
      </button>
      {open && (
        <div
          // Phones get a full-width panel under the header: anchored to the
          // button, it would run off whichever edge the button sits near.
          className="card z-40 grid gap-3 p-4 shadow-[0_16px_40px_rgb(0_0_0/0.35)] max-sm:fixed max-sm:inset-x-3 max-sm:top-[calc(env(safe-area-inset-top)+4.5rem)] sm:absolute sm:right-0 sm:top-full sm:mt-2 sm:w-72"
        >
          <h2 className="card-title">Оформление</h2>
          <PalettePicker />
          <MotionSwitch />
        </div>
      )}
    </div>
  );
}

function MotionSwitch() {
  const [on, setOn] = useState(motionOn);
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
      <span className="section-label">Анимации</span>
      <Toggle
        checked={on}
        ariaLabel="Анимации"
        onChange={() => {
          applyMotion(!on);
          setOn(!on);
        }}
      />
    </div>
  );
}
