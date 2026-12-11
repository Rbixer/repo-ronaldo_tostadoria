import { useParams } from 'react-router-dom';
import { Fact, initials, Kpi, ProfilePanel, ProfileView, StatusPill } from '../components/Profile';
import { money, monthLabel, qty } from '../lib/format';
import { useFetch } from '../lib/useFetch';

export function TrabajadorPerfil() {
  const { id } = useParams();
  const profile = useFetch(`/api/employees/${id}/profile`);
  if (profile.loading) return <p className="text-sm text-muted">Abriendo el perfil…</p>;
  if (profile.error) return <p className="text-sm text-red-800">{profile.error}</p>;

  const { employee, payroll, totals, latest } = profile.data;
  const name = `${employee.first_name} ${employee.last_name}`;

  return (
    <ProfileView
      backTo="/planillas"
      backLabel="Volver a planillas"
      kicker="Personal de la tostaduría"
      title={name}
      meta={`DPI ${employee.dpi}${employee.phone ? ` · ${employee.phone}` : ''}`}
      mark={initials(name)}
      badge={<StatusPill active={employee.active} />}
      kpis={[
        <Kpi key="salary" label="Sueldo fijo" value={money(employee.base_salary)} detail="Base mensual" />,
        <Kpi key="net" label="Último líquido" value={latest ? money(latest.net_amount) : '—'} detail={latest ? monthLabel(latest.period_month) : 'Sin planilla'} />,
        <Kpi key="hours" label="Horas extra" value={qty(totals.overtime_hours, 1)} detail="Acumuladas en el historial" />,
        <Kpi key="months" label="Meses pagados" value={totals.months} detail={money(totals.net)} />,
      ]}
      main={(
        <>
          <ProfilePanel title="Ficha">
            <div className="grid gap-3 sm:grid-cols-2">
              <Fact label="Nombre" value={employee.first_name} />
              <Fact label="Apellidos" value={employee.last_name} />
              <Fact label="DPI" value={employee.dpi} />
              <Fact label="Teléfono" value={employee.phone} />
              <Fact label="Sueldo fijo" value={money(employee.base_salary)} />
              <Fact label="Estado" value={employee.active ? 'Activo en planilla' : 'Inactivo'} />
            </div>
          </ProfilePanel>
          <ProfilePanel title="Historial de planilla">
            {payroll.length ? (
              <ul className="divide-y divide-[#efe4d2]">
                {payroll.map((entry) => (
                  <li key={entry.period_month} className="grid gap-2 py-4 sm:grid-cols-[8rem_1fr_auto] sm:items-center">
                    <p className="font-medium text-ink">{monthLabel(entry.period_month)}</p>
                    <p className="text-sm text-muted">{qty(entry.overtime_hours, 1)} h extra · Devengado {money(entry.gross_amount)} · IGSS {money(entry.igss_laboral)}</p>
                    <p className="text-2xl text-pine tabular-nums">{money(entry.net_amount)}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-xl italic text-[#5e554c]">Todavía no tiene planillas.</p>}
          </ProfilePanel>
        </>
      )}
      side={(
        <ProfilePanel title="Último pago">
          {latest ? (
            <dl className="space-y-3">
              {[
                ['Hora extra', money(latest.overtime_amount)],
                ['Devengado', money(latest.gross_amount)],
                ['IGSS laboral', money(latest.igss_laboral)],
                ['IGSS patronal', money(latest.igss_patronal)],
                ['Líquido', money(latest.net_amount)],
              ].map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-3 border-b border-[#efe4d2] pb-2">
                  <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8a7352]">{label}</dt>
                  <dd className="tabular-nums text-ink">{value}</dd>
                </div>
              ))}
              {latest.notes && <p className="pt-2 text-sm leading-6 text-muted">{latest.notes}</p>}
            </dl>
          ) : <p className="text-sm leading-6 text-muted">El líquido aparece cuando se calcula la planilla del mes.</p>}
        </ProfilePanel>
      )}
    />
  );
}
