import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ArrowRight, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface GuidedTourProps {
  open: boolean;
  onClose: () => void;
}

const TOUR_STEPS = [
  {
    title: 'Welcome to the Circuit Playground',
    body: 'Build real quantum circuits in your browser. Every simulation runs locally on the QuantumLab C++/WebAssembly engine — zero mock data, zero cloud required.',
    tip: 'Tip: Start with a single H gate on q[0] to create your first superposition.',
  },
  {
    title: '1. Choose gates from the library',
    body: 'Gates are organized into Single-qubit (H, X, Y, Z, S, T), Rotation (RX, RY, RZ), Multi-qubit (CNOT, CZ, SWAP, CCNOT), and Classical operations. Hover any gate to read its exact effect.',
    tip: 'Drag a gate onto a wire, or click a gate to arm it and click a wire.',
  },
  {
    title: '2. Edit qubits & inspect operations',
    body: 'Click any gate on the canvas to adjust its target, control, rotation angle, or column. Click a q[i] or c[i] wire label to add or delete qubits and registers.',
    tip: 'Keyboard shortcuts: Ctrl/Cmd+Z undo · Ctrl/Cmd+S save · Delete removes the selected gate.',
  },
  {
    title: '3. Run & explore real results',
    body: 'Click Run to execute the circuit. Switch cleanly between Probabilities & Statevector charts, Measurement Counts, live OpenQASM 3 / Python code, and the interactive 3D QSphere.',
    tip: 'Use the Step Forward / Back buttons to watch amplitudes evolve gate by gate.',
  },
];

export function GuidedTour({ open, onClose }: GuidedTourProps) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setStep((s) => Math.min(TOUR_STEPS.length - 1, s + 1));
      if (e.key === 'ArrowLeft') setStep((s) => Math.max(0, s - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const current = TOUR_STEPS[step];
  const isLast = step === TOUR_STEPS.length - 1;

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
          aria-label="QUARKS guided walkthrough"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
            className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                <Sparkles className="h-3 w-3" /> Quick Guide · {step + 1} / {TOUR_STEPS.length}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close guide"
                className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h2 className="mt-4 text-lg font-bold tracking-tight text-foreground">{current.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{current.body}</p>
            <div className="mt-4 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-xs text-foreground">
              {current.tip}
            </div>

            {/* Step indicators */}
            <div className="mt-5 flex items-center justify-center gap-1.5">
              {TOUR_STEPS.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setStep(idx)}
                  aria-label={`Go to step ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === step ? 'w-6 bg-primary' : 'w-1.5 bg-border hover:bg-muted-foreground'
                  }`}
                />
              ))}
            </div>

            <div className="mt-5 flex items-center justify-between gap-2">
              <Button variant="ghost" size="sm" onClick={onClose} className="text-xs text-muted-foreground">
                Skip tour
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  disabled={step === 0}
                  className="h-8 gap-1 text-xs"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </Button>
                <Button
                  size="sm"
                  onClick={() => (isLast ? onClose() : setStep((s) => s + 1))}
                  className="h-8 gap-1 text-xs bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  {isLast ? 'Start building' : 'Next'}
                  {!isLast && <ArrowRight className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
