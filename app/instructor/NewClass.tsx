'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';

export default function NewClass() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  async function create(e: React.FormEvent) {
    e.preventDefault();
    const supabase = createClient();
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from('classes').insert({ name: name.trim(), created_by: u.user?.id });
    if (error) setError(error.message); else { setName(''); router.refresh(); }
  }
  return (
    <form onSubmit={create} className="row">
      <input type="text" placeholder="New class name, e.g. Master Electrician, January 2027" value={name}
        onChange={(e) => setName(e.target.value)} style={{ maxWidth: 420 }} />
      <button type="submit" disabled={!name.trim()}>Add class</button>
      {error && <span className="error">{error}</span>}
    </form>
  );
}
