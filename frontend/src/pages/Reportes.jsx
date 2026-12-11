import { useState } from 'react';
import { DownloadButtons, ErrorText, Field, Page, Section, Table } from '../components/ui';
import { downloadFile } from '../lib/api';
import { qty, when } from '../lib/format';
import { useFetch } from '../lib/useFetch';

export function Reportes() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const query = new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) }).toString();
  const suffix = query ? `?${query}` : '';
  const pergamino = useFetch(`/api/reports/pergamino${suffix}`);
  const tostado = useFetch(`/api/reports/tostado${suffix}`);
  const humedad = useFetch(`/api/reports/humedad${suffix}`);

  return (
    <Page eyebrow="Consulta" title="Reportes" description="Pergamino, tostado y humedad, listos para archivo o para enviar.">
      <div className="card">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Desde">
            <input className="field" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </Field>
          <Field label="Hasta">
            <input className="field" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </Field>
        </div>
      </div>
      <ErrorText>{pergamino.error || tostado.error || humedad.error}</ErrorText>
      <ReportBlock
        index="01"
        title="Pergamino"
        kind="pergamino"
        query={query}
        loading={pergamino.loading}
        rows={pergamino.data || []}
        columns={[
          { key: 'lot', header: 'Lote', render: (row) => row.lot_code },
          { key: 'ticket', header: 'Ticket', render: (row) => row.ticket_number || '—' },
          { key: 'own', header: 'Tipo', render: (row) => row.ownership },
          { key: 'variety', header: 'Variedad', render: (row) => row.variety_name },
          { key: 'qq', header: 'Neto', render: (row) => `${qty(row.net_qq, 3)} qq` },
          { key: 'h', header: 'Humedad', render: (row) => row.moisture_percent ?? '—' },
        ]}
      />
      <ReportBlock
        index="02"
        title="Tostado"
        kind="tostado"
        query={query}
        loading={tostado.loading}
        rows={tostado.data || []}
        columns={[
          { key: 'envio', header: 'Proceso de envío', render: (row) => row.shipment_number },
          { key: 'date', header: 'Fecha', render: (row) => when(row.roasted_at) },
          { key: 'variety', header: 'Variedad', render: (row) => row.variety_name },
          { key: 'out', header: 'Peso', render: (row) => `${qty(row.weight_out_lb, 3)} lb` },
          { key: 'yield', header: 'Rendimiento', render: (row) => `${qty(row.yield_percent, 2)} %` },
          { key: 'h', header: 'Humedad', render: (row) => row.moisture_percent ?? '—' },
        ]}
      />
      <ReportBlock
        index="03"
        title="Humedad"
        kind="humedad"
        query={query}
        loading={humedad.loading}
        rows={humedad.data || []}
        columns={[
          { key: 'origen', header: 'Origen', render: (row) => row.origen },
          { key: 'ref', header: 'Referencia', render: (row) => row.referencia },
          { key: 'detalle', header: 'Detalle', render: (row) => row.detalle },
          { key: 'h', header: 'Humedad', render: (row) => `${qty(row.humedad, 2)} %` },
          { key: 'date', header: 'Fecha', render: (row) => when(row.fecha) },
        ]}
      />
    </Page>
  );
}

function ReportBlock({ index, title, kind, query, rows, columns, loading }) {
  const suffix = query ? `&${query}` : '';
  const waiting = loading && !rows.length;
  const count = waiting ? 'Cargando…' : rows.length === 1 ? '1 registro' : `${rows.length} registros`;
  return (
    <Section title={title} className="relative overflow-hidden">
      <span className="absolute inset-y-0 left-0 w-0.5 bg-gold" aria-hidden="true" />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-edge pb-4">
        <p className="flex items-baseline gap-3">
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">{index}</span>
          <span className="text-xs text-muted">{count}</span>
        </p>
        <div className="flex gap-2">
          <DownloadButtons
            onPdf={() => downloadFile(`/api/exports/reports/${kind}?format=pdf${suffix}`, `${kind}.pdf`)}
            onExcel={() => downloadFile(`/api/exports/reports/${kind}?format=xlsx${suffix}`, `${kind}.xlsx`)}
          />
        </div>
      </div>
      {waiting ? <p className="text-sm text-muted">Cargando registros…</p> : <Table columns={columns} rows={rows} />}
    </Section>
  );
}
