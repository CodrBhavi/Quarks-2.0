import { FileText } from 'lucide-react';

export function PolicyPage({ kind }: { kind: 'terms' | 'privacy' }) {
  const isPrivacy = kind === 'privacy';
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-8 md:py-10 space-y-5">
      <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1 text-[11px] font-semibold text-muted-foreground">
        <FileText className="h-3.5 w-3.5" /> {isPrivacy ? 'Privacy' : 'Terms'}
      </div>
      <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
        {isPrivacy ? 'Privacy, plainly.' : 'Terms of use'}
      </h1>
      <section className="rounded-xl border border-border bg-card p-6 space-y-4 text-xs sm:text-sm leading-relaxed text-muted-foreground">
        <p>
          {isPrivacy
            ? 'Theme preferences and saved circuit projects are stored exclusively in your browser local storage. QUARKS does not send circuit data to any external server or analytics service.'
            : 'QUARKS is an educational quantum circuit simulation platform provided as-is. Simulation runs locally via WebAssembly and does not represent execution on physical quantum hardware.'}
        </p>
      </section>
    </main>
  );
}
