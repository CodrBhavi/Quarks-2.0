import { ArrowRight, BookOpen, Play, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LEARN_TOPICS, PRESETS, gateSymbol } from '@/lib/quarks/types';

interface LearnPageProps {
  onOpenPreset: (id: string) => void;
}

const EXERCISE_IDS = [
  'first-qubit',
  'x-state',
  'superposition',
  'double-x',
  'cnot-demo',
  'bell-pair',
];

export function LearnPage({ onOpenPreset }: LearnPageProps) {
  const exercises = EXERCISE_IDS.map((id) => PRESETS.find((p) => p.id === id)).filter(
    (p): p is NonNullable<typeof p> => Boolean(p),
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-8 md:py-10 space-y-10">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent/10 px-3 py-1 text-[11px] font-semibold text-accent">
          <BookOpen className="h-3.5 w-3.5" /> Interactive Quantum Learning
        </div>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-foreground">
          Learn by experimenting.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Every exercise below opens a real, editable circuit inside the QUARKS Playground powered by the QuantumLab C++/WebAssembly engine. Run each circuit to verify the physics firsthand.
        </p>
      </div>

      {/* Interactive Exercises */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <h2 className="text-lg font-bold tracking-tight text-foreground">6 Guided Starter Exercises</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {exercises.map((exercise, index) => (
            <article
              key={exercise.id}
              className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/45"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono text-[11px] font-bold text-primary">
                    STEP {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-1">
                    {exercise.gates.map((g, idx) => (
                      <span
                        key={`${exercise.id}-${idx}`}
                        className="rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary"
                      >
                        {gateSymbol(g.kind)}
                      </span>
                    ))}
                  </div>
                </div>
                <h3 className="text-base font-bold text-foreground">{exercise.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {exercise.learningGoal ?? exercise.detail}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onOpenPreset(exercise.id)}
                className="mt-4 w-full justify-between text-xs hover:border-primary hover:text-primary"
              >
                <span className="flex items-center gap-1.5">
                  <Play className="h-3 w-3 fill-current" /> Try in Playground
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </article>
          ))}
        </div>
      </section>

      {/* Concept Field Notes */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold tracking-tight text-foreground">Core Concepts</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {LEARN_TOPICS.map((topic, index) => (
            <article
              key={topic.title}
              data-testid={`learn-topic-${index}`}
              className="rounded-xl border border-border bg-card/80 p-5"
            >
              <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                <span>{topic.category}</span>
                <span className="font-mono">NOTE {String(index + 1).padStart(2, '0')}</span>
              </div>
              <h3 className="mt-2 text-sm font-bold text-foreground">{topic.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{topic.text}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="rounded-xl border border-border bg-secondary/35 p-4 text-xs leading-relaxed text-muted-foreground">
        <strong className="text-foreground">Honest Simulation Notice:</strong> QUARKS simulates circuits locally using the QuantumLab C++/WebAssembly engine on your device. It does not connect to physical quantum hardware.
      </div>
    </main>
  );
}
