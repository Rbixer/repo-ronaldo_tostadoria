const LB_PER_KG = 0.45359237;

function round(value, digits) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  const factor = 10 ** digits;
  return Math.round((number + Math.sign(number) * Number.EPSILON) * factor) / factor;
}

export function parseScaleChunk(chunk, fallbackUnit = 'lb') {
  const text = String(chunk ?? '').trim();
  if (!text) return null;
  const matches = [...text.replace(/,/g, '.').matchAll(/(-?\d+(?:\.\d+)?)(?:\s*(kg|kgs|lb|lbs|g|gr))?(?![a-z])/gi)];
  if (!matches.length) return null;
  const match = matches[matches.length - 1];
  const value = Number(match[1]);
  const unit = (match[2] || fallbackUnit || 'lb').toLowerCase();
  let weightLb = value;
  if (unit.startsWith('kg')) weightLb = round(value / LB_PER_KG, 3);
  else if (unit === 'g' || unit === 'gr') weightLb = round(value / 453.59237, 3);
  else weightLb = round(value, 3);
  return { weightLb, raw: text };
}
