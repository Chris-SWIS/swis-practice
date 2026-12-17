import { getProfile } from '../../lib/supabase/server';
import AccountForm from './AccountForm';

export const dynamic = 'force-dynamic';

export default async function Account() {
  const { supabase, user } = await getProfile();
  const { data } = await supabase.from('profiles').select('full_name, email, phone, licenses').eq('id', user!.id).single();
  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <h1>My account</h1>
      <AccountForm initial={{ full_name: data?.full_name ?? '', email: data?.email ?? '', phone: data?.phone ?? '',
        licenses: (data?.licenses ?? {}) as Record<string, string> }} />
    </div>
  );
}
