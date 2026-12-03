export function Page({ eyebrow, title, description, actions, children }) {
  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">{eyebrow}</p>}
          <h1 className="mt-1 text-[1.7rem] font-semibold tracking-tight text-ink">{title}</h1>
          {description && <p className="mt-1.5 text-sm leading-6 text-muted">{description}</p>}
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
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {hint && <p className="mt-1 text-sm leading-5 text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 backdrop-blur-sm sm:items-center">
      <div className="max-h-[90vh] w-full max-w-md overflow-auto rounded-2xl border border-edge bg-white p-5 shadow-card">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          <button type="button" className="btn-ghost h-8 px-2.5" onClick={onClose}>Cerrar</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Badge({ tone = 'neutral', children }) {
  const tones = {
    neutral: 'bg-canvas text-muted',
    good: 'bg-emerald-50 text-emerald-800',
    warn: 'bg-amber-50 text-amber-800',
    bad: 'bg-red-50 text-red-700',
    gold: 'bg-[#f6edd9] text-cocoa',
  };
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone] || tones.neutral}`}>{children}</span>;
}

export function Table({ columns, rows, rowKey = 'id' }) {
  if (!rows?.length) {
    return <div className="card text-sm text-muted">Todavía no hay registros en esta vista.</div>;
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-edge bg-white shadow-card">
      <table className="min-w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-edge bg-canvas/80">
            {columns.map((column) => (
              <th key={column.key} className="whitespace-nowrap px-4 py-3 text-xs font-medium text-muted">{column.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row[rowKey] ?? index} className="border-t border-edge/80 transition hover:bg-canvas/60">
              {columns.map((column) => (
                <td key={column.key} className="px-4 py-3 align-middle text-ink">{column.render ? column.render(row) : row[column.key]}</td>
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
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-2 text-[1.65rem] font-semibold tracking-tight text-ink tabular-nums">{value}</p>
      {detail && <p className="mt-1.5 text-xs leading-5 text-muted">{detail}</p>}
    </article>
  );
}

export function Alert({ children }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-2xl border border-[#ead7b0] bg-[#fbf6ea] px-4 py-3 text-sm leading-6 text-ink">
      <span className="mt-0.5 inline-flex h-6 shrink-0 items-center rounded-full bg-gold px-2 text-[11px] font-semibold text-white">48 h</span>
      <div>{children}</div>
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
