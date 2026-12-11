import { useState } from 'react';
import { Badge, ErrorText, Field, Page, Section, ownershipTone } from '../components/ui';
import { api } from '../lib/api';
import { qty, requiredNumber, toNumber } from '../lib/format';
import { useFetch } from '../lib/useFetch';

const STAGES = {
  pergamino: 'Pergamino',
  trilla: 'Trilla',
  tostado: 'Tostado',
  almacenamiento: 'Almacenamiento',
};

function stageLabel(value) {
  return STAGES[value] || value || '—';
}

function ownershipLabel(value) {
  if (value === 'maquila') return 'Maquila';
  if (value === 'propio') return 'Propio';
  return value || '—';
}

function priceFigure(value, digits) {
  if (value == null || value === '') return '—';
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return '—';
  return `Q ${qty(numeric, digits)}`;
}

function PriceFace({ title, hint, face, children }) {
  const className = face === 'qq'
    ? 'bg-canvas p-4'
    : 'border-t border-edge bg-white p-4 sm:border-l sm:border-t-0';
  return (
    <div className={className}>
      <Field label={title} hint={hint}>{children}</Field>
    </div>
  );
}

export function Maquila({ notify, user }) {
  const [ownership, setOwnership] = useState('maquila');
  const data = useFetch(`/api/inventory?available=1&ownership=${ownership}`);
  const [prices, setPrices] = useState({});
  const [error, setError] = useState('');
  const canPrice = user.modules?.includes('maquila_precios');
  const lots = data.data?.lots || [];

  function draft(row) {
    return prices[row.id] || { price_per_qq: row.price_per_qq ?? '', price_per_lb: row.price_per_lb ?? '' };
  }

  function edit(row, key, value) {
    const factor = 100;
    const next = { ...draft(row), [key]: value };
    const numeric = toNumber(value);
    if (Number.isFinite(numeric)) {
      if (key === 'price_per_qq') next.price_per_lb = (numeric / factor).toFixed(4);
      if (key === 'price_per_lb') next.price_per_qq = (numeric * factor).toFixed(2);
    }
    setPrices({ ...prices, [row.id]: next });
  }

  async function save(row) {
    setError('');
    try {
      const current = draft(row);
      const payload = {};
      if (String(current.price_per_qq).trim() !== '') payload.price_per_qq = requiredNumber(current.price_per_qq, 'El precio por quintal');
      if (String(current.price_per_lb).trim() !== '') payload.price_per_lb = requiredNumber(current.price_per_lb, 'El precio por libra');
      await api.patch(`/api/inventory/${row.id}/prices`, payload);
      data.reload();
      notify(`Precio actualizado para ${row.lot_code}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Page
      eyebrow="Precios y saldos"
      title="Maquila"
      description="Los precios salen de la existencia real. Al escribir el quintal se calcula la libra, y al escribir la libra se calcula el quintal."
    >
      <Section
        title="Existencia a cotizar"
        hint={canPrice
          ? 'Cada lote con saldo muestra su ficha: precio por quintal y precio por libra.'
          : 'Cada lote con saldo muestra su ficha. Esta cuenta consulta los precios y no puede modificarlos.'}
      >
        <div className="flex flex-wrap gap-2">
          {['maquila', 'propio', ''].map((value) => (
            <button key={value || 'todos'} type="button" className={ownership === value ? 'btn-primary' : 'btn-ghost'} onClick={() => setOwnership(value)}>
              {value === '' ? 'Todo el inventario' : value === 'maquila' ? 'Maquila' : 'Café propio'}
            </button>
          ))}
        </div>
      </Section>
      <ErrorText>{error}</ErrorText>
      {!data.loading && lots.length === 0 && (
        <div className="card text-sm text-muted">Todavía no hay registros en esta vista.</div>
      )}
      {lots.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          {lots.map((row) => (
            <article key={row.id} className="card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold">Ficha de precio</p>
                  <h2 className="mt-1 text-lg font-semibold tracking-tight text-ink">{row.lot_code}</h2>
                  <p className="mt-1 text-sm text-muted">
                    Ingreso {row.ticket_number || '—'} · {row.variety_name || 'Sin variedad'} · {stageLabel(row.stage)}
                  </p>
                </div>
                <Badge tone={ownershipTone(row.ownership)}>{ownershipLabel(row.ownership)}</Badge>
              </div>
              <div className="mt-4 rounded-xl border border-edge bg-canvas px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Saldo</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-ink">
                  {qty(row.available_qq, 3)}
                  <span className="ml-1.5 text-sm font-medium text-muted">qq</span>
                </p>
                <p className="text-xs text-muted">{qty(row.available_lb, 2)} lb</p>
              </div>
              <div className="mt-4 grid overflow-hidden rounded-xl border border-edge sm:grid-cols-2">
                <PriceFace title="Precio por quintal" hint="Quetzales por qq" face="qq">
                  {canPrice ? (
                    <span className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-gold">Q</span>
                      <input
                        className="field min-w-0 flex-1 bg-white text-lg font-semibold tabular-nums"
                        inputMode="decimal"
                        value={draft(row).price_per_qq}
                        onChange={(event) => edit(row, 'price_per_qq', event.target.value)}
                      />
                    </span>
                  ) : (
                    <p className="text-[1.7rem] font-semibold tracking-tight tabular-nums text-ink">{priceFigure(row.price_per_qq, 2)}</p>
                  )}
                </PriceFace>
                <PriceFace title="Precio por libra" hint="Quetzales por lb" face="lb">
                  {canPrice ? (
                    <span className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-gold">Q</span>
                      <input
                        className="field min-w-0 flex-1 text-lg font-semibold tabular-nums"
                        inputMode="decimal"
                        value={draft(row).price_per_lb}
                        onChange={(event) => edit(row, 'price_per_lb', event.target.value)}
                      />
                    </span>
                  ) : (
                    <p className="text-[1.7rem] font-semibold tracking-tight tabular-nums text-ink">{priceFigure(row.price_per_lb, 4)}</p>
                  )}
                </PriceFace>
              </div>
              {canPrice && (
                <div className="mt-4 flex justify-end">
                  <button type="button" className="btn-primary" onClick={() => save(row)}>Guardar precio</button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </Page>
  );
}
