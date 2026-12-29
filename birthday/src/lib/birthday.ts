/** Days until the next time this month and day comes round (0 = today). */
export function daysUntil(birthday: string | null | undefined, now = new Date()): number | null {
  if (!birthday) return null;
  const [, m, d] = birthday.split('-').map(Number);
  if (!m || !d) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), m - 1, d);
  if (next < today) next = new Date(now.getFullYear() + 1, m - 1, d);
  return Math.round((next.getTime() - today.getTime()) / 86_400_000);
}

export function prettyDate(birthday: string | null | undefined): string {
  if (!birthday) return '';
  const [, m, d] = birthday.split('-').map(Number);
  return new Date(2000, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
}

export function countdownLine(name: string, birthday: string | null | undefined, turning?: number | null): string {
  const n = daysUntil(birthday);
  const age = turning ? ` turns ${turning}` : '’s birthday';
  if (n === null) return turning ? `${name} is turning ${turning}! 🎉` : `It’s almost ${name}’s birthday! 🎉`;
  if (n === 0) return `🎉 It’s ${name}’s birthday today!`;
  if (n === 1) return turning ? `🎂 ${name}${age} tomorrow!` : `🎂 ${name}’s birthday is tomorrow!`;
  return turning ? `🎂 ${name}${age} in ${n} days` : `🎂 ${n} days until ${name}’s birthday`;
}
