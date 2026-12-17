import Link from 'next/link';
import { createClient } from '../../../lib/supabase/server';

export default async function Questions({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string; off?: string; edited?: string }> }) {
  const { q = '', cat = '', off, edited } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from('questions').select('id, stem, category, pass_level, citation, active, version_id').order('id').limit(200);
  if (cat) query = query.eq('category', cat);
  if (off) query = query.eq('active', false);
  if (edited) query = query.like('version_id', '%-WEB%');
  const s = q.trim();
  if (s) query = query.or(`stem.ilike.%${s.replace(/[%,()]/g, ' ')}%,citation.ilike.%${s.replace(/[%,()]/g, ' ')}%,id.ilike.${s.replace(/[%,()]/g, '')}`);
  const [{ data }, { data: cats }] = await Promise.all([query, supabase.rpc('practice_catalog')]);
  const categories = ((cats as { categories: { name: string }[] } | null)?.categories ?? []).map((c) => c.name);
  return (
    <div className="card">
      <h2>Question bank</h2>
      <form className="row" style={{ marginBottom: 12 }}>
        <input type="text" name="q" defaultValue={q} placeholder="Search text, NEC section, or ID like S05-Q004" style={{ maxWidth: 340 }} />
        <select name="cat" defaultValue={cat} style={{ width: 260 }}>
          <option value="">All topics</option>{categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <label className="chip"><input type="checkbox" name="off" value="1" defaultChecked={!!off} />Turned off only</label>
        <label className="chip"><input type="checkbox" name="edited" value="1" defaultChecked={!!edited} />Edited only</label>
        <button type="submit">Search</button>
      </form>
      <p className="small muted">{(data ?? []).length === 200 ? 'Showing the first 200. Narrow the search to see others.' : `${(data ?? []).length} questions`}</p>
      <table><tbody>{(data ?? []).map((r) => (
        <tr key={r.id} style={r.active ? undefined : { opacity: 0.55 }}>
          <td style={{ width: 100 }}><Link href={`/instructor/questions/${r.id}`}>{r.id}</Link></td>
          <td>{r.stem.length > 160 ? r.stem.slice(0, 160) + '…' : r.stem}
            <div className="small muted">{r.category} · {r.pass_level} · {r.citation}
              {!r.active && <span className="pill bad" style={{ marginLeft: 6 }}>Off</span>}
              {r.version_id.includes('-WEB') && <span className="pill flag" style={{ marginLeft: 6 }}>Edited</span>}</div></td>
        </tr>))}</tbody></table>
    </div>
  );
}
