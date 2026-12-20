'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';

export default function NewSession({ courses }: { courses: { id: string; title: string }[] }) {
  const router = useRouter();
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  const [course, setCourse] = useState(courses[0]?.id ?? '');
  const [date, setDate] = useState(today);
  const [location, setLocation] = useState('Online');
  const [error, setError] = useState('');
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const { data, error } = await createClient().from('ceu_sessions')
      .insert({ course_id: course, class_date: date, location: location.trim() || 'Online' }).select('id').single();
    if (error) setError(error.message); else router.push(`/instructor/ceu/${data.id}`);
  }
  return (
    <form onSubmit={add} className="row">
      <select value={course} onChange={(e) => setCourse(e.target.value)}>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} style={{ width: 160 }} placeholder="Location" />
      <button type="submit" disabled={!course || !date}>Add class date</button>
      {error && <span className="error">{error}</span>}
    </form>
  );
}
