'use client';
import { useState } from 'react';
import { createClient } from '../../../lib/supabase/client';

export default function RoleSelect({ id, role }: { id: string; role: string }) {
  const [value, setValue] = useState(role);
  const [error, setError] = useState('');
  async function change(v: string) {
    const prev = value; setValue(v);
    const { error } = await createClient().from('profiles').update({ role: v }).eq('id', id);
    if (error) { setValue(prev); setError(error.message); } else setError('');
  }
  return (<>
    <select value={value} onChange={(e) => change(e.target.value)} style={{ width: 150 }}>
      <option value="student">Student</option><option value="instructor">Instructor</option><option value="admin">Admin</option>
    </select>{error && <div className="error small">{error}</div>}</>);
}
