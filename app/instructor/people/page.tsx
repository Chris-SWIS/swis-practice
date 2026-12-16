import { redirect } from 'next/navigation';
import { getProfile } from '../../../lib/supabase/server';
import { fmtDate } from '../../../lib/types';
import RoleSelect from './RoleSelect';

export default async function People() {
  const { supabase, profile } = await getProfile();
  if (profile?.role !== 'admin') redirect('/instructor');
  const { data } = await supabase.from('profiles').select('id, full_name, email, role, created_at').order('created_at', { ascending: false });
  return (
    <div className="card">
      <h2>People</h2>
      <p className="small muted">Everyone who has an account. Instructors can make tests and classes and see all results. Admins can also change roles.</p>
      <table><thead><tr><th>Name</th><th>Email</th><th>Signed up</th><th>Role</th></tr></thead>
        <tbody>{(data ?? []).map((p) => (
          <tr key={p.id}><td>{p.full_name || '—'}</td><td>{p.email}</td><td>{fmtDate(p.created_at)}</td>
            <td>{p.id === profile.id ? p.role : <RoleSelect id={p.id} role={p.role} />}</td></tr>))}</tbody></table>
    </div>
  );
}
