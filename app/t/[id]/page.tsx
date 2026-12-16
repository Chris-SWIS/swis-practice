import { requireUser } from '../../../lib/supabase/server';
import Unlock from './Unlock';

export const dynamic = 'force-dynamic';

type Info = { id: string; title: string; instructions: string; question_count: number;
  time_limit_minutes: number | null; needs_password: boolean; has_access: boolean };

// The link instructors send to students. Middleware sends signed-out visitors to
// sign in (or create an account) and back here.
export default async function TestLink({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const { data } = /^[0-9a-f-]{36}$/i.test(id) ? await supabase.rpc('test_link_info', { p_test: id }) : { data: null };
  const info = data as Info | null;
  if (!info) return <div className="card"><h1>Test not available</h1><p>This link isn't open. Check with your instructor.</p></div>;
  return (
    <div className="card" style={{ maxWidth: 620, margin: '20px auto' }}>
      <h1>{info.title}</h1>
      <p className="muted">{info.question_count} questions · {info.time_limit_minutes ? `${info.time_limit_minutes} minute time limit` : 'Untimed'}</p>
      {info.instructions && <p style={{ whiteSpace: 'pre-wrap' }}>{info.instructions}</p>}
      <Unlock testId={info.id} hasAccess={info.has_access} />
    </div>
  );
}
