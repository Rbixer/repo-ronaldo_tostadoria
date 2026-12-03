export const LB_PER_KG = 0.45359237;

export function round(value, digits) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  const factor = 10 ** digits;
  return Math.round((number + Math.sign(number) * Number.EPSILON) * factor) / factor;
}

export function lbToQq(lb, qqToLb = 100) {
  return round(Number(lb) / Number(qqToLb), 4);
}

export function qqToLbWeight(qq, qqToLb = 100) {
  return round(Number(qq) * Number(qqToLb), 3);
}

export function kgToLb(kg) {
  return round(Number(kg) / LB_PER_KG, 3);
}

export function lbToKg(lb) {
  return round(Number(lb) * LB_PER_KG, 3);
}

export function priceLbFromQq(priceQq, qqToLb = 100) {
  return round(Number(priceQq) / Number(qqToLb), 4);
}

export function priceQqFromLb(priceLb, qqToLb = 100) {
  return round(Number(priceLb) * Number(qqToLb), 2);
}

export function deliveryDeadline(from = new Date(), hours = 48) {
  return new Date(from.getTime() + Number(hours) * 60 * 60 * 1000);
}

export function timeStatus(deadline, status) {
  if (status === 'entregado') return 'entregado';
  const remaining = new Date(deadline).getTime() - Date.now();
  if (Number.isNaN(remaining)) return 'a_tiempo';
  if (remaining < 0) return 'vencido';
  if (remaining <= 6 * 60 * 60 * 1000) return 'por_vencer';
  return 'a_tiempo';
}

export function hoursRemaining(deadline) {
  return round((new Date(deadline).getTime() - Date.now()) / 3600000, 1);
}

/**
 * IGSS laboral de Guatemala, parametrizable.
 * Por defecto 4.83% sobre el total devengado (sueldo fijo + horas extras).
 * El techo salarial solo aplica si igss_salary_cap tiene valor.
 * Hora extra = (sueldo / horas_mes) * multiplicador * horas. Por defecto 240 h y 1.5x.
 */
export function calculatePayroll({ baseSalary, overtimeHours = 0, settings }) {
  const salary = round(baseSalary, 2);
  const hours = round(overtimeHours, 2);
  if (salary < 0) throw new Error('El sueldo no puede ser negativo.');
  if (hours < 0) throw new Error('Las horas extras no pueden ser negativas.');
  const hourlyRate = Number(salary) / Number(settings.hours_per_month);
  const overtimeAmount = round(hourlyRate * Number(settings.overtime_multiplier) * hours, 2);
  const gross = round(salary + overtimeAmount, 2);
  const cap = settings.igss_salary_cap == null ? null : Number(settings.igss_salary_cap);
  const igssBase = cap == null ? gross : Math.min(gross, cap);
  const igssLaboral = round(igssBase * Number(settings.igss_laboral_rate), 2);
  const igssPatronal = round(igssBase * Number(settings.igss_patronal_rate), 2);
  const net = round(gross - igssLaboral, 2);
  return {
    hourlyRate: round(hourlyRate, 4),
    overtimeAmount,
    gross,
    igssBase: round(igssBase, 2),
    igssLaboral,
    igssPatronal,
    net,
    igssLaboralRate: Number(settings.igss_laboral_rate),
    igssPatronalRate: Number(settings.igss_patronal_rate),
  };
}
