import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Keyboard, X } from 'lucide-react';

interface ShortcutSheetProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: 'Ctrl / Cmd + K', desc: 'Open command palette & search' },
  { keys: '?', desc: 'Toggle keyboard shortcuts cheat-sheet' },
  { keys: 'Ctrl / Cmd + S', desc: 'Save current circuit locally' },
  { keys: 'Ctrl / Cmd + Z', desc: 'Undo last circuit change' },
  { keys: 'Ctrl / Cmd + Shift + Z', desc: 'Redo circuit change' },
  { keys: 'Ctrl / Cmd + C', desc: 'Copy selected gate' },
  { keys: 'Ctrl / Cmd + V', desc: 'Paste copied gate' },
  { keys: 'Delete / Backspace', desc: 'Delete selected gate' },
  { keys: 'Esc', desc: 'Cancel armed gate / close dialogs' },
];

export function ShortcutSheet({ open, onClose }: ShortcutSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.16 }}
            className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Keyboard className="h-4 w-4 text-primary" />
                Keyboard Shortcuts
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close shortcuts"
                className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 divide-y divide-border">
              {SHORTCUTS.map((item) => (
                <div key={item.keys} className="flex items-center justify-between gap-4 py-2 text-xs">
                  <span className="text-muted-foreground">{item.desc}</span>
                  <kbd className="shrink-0 rounded border border-border bg-secondary px-2 py-0.5 font-mono text-[10.5px] font-medium text-foreground">
                    {item.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
