import { MUNICIPALITIES } from './types';

export type RosterRow = { email: string; full_name: string; phone: string; licenses: Record<string, string> };

// Splits one CSV line, honoring quotes. Tab-separated text (pasted from Excel) is handled by the caller.
function splitCsv(line: string) {
  const out: string[] = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Accepts a pasted spreadsheet or a CSV export. With a header row, columns are found by
// name (Name / First / Last / Email / Phone / a municipality name for license numbers).
// Without one, each line may hold a name, email and phone in any order.
export function parseRoster(text: string): RosterRow[] {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  if (!lines.length) return [];
  const split = (l: string) => (l.includes('\t') ? l.split('\t').map((s) => s.trim()) : splitCsv(l));
  const head = split(lines[0]).map((h) => h.toLowerCase());
  const hasHeader = head.some((h) => h.includes('email') || h.includes('e-mail')) && !head.some((h) => EMAIL.test(h));
  if (hasHeader) {
    const find = (...keys: string[]) => head.findIndex((h) => keys.some((k) => h.includes(k)));
    const iEmail = find('email', 'e-mail');
    const iFirst = find('first');
    const iLast = find('last');
    const iName = head.findIndex((h, i) => i !== iFirst && i !== iLast && h.includes('name'));
    const iPhone = find('phone', 'cell', 'mobile');
    const lic = MUNICIPALITIES.map((m) => [m, head.findIndex((h) => h.includes(m.toLowerCase()))] as const).filter(([, i]) => i >= 0);
    return lines.slice(1).map((l) => {
      const c = split(l);
      const name = iName >= 0 ? c[iName] : [iFirst >= 0 ? c[iFirst] : '', iLast >= 0 ? c[iLast] : ''].join(' ').trim();
      const licenses: Record<string, string> = {};
      for (const [m, i] of lic) if (c[i]) licenses[m] = c[i];
      return { email: (c[iEmail] ?? '').toLowerCase(), full_name: name ?? '', phone: iPhone >= 0 ? c[iPhone] ?? '' : '', licenses };
    }).filter((r) => r.email || r.full_name);
  }
  return lines.map((l) => {
    let c = split(l).filter(Boolean);
    if (c.length === 1) c = c[0].split(/\s+/); // "John Smith john@x.com 914 555 0100"
    const email = c.find((s) => EMAIL.test(s)) ?? '';
    const isPhonePart = (s: string) => s !== email && /^[\d().+-][\d\s().+-]*$/.test(s);
    const phone = c.filter(isPhonePart).join(' ');
    const name = c.filter((s) => s !== email && !isPhonePart(s)).join(' ');
    return { email: email.toLowerCase(), full_name: name, phone, licenses: {} };
  });
}

export const isEmail = (s: string) => EMAIL.test(s);
