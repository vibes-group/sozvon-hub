import { useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';

// Modal settings window: a column of cards on desktop, full screen on touch.
// `showModal` makes the page behind inert, moves focus inside and returns it to
// the opener on close. Closes on Esc, the cross, or a click outside.
export function SettingsSheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  // Layout effect: `close()` must run before React detaches the node, or focus
  // has nowhere to return to.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // On touch the sheet is full-screen: a tap between cards isn't "outside".
      onClick={(e) => e.target === e.currentTarget && !matchMedia('(pointer: coarse)').matches && onClose()}
      className="sheet-backdrop fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-y-auto bg-bg-0/70 p-4 text-body backdrop-blur-sm backdrop:bg-transparent sm:py-10 pointer-coarse:bg-bg-0 pointer-coarse:pt-[calc(env(safe-area-inset-top)+0.5rem)]"
    >
      <div className="sheet mx-auto grid w-full max-w-2xl gap-4">
        <div className="flex items-center justify-between pointer-coarse:sticky pointer-coarse:top-0 pointer-coarse:z-10 pointer-coarse:bg-bg-0 pointer-coarse:py-2">
          <h1 className="text-[17px] font-semibold tracking-[-0.01em] text-text">{title}</h1>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
            className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-bg-2 text-muted transition-colors hover:bg-bg-3 hover:text-text pointer-coarse:h-11 pointer-coarse:w-11"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
