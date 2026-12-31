export function bad(message, status = 400) { throw Object.assign(new Error(message), { status, expose: true }); }
export function text(v, label, max, required = true) {
  const s = typeof v === 'string' ? v.trim() : '';
  if (required && !s) bad(`${label} is required.`);
  if (s.length > max) bad(`${label} must be ${max} characters or fewer.`);
  return s;
}
export function pick(v, allowed, label) { return allowed.includes(v) ? v : bad(`${label} must be one of: ${allowed.join(', ')}.`); }
export function int(v, label) { return /^\d{1,9}$/.test(v) ? Number(v) : bad(`${label} is not valid.`); }
export function date(v) {
  const ok = /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
  return ok ? v : bad('Choose a valid date.');
}
export const addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
export const monday = d => addDays(d, -((new Date(d).getUTCDay() + 6) % 7));
// The user's calendar day, from the time zone their browser sends
export function today(req, at = new Date()) {
  try { return at.toLocaleDateString('en-CA', { timeZone: req.get('X-Timezone') || 'UTC' }); }
  catch { return at.toISOString().slice(0, 10); }
}
