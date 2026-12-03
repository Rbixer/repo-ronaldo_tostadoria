import { useState } from 'react';
import { Badge, ErrorText, Page, Table, ownershipTone } from '../components/ui';
import { api } from '../lib/api';
import { money, qty, toNumber } from '../lib/format';
import { useFetch } from '../lib/useFetch';

export function Maquila({ notify, user }) {
  const [ownership, setOwnership] = useState('maquila');
  const data = useFetch(`/api/inventory?available=1&ownership=${ownership}`);
  const [prices, setPrices] = useState({});
  const [error, setError] = useState('');
  const canPrice = user.modules?.includes('maquila_precios');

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
      await api.patch(`/api/inventory/${row.id}/prices`, draft(row));
      data.reload();
      notify(`Precio actualizado para ${row.lot_code}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Page eyebrow="Precios y saldos" title="Maquila" description="Los precios salen de la existencia real. Al escribir el quintal se calcula la libra, y al escribir la libra se calcula el quintal.">
      <div className="flex gap-2">
        {['maquila', 'propio', ''].map((value) => (
          <button key={value || 'todos'} type="button" className={ownership === value ? 'btn-primary' : 'btn-ghost'} onClick={() => setOwnership(value)}>
            {value === '' ? 'Todo el inventario' : value === 'maquila' ? 'Maquila' : 'Café propio'}
          </button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      <Table
        columns={[
          { key: 'lot', header: 'Lote', render: (row) => row.lot_code },
          { key: 'ticket', header: 'Ingreso', render: (row) => row.ticket_number || '—' },
          { key: 'own', header: 'Tipo', render: (row) => <Badge tone={ownershipTone(row.ownership)}>{row.ownership}</Badge> },
          { key: 'saldo', header: 'Saldo', render: (row) => `${qty(row.available_qq, 3)} qq · ${qty(row.available_lb, 2)} lb` },
          { key: 'qq', header: 'Precio / qq', render: (row) => <input className="field" disabled={!canPrice} value={draft(row).price_per_qq} onChange={(event) => edit(row, 'price_per_qq', event.target.value)} /> },
          { key: 'lb', header: 'Precio / lb', render: (row) => <input className="field" disabled={!canPrice} value={draft(row).price_per_lb} onChange={(event) => edit(row, 'price_per_lb', event.target.value)} /> },
          { key: 'save', header: '', render: (row) => canPrice ? <button type="button" className="btn-primary" onClick={() => save(row)}>Guardar</button> : money(row.price_per_qq) },
        ]}
        rows={data.data?.lots || []}
      />
    </Page>
  );
}
