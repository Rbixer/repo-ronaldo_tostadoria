export function Page({ eyebrow, title, description, actions, children }) {
  return (
    <section className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {eyebrow && <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">{eyebrow}</p>}
          <h1 className="mt-1 font-display text-4xl font-medium tracking-tight text-ink">{title}</h1>
          {description && <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs leading-5 text-muted">{hint}</span>}
    </label>
  );
}

export function Section({ title, hint, children, className = '' }) {
  return (
    <section className={`card ${className}`}>
      <div className="mb-4">
        <h2 className="font-display text-2xl font-medium tracking-tight text-ink">{title}</h2>
        {hint && <p className="mt-1 text-sm leading-6 text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 backdrop-blur-sm sm:items-center">
      <div className="card max-h-[90vh] w-full max-w-md overflow-auto">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-3xl font-medium tracking-tight text-ink">{title}</h2>
          <button type="button" className="btn-ghost h-8 px-2.5" onClick={onClose}>Cerrar</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Badge({ tone = 'neutral', children }) {
  const tones = {
    neutral: 'border border-[#e4d8c6] bg-[#f6f0e6] text-[#6f675c]',
    good: 'border border-[#e4d0a4] bg-[#f8f1df] text-ink',
    warn: 'border border-[#ead7a4] bg-[#fbf3df] text-[#7a5a1e]',
    bad: 'border border-[#f0cfc8] bg-[#fbecea] text-[#8a3b32]',
    gold: 'border border-[#e4d0a4] bg-[#f8f1df] text-cocoa',
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${tones[tone] || tones.neutral}`}>{children}</span>;
}

export function Table({ columns, rows, rowKey = 'id' }) {
  if (!rows?.length) {
    return <div className="card text-sm text-muted">Todavía no hay registros en esta vista.</div>;
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-edge/80 bg-white shadow-card">
      <table className="min-w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-edge bg-[#fbf7f0]">
            {columns.map((column) => (
              <th key={column.key} className="whitespace-nowrap px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{column.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row[rowKey] ?? index} className="border-t border-edge/70 transition hover:bg-[#fbf7f0]/70">
              {columns.map((column) => (
                <td key={column.key} className="px-4 py-3.5 align-middle text-ink">{column.render ? column.render(row) : row[column.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Stat({ label, value, detail }) {
  return (
    <article className="card">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{label}</p>
      <p className="mt-2 font-display text-3xl font-medium tracking-tight text-ink tabular-nums">{value}</p>
      {detail && <p className="mt-2 text-sm text-muted">{detail}</p>}
    </article>
  );
}

export function Alert({ children }) {
  return (
    <div role="alert" className="relative overflow-hidden rounded-[1.35rem] border border-[#ead7b0] bg-[#fbf6ea] px-5 py-4 text-sm leading-6 text-ink shadow-card">
      <span className="absolute inset-y-0 left-0 w-1 bg-gold" aria-hidden="true" />
      <div className="flex items-start gap-4">
        <span className="text-3xl font-medium leading-none text-cocoa">48 h</span>
        <div className="pt-1">{children}</div>
      </div>
    </div>
  );
}

export function ErrorText({ children }) {
  if (!children) return null;
  return <p className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">{children}</p>;
}

export function DownloadButtons({ onPdf, onExcel }) {
  return (
    <>
      <button type="button" className="btn-ghost" onClick={onPdf}>PDF</button>
      <button type="button" className="btn-ghost" onClick={onExcel}>Excel</button>
    </>
  );
}

export function timeTone(status) {
  if (status === 'vencido') return 'bad';
  if (status === 'por_vencer') return 'warn';
  if (status === 'entregado' || status === 'a_tiempo' || status === 'listo') return 'good';
  return 'neutral';
}

export function ownershipTone(value) {
  return value === 'maquila' ? 'gold' : 'good';
}
