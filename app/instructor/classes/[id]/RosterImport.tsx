'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/client';
import { isEmail, parseRoster } from '../../../../lib/roster-parse';

export default function RosterImport({ classId }: { classId: string }) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const rows = useMemo(() => parseRoster(text), [text]);
  const good = rows.filter((r) => isEmail(r.email));

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) setText(await f.text());
  }
  async function save() {
    setBusy(true); setMsg(null);
    const { data, error } = await createClient().rpc('import_roster', { p_class: classId, p_rows: rows });
    setBusy(false);
    if (error) { setMsg({ ok: false, text: error.message }); return; }
    const d = data as { added: number; updated: number; linked: number; skipped: string[] };
    setMsg({ ok: true, text: `Added ${d.added}, updated ${d.updated}. ${d.linked} already had accounts and joined the class now.`
      + (d.skipped.length ? ` Skipped (no valid email): ${d.skipped.join(', ')}.` : '') });
    setText('');
    router.refresh();
  }
  return (
    <div>
      <p className="small muted">Paste from Excel or Google Sheets, or upload a CSV. A header row with Name (or First and Last), Email, Phone, and
        license columns named for the county (Westchester, Putnam…) works best. When a listed student signs up with that email, they join this
        class automatically and their name, phone and license numbers are filled in.</p>
      <textarea rows={5} style={{ width: '100%' }} value={text} onChange={(e) => setText(e.target.value)}
        placeholder={'Name\tEmail\tPhone\tWestchester\nJohn Smith\tjohn@example.com\t914-555-0100\t1234'} />
      <div className="row" style={{ marginTop: 8 }}>
        <input type="file" accept=".csv,.txt,text/csv" onChange={onFile} />
        <span className="spacer" />
        <button disabled={busy || !good.length} onClick={save}>Import {good.length || ''} student{good.length === 1 ? '' : 's'}</button>
      </div>
      {rows.length > 0 && (
        <table className="small" style={{ marginTop: 10 }}>
          <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Licenses</th></tr></thead>
          <tbody>{rows.slice(0, 200).map((r, i) => (
            <tr key={i} style={isEmail(r.email) ? undefined : { color: '#b91c1c' }}>
              <td>{r.full_name}</td><td>{r.email || 'missing email, will be skipped'}</td><td>{r.phone}</td>
              <td>{Object.entries(r.licenses).map(([k, v]) => `${k}: ${v}`).join(', ')}</td>
            </tr>))}</tbody>
        </table>
      )}
      {msg && <p className={msg.ok ? 'notice' : 'error'}>{msg.text}</p>}
    </div>
  );
}
