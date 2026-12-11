import { useEffect, useState } from 'react';
import { ErrorText, Field, Page } from '../components/ui';
import { api } from '../lib/api';
import { useFetch } from '../lib/useFetch';

export function Ajustes({ notify }) {
  const settings = useFetch('/api/settings');
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (settings.data) {
      setForm({
        ...settings.data,
        igss_laboral_rate: Number(settings.data.igss_laboral_rate),
        igss_patronal_rate: Number(settings.data.igss_patronal_rate),
        igss_salary_cap: settings.data.igss_salary_cap ?? '',
      });
    }
  }, [settings.data]);

  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      await api.patch('/api/settings', form);
      settings.reload();
      notify('Parámetros actualizados.');
    } catch (err) {
      setError(err.message);
    }
  }

  if (!form) return <p className="text-sm text-muted">Cargando parámetros…</p>;
  return (
    <Page
      eyebrow="Reglas"
      title="Ajustes"
      description="Quintal, plazo de entrega, hora extra e IGSS se cambian aquí, sin tocar el código."
    >
      <div className="space-y-8">
        <form className="card" onSubmit={save}>
          <div className="border-b border-edge pb-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">Parámetros</p>
            <h2 className="mt-2 text-lg font-semibold tracking-tight text-ink">Reglas de la casa</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">IGSS, quintal, plazo de entrega y hora extra. Un solo guardado aplica todo.</p>
          </div>

          <div className="mt-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">IGSS</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Field label="IGSS laboral (0.0483 = 4.83%)" hint="Se aplica al total devengado: sueldo fijo + horas extras.">
                <input className="field" value={form.igss_laboral_rate} onChange={(event) => setForm({ ...form, igss_laboral_rate: event.target.value })} />
              </Field>
              <Field label="IGSS patronal (0.1267 = 12.67%)" hint="Se muestra como costo de la tostaduría. No se resta del líquido.">
                <input className="field" value={form.igss_patronal_rate} onChange={(event) => setForm({ ...form, igss_patronal_rate: event.target.value })} />
              </Field>
              <Field className="md:col-span-2" label="Techo salarial del IGSS" hint="Vacío: no hay techo y la tasa corre sobre todo el devengado.">
                <input className="field" value={form.igss_salary_cap} onChange={(event) => setForm({ ...form, igss_salary_cap: event.target.value })} />
              </Field>
            </div>
          </div>

          <div className="mt-8 border-t border-edge pt-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Hora extra</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Field label="Horas del mes">
                <input className="field" value={form.hours_per_month} onChange={(event) => setForm({ ...form, hours_per_month: event.target.value })} />
              </Field>
              <Field label="Multiplicador de hora extra">
                <input className="field" value={form.overtime_multiplier} onChange={(event) => setForm({ ...form, overtime_multiplier: event.target.value })} />
              </Field>
            </div>
          </div>

          <div className="mt-8 border-t border-edge pt-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Quintal y entrega</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <Field label="Libras por quintal">
                <input className="field" value={form.qq_to_lb} onChange={(event) => setForm({ ...form, qq_to_lb: event.target.value })} />
              </Field>
              <Field label="Horas máximas de entrega">
                <input className="field" value={form.delivery_hours} onChange={(event) => setForm({ ...form, delivery_hours: event.target.value })} />
              </Field>
              <Field label="Unidad preferida de báscula">
                <select className="field" value={form.scale_unit} onChange={(event) => setForm({ ...form, scale_unit: event.target.value })}>
                  <option value="lb">Libras</option>
                  <option value="kg">Kilogramos</option>
                </select>
              </Field>
            </div>
          </div>

          <div className="mt-8 space-y-3 border-t border-edge pt-5">
            <ErrorText>{error}</ErrorText>
            <div className="flex justify-end">
              <button className="btn-primary" type="submit">Guardar parámetros</button>
            </div>
          </div>
        </form>

        <article className="card">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted">Báscula</p>
          <h2 className="mt-2 text-lg font-semibold tracking-tight text-ink">Cómo se lee la báscula</h2>
          <dl className="mt-2 divide-y divide-edge text-sm leading-6">
            <div className="grid gap-1 py-4 sm:grid-cols-[9.5rem_1fr] sm:gap-6">
              <dt className="font-medium text-ink">Simulador</dt>
              <dd className="text-muted">El servidor inventa un peso estable para practicar y para las pruebas, sin hardware.</dd>
            </div>
            <div className="grid gap-1 py-4 sm:grid-cols-[9.5rem_1fr] sm:gap-6">
              <dt className="font-medium text-ink">Web Serial</dt>
              <dd className="text-muted">
                Chrome o Edge piden el puerto al usuario. La lectura ocurre en el navegador y no depende de instalar controladores en el servidor. El código está aislado en <span className="text-ink">frontend/src/scale</span>.
              </dd>
            </div>
            <div className="grid gap-1 py-4 sm:grid-cols-[9.5rem_1fr] sm:gap-6">
              <dt className="font-medium text-ink">Agente COM</dt>
              <dd className="text-muted">
                El backend abre el puerto físico con el paquete opcional serialport. Sirve cuando la pesa está conectada a la misma máquina que ejecuta la API. También puede correrse aparte con <span className="text-ink">node backend/src/scale/standalone.js COM3 9600 lb</span>.
              </dd>
            </div>
          </dl>
        </article>
      </div>
    </Page>
  );
}
