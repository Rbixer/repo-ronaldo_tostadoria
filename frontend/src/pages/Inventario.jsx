import { useState } from 'react';
import { Badge, DownloadButtons, ErrorText, Field, Page, Section, Stat, Table, ownershipTone } from '../components/ui';
import { api, downloadFile } from '../lib/api';
import { qty, requiredNumber, when } from '../lib/format';
import { useFetch } from '../lib/useFetch';

const STAGES = [
  { value: 'pergamino', label: 'Pergamino' },
  { value: 'trilla', label: 'Trilla' },
  { value: 'tostado', label: 'Tostado' },
  { value: 'almacenamiento', label: 'Almacenamiento' },
];

function stageLabel(value) {
  return STAGES.find((item) => item.value === value)?.label || value || '—';
}

function ownershipLabel(value) {
  if (value === 'maquila') return 'Maquila';
  if (value === 'propio') return 'Propio';
  return value || '—';
}

function ExistenceCard({ kicker, kickerClass, barClass, value, detail }) {
  return (
    <article className="card relative overflow-hidden">
      <span className={`absolute inset-y-0 left-0 w-0.5 ${barClass}`} aria-hidden="true" />
      <p className={`text-[10px] font-bold uppercase tracking-[0.2em] ${kickerClass}`}>{kicker}</p>
      <p className="mt-3 text-[2.4rem] font-medium leading-none tracking-[-0.04em] text-ink tabular-nums">{value}</p>
      <p className="mt-1.5 text-xs leading-5 text-muted">{detail}</p>
    </article>
  );
}

function StageMark({ stage }) {
  const index = STAGES.findIndex((item) => item.value === stage);
  return (
    <span className="inline-flex items-center gap-2">
      {index >= 0 && <span className="text-[11px] font-semibold tabular-nums text-gold">0{index + 1}</span>}
      <span>{stageLabel(stage)}</span>
    </span>
  );
}

function WeightCell({ qq, lb }) {
  return (
    <span className="block">
      <span className="font-semibold tabular-nums text-ink">{qty(qq, 3)} qq</span>
      <span className="mt-0.5 block text-xs text-muted">{qty(lb, 2)} lb</span>
    </span>
  );
}

export function Inventario({ notify }) {
  const [filters, setFilters] = useState({ ownership: '', stage: '', q: '' });
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value)).toString();
  const data = useFetch(`/api/inventory${query ? `?${query}` : ''}`);
  const [lotId, setLotId] = useState('');
  const [stage, setStage] = useState('trilla');
  const [weight, setWeight] = useState('');
  const [error, setError] = useState('');
  const summary = data.data?.summary;
  const lots = data.data?.lots || [];
  const selectedLot = lots.find((lot) => String(lot.id) === String(lotId));
  const transformations = data.data?.transformations || [];

  async function transform(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post(`/api/inventory/${lotId}/transform`, { stage, weight_lb: requiredNumber(weight, 'El peso a transformar') });
      setWeight('');
      data.reload();
      notify('Transformación registrada en inventario.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Page
      eyebrow="Existencias"
      title="Inventario"
      description="El peso neto de cada ingreso se acumula en quintales. Maquila y café propio se leen por separado. Las transformaciones mueven café entre pergamino, trilla, tostado y almacenamiento."
      actions={<DownloadButtons onPdf={() => downloadFile(`/api/exports/inventory?format=pdf${query ? `&${query}` : ''}`, 'inventario.pdf')} onExcel={() => downloadFile(`/api/exports/inventory?format=xlsx${query ? `&${query}` : ''}`, 'inventario.xlsx')} />}
    >
      {summary && (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Stat label="Neto acumulado" value={`${qty(summary.net_qq, 3)} qq`} detail={`${qty(summary.net_lb, 2)} lb ingresadas`} />
            <ExistenceCard
              kicker="Maquila"
              kickerClass="text-gold"
              barClass="bg-gold"
              value={`${qty(summary.maquila_qq, 3)} qq`}
              detail={`Café de servicio · ${qty(summary.maquila_lb, 2)} lb`}
            />
            <ExistenceCard
              kicker="Café propio"
              kickerClass="text-ink"
              barClass="bg-ink"
              value={`${qty(summary.propio_qq, 3)} qq`}
              detail={`Café de la casa · ${qty(summary.propio_lb, 2)} lb`}
            />
            <Stat label="Disponible hoy" value={`${qty(summary.available_qq, 3)} qq`} detail={`${qty(summary.available_lb, 2)} lb en todas las etapas`} />
          </div>
          <Section title="Existencia por etapa" hint="Pulse una etapa para filtrar la tabla. Púlsela de nuevo para ver todas.">
            <div className="grid gap-3 md:grid-cols-4">
              {STAGES.map((item, index) => {
                const bucket = summary.by_stage?.[item.value] || { available_qq: 0, available_lb: 0 };
                const active = filters.stage === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={active}
                    className={`rounded-2xl border px-4 py-4 text-left transition ${active ? 'border-ink bg-ink text-white shadow-card' : 'border-[#e6d9c6] bg-[#fffdf8] text-ink hover:border-gold'}`}
                    onClick={() => setFilters({ ...filters, stage: active ? '' : item.value })}
                  >
                    <p className={`text-[10px] font-bold uppercase tracking-[0.18em] ${active ? 'text-gold' : 'text-[#8a7352]'}`}>
                      0{index + 1} · {item.label}
                    </p>
                    <p className="mt-3 font-display text-4xl font-medium leading-none tracking-tight tabular-nums">
                      {qty(bucket.available_qq, 3)}
                      <span className={`ml-1.5 text-sm font-medium ${active ? 'text-white/70' : 'text-muted'}`}>qq</span>
                    </p>
                    <p className={`mt-1 text-xs ${active ? 'text-white/70' : 'text-muted'}`}>{qty(bucket.available_lb, 2)} lb</p>
                  </button>
                );
              })}
            </div>
          </Section>
        </>
      )}

      <Section title="Transformación de etapa" hint="El peso sale del lote de origen y pasa a la etapa destino.">
        <form className="grid gap-4 md:grid-cols-4" onSubmit={transform}>
          {selectedLot && (
            <div className="grid items-center gap-3 rounded-xl border border-edge bg-canvas p-4 sm:grid-cols-[1fr_auto_1fr] md:col-span-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Etapa actual</p>
                <p className="mt-1 text-lg font-semibold text-ink">{stageLabel(selectedLot.stage)}</p>
                <p className="text-sm text-muted">{selectedLot.lot_code} · {qty(selectedLot.available_qq, 3)} qq disponibles</p>
              </div>
              <p className="text-center text-2xl text-gold" aria-hidden="true">→</p>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold">Etapa destino</p>
                <p className="mt-1 text-lg font-semibold text-ink">{stageLabel(stage)}</p>
                <p className="text-sm text-muted">Peso a mover: {String(weight).trim() === '' ? '—' : `${weight} lb`}</p>
              </div>
              {selectedLot.stage === stage && (
                <p className="text-sm text-muted sm:col-span-3">Este lote ya está en {stageLabel(stage)}. Elija otra etapa destino.</p>
              )}
            </div>
          )}
          <Field label="Transformar lote">
            <select className="field" value={lotId} onChange={(event) => setLotId(event.target.value)} required>
              <option value="">Seleccione</option>
              {lots.filter((lot) => lot.active && lot.available_lb > 0).map((lot) => (
                <option key={lot.id} value={lot.id}>{lot.lot_code} · {qty(lot.available_lb, 2)} lb</option>
              ))}
            </select>
          </Field>
          <Field label="Etapa destino">
            <select className="field" value={stage} onChange={(event) => setStage(event.target.value)}>
              <option value="trilla">Trilla</option>
              <option value="tostado">Tostado</option>
              <option value="almacenamiento">Almacenamiento</option>
              <option value="pergamino">Pergamino</option>
            </select>
          </Field>
          <Field label="Peso (lb)">
            <input className="field tabular-nums" inputMode="decimal" value={weight} onChange={(event) => setWeight(event.target.value)} required />
          </Field>
          <div className="flex items-end">
            <button className="btn-primary w-full" type="submit">Mover existencia</button>
          </div>
          <div className="md:col-span-4"><ErrorText>{error}</ErrorText></div>
        </form>
      </Section>

      <Section title="Buscar existencia" hint="Lote, ticket, variedad, tipo de café y etapa.">
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Buscar">
            <input className="field" placeholder="Lote, ticket o variedad" value={filters.q} onChange={(event) => setFilters({ ...filters, q: event.target.value })} />
          </Field>
          <Field label="Tipo de café">
            <select className="field" value={filters.ownership} onChange={(event) => setFilters({ ...filters, ownership: event.target.value })}>
              <option value="">Maquila y propio</option>
              <option value="maquila">Maquila</option>
              <option value="propio">Propio</option>
            </select>
          </Field>
          <Field label="Etapa">
            <select className="field" value={filters.stage} onChange={(event) => setFilters({ ...filters, stage: event.target.value })}>
              <option value="">Todas las etapas</option>
              <option value="pergamino">Pergamino</option>
              <option value="trilla">Trilla</option>
              <option value="tostado">Tostado</option>
              <option value="almacenamiento">Almacenamiento</option>
            </select>
          </Field>
        </div>
      </Section>

      <Table
        columns={[
          { key: 'lot', header: 'Lote', render: (row) => <span className="font-semibold text-ink">{row.lot_code}</span> },
          { key: 'ticket', header: 'Ticket', render: (row) => <span className="text-muted">{row.ticket_number || '—'}</span> },
          { key: 'own', header: 'Tipo', render: (row) => <Badge tone={ownershipTone(row.ownership)}>{ownershipLabel(row.ownership)}</Badge> },
          { key: 'stage', header: 'Etapa', render: (row) => <StageMark stage={row.stage} /> },
          { key: 'variety', header: 'Variedad', render: (row) => row.variety_name },
          { key: 'net', header: 'Neto', render: (row) => <WeightCell qq={row.net_qq} lb={row.net_lb} /> },
          { key: 'free', header: 'Disponible', render: (row) => <WeightCell qq={row.available_qq} lb={row.available_lb} /> },
        ]}
        rows={lots}
      />

      {transformations.length > 0 && (
        <Section title="Últimas transformaciones" hint="Lote de origen, lote destino y quintales que cambiaron de etapa.">
          <div className="max-h-96 space-y-2 overflow-auto pr-1">
            {transformations.map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-edge bg-canvas px-3 py-3">
                <div>
                  <p className="text-sm font-medium text-ink">
                    {row.source_code} <span className="text-gold">→</span> {row.target_code}
                  </p>
                  <p className="text-xs text-muted">{stageLabel(row.stage)} · {when(row.created_at)}</p>
                  {row.notes && <p className="mt-1 text-xs text-muted">{row.notes}</p>}
                </div>
                <p className="text-right">
                  <span className="block text-sm font-semibold tabular-nums text-ink">{qty(row.weight_out_qq, 3)} qq</span>
                  <span className="block text-xs text-muted">{qty(row.weight_in_lb, 2)} lb</span>
                </p>
              </div>
            ))}
          </div>
        </Section>
      )}
    </Page>
  );
}
