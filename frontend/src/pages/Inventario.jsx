import { useState } from 'react';
import { Badge, DownloadButtons, ErrorText, Field, Page, Stat, Table, ownershipTone } from '../components/ui';
import { api, downloadFile } from '../lib/api';
import { qty, toNumber } from '../lib/format';
import { useFetch } from '../lib/useFetch';

export function Inventario({ notify }) {
  const [filters, setFilters] = useState({ ownership: '', stage: '', q: '' });
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value)).toString();
  const data = useFetch(`/api/inventory${query ? `?${query}` : ''}`);
  const [lotId, setLotId] = useState('');
  const [stage, setStage] = useState('trilla');
  const [weight, setWeight] = useState('');
  const [error, setError] = useState('');
  const summary = data.data?.summary;

  async function transform(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post(`/api/inventory/${lotId}/transform`, { stage, weight_lb: toNumber(weight) });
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
      description="El peso neto de cada ingreso se acumula aquí. Las transformaciones mueven café entre pergamino, trilla, tostado y almacenamiento."
      actions={<DownloadButtons onPdf={() => downloadFile(`/api/exports/inventory?format=pdf${query ? `&${query}` : ''}`, 'inventario.pdf')} onExcel={() => downloadFile(`/api/exports/inventory?format=xlsx${query ? `&${query}` : ''}`, 'inventario.xlsx')} />}
    >
      {summary && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Stat label="Neto acumulado" value={`${qty(summary.net_qq, 3)} qq`} detail={`${qty(summary.net_lb, 2)} lb ingresadas`} />
          <Stat label="Maquila" value={`${qty(summary.maquila_qq, 3)} qq`} detail="Café de servicio" />
          <Stat label="Café propio" value={`${qty(summary.propio_qq, 3)} qq`} detail="Café de la casa" />
          <Stat label="Disponible hoy" value={`${qty(summary.available_qq, 3)} qq`} detail={`Trilla ${qty(summary.by_stage.trilla.available_qq, 3)} · Tostado ${qty(summary.by_stage.tostado.available_qq, 3)} · Almacén ${qty(summary.by_stage.almacenamiento.available_qq, 3)}`} />
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-3">
        <input className="field" placeholder="Buscar lote, ticket o variedad" value={filters.q} onChange={(event) => setFilters({ ...filters, q: event.target.value })} />
        <select className="field" value={filters.ownership} onChange={(event) => setFilters({ ...filters, ownership: event.target.value })}>
          <option value="">Maquila y propio</option>
          <option value="maquila">Maquila</option>
          <option value="propio">Propio</option>
        </select>
        <select className="field" value={filters.stage} onChange={(event) => setFilters({ ...filters, stage: event.target.value })}>
          <option value="">Todas las etapas</option>
          <option value="pergamino">Pergamino</option>
          <option value="trilla">Trilla</option>
          <option value="tostado">Tostado</option>
          <option value="almacenamiento">Almacenamiento</option>
        </select>
      </div>
      <form className="card grid gap-4 md:grid-cols-4" onSubmit={transform}>
        <Field label="Transformar lote">
          <select className="field" value={lotId} onChange={(event) => setLotId(event.target.value)} required>
            <option value="">Seleccione</option>
            {(data.data?.lots || []).filter((lot) => lot.active && lot.available_lb > 0).map((lot) => <option key={lot.id} value={lot.id}>{lot.lot_code} · {qty(lot.available_lb, 2)} lb</option>)}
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
        <Field label="Peso (lb)"><input className="field" value={weight} onChange={(event) => setWeight(event.target.value)} required /></Field>
        <div className="flex items-end"><button className="btn-primary w-full" type="submit">Mover existencia</button></div>
        <div className="md:col-span-4"><ErrorText>{error}</ErrorText></div>
      </form>
      <Table
        columns={[
          { key: 'lot', header: 'Lote', render: (row) => row.lot_code },
          { key: 'ticket', header: 'Ticket', render: (row) => row.ticket_number || '—' },
          { key: 'own', header: 'Tipo', render: (row) => <Badge tone={ownershipTone(row.ownership)}>{row.ownership}</Badge> },
          { key: 'stage', header: 'Etapa', render: (row) => row.stage },
          { key: 'variety', header: 'Variedad', render: (row) => row.variety_name },
          { key: 'net', header: 'Neto', render: (row) => `${qty(row.net_qq, 3)} qq` },
          { key: 'free', header: 'Disponible', render: (row) => `${qty(row.available_qq, 3)} qq` },
        ]}
        rows={data.data?.lots || []}
      />
    </Page>
  );
}
