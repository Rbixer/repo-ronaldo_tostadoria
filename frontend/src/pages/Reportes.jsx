import { useState } from 'react';
import { DownloadButtons, Page, Table } from '../components/ui';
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
      <div className="grid gap-3 md:grid-cols-2">
        <label><span className="label">Desde</span><input className="field" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label><span className="label">Hasta</span><input className="field" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
      </div>
      <ReportBlock title="Pergamino" kind="pergamino" query={query} rows={pergamino.data || []} columns={[
        { key: 'lot', header: 'Lote', render: (row) => row.lot_code },
        { key: 'ticket', header: 'Ticket', render: (row) => row.ticket_number || '—' },
        { key: 'own', header: 'Tipo', render: (row) => row.ownership },
        { key: 'variety', header: 'Variedad', render: (row) => row.variety_name },
        { key: 'qq', header: 'Neto', render: (row) => `${qty(row.net_qq, 3)} qq` },
        { key: 'h', header: 'Humedad', render: (row) => row.moisture_percent ?? '—' },
      ]} />
      <ReportBlock title="Tostado" kind="tostado" query={query} rows={tostado.data || []} columns={[
        { key: 'envio', header: 'Proceso de envío', render: (row) => row.shipment_number },
        { key: 'date', header: 'Fecha', render: (row) => when(row.roasted_at) },
        { key: 'variety', header: 'Variedad', render: (row) => row.variety_name },
        { key: 'out', header: 'Peso', render: (row) => `${qty(row.weight_out_lb, 3)} lb` },
        { key: 'yield', header: 'Rendimiento', render: (row) => `${qty(row.yield_percent, 2)} %` },
        { key: 'h', header: 'Humedad', render: (row) => row.moisture_percent ?? '—' },
      ]} />
      <ReportBlock title="Humedad" kind="humedad" query={query} rows={humedad.data || []} columns={[
        { key: 'origen', header: 'Origen', render: (row) => row.origen },
        { key: 'ref', header: 'Referencia', render: (row) => row.referencia },
        { key: 'detalle', header: 'Detalle', render: (row) => row.detalle },
        { key: 'h', header: 'Humedad', render: (row) => `${qty(row.humedad, 2)} %` },
        { key: 'date', header: 'Fecha', render: (row) => when(row.fecha) },
      ]} />
    </Page>
  );
}

function ReportBlock({ title, kind, query, rows, columns }) {
  const suffix = query ? `&${query}` : '';
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        <div className="flex gap-2">
          <DownloadButtons
            onPdf={() => downloadFile(`/api/exports/reports/${kind}?format=pdf${suffix}`, `${kind}.pdf`)}
            onExcel={() => downloadFile(`/api/exports/reports/${kind}?format=xlsx${suffix}`, `${kind}.xlsx`)}
          />
        </div>
      </div>
      <Table columns={columns} rows={rows} />
    </section>
  );
}
