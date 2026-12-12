import { Link } from 'react-router-dom';

export function initials(name) {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || '—';
}

export function ProfileView({ backTo, backLabel, kicker, title, meta, badge, mark, kpis, main, side }) {
  return (
    <section className="mx-auto max-w-7xl space-y-6">
      <Link to={backTo} className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8a7352] hover:text-ink">{backLabel}</Link>
      <header className="sticky top-0 z-20 rounded-2xl border border-edge/80 bg-white/90 px-6 py-6 shadow-card backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-ink font-display text-2xl text-cream">{mark}</div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">{kicker}</p>
              <h1 className="font-display text-4xl font-medium tracking-tight text-ink">{title}</h1>
              <p className="mt-1 text-sm text-muted">{meta}</p>
            </div>
          </div>
          {badge}
        </div>
      </header>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{kpis}</div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(18rem,0.8fr)]">
        <div className="space-y-4">{main}</div>
        <div className="space-y-4">{side}</div>
      </div>
    </section>
  );
}

export function Kpi({ label, value, detail }) {
  return (
    <article className="card">
      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8a7352]">{label}</p>
      <p className="mt-3 font-display text-3xl font-medium leading-none tracking-tight text-ink tabular-nums">{value}</p>
      {detail && <p className="mt-2 text-sm text-muted">{detail}</p>}
    </article>
  );
}

export function ProfilePanel({ title, children }) {
  return (
    <section className="card">
      <h2 className="font-display text-3xl font-medium tracking-tight text-ink">{title}</h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function Fact({ label, value }) {
  return (
    <div className="rounded-2xl border border-[#efe4d2] bg-[#fbf6ee] px-4 py-3">
      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8a7352]">{label}</p>
      <p className="mt-1 text-base text-ink">{value || '—'}</p>
    </div>
  );
}

export function StatusPill({ active, activeLabel = 'Activo', inactiveLabel = 'Inactivo' }) {
  return (
    <span className={`inline-flex rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${active ? 'border-[#e4d0a4] bg-[#f8f1df] text-ink' : 'border-[#e4d8c6] bg-[#f6f0e6] text-muted'}`}>
      {active ? activeLabel : inactiveLabel}
    </span>
  );
}
