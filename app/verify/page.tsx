import { createClient } from '../../lib/supabase/server';
import { longDateShort } from '../../lib/types';

export const dynamic = 'force-dynamic';

type V = { certificate_no: string; name: string; license_no: string; course: string; hours: number; class_date: string; granted: string };

export default async function Verify({ searchParams }: { searchParams: Promise<{ no?: string }> }) {
  const { no } = await searchParams;
  let v: V | null = null;
  if (no) {
    const supabase = await createClient();
    const { data } = await supabase.rpc('ceu_verify', { p_certificate_no: no });
    v = data as V | null;
  }
  return (
    <div className="card" style={{ maxWidth: 620, margin: '0 auto' }}>
      <h1>Check a CEU certificate</h1>
      <form className="row" method="get">
        <input type="text" name="no" defaultValue={no ?? ''} placeholder="SWIS-27-ABC234" style={{ width: 220, textTransform: 'uppercase' }} />
        <button type="submit">Check</button>
      </form>
      {no && (v ? (
        <div className="notice" style={{ marginTop: 16 }}>
          <strong>Valid certificate.</strong> SWIS Training LLC issued certificate {v.certificate_no} to <strong>{v.name}</strong> (license # {v.license_no})
          for <strong>{v.course}</strong>, {v.hours} contact hours, class date {longDateShort(v.class_date)}. Granted {longDateShort(v.granted)}.
        </div>
      ) : <p className="error" style={{ marginTop: 16 }}>No approved certificate has that number. Questions: 914-338-8818 or office@swistraining.com.</p>)}
    </div>
  );
}
