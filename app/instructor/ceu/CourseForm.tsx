'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';
import { MUNICIPALITIES } from '../../../lib/types';

export type Course = { id: string; title: string; municipality: string; hours: number; completion_of: string; license_purpose: string;
  renewal_label: string; attestations: string[]; signer_name: string; archived: boolean };

const BLANK = {
  title: 'Westchester County 4 Hour CEU', municipality: 'Westchester', hours: 4, completion_of: 'Article 17',
  license_purpose: 'Westchester County Master Electrician License Renewal', renewal_label: 'required for 2027 License Renewal',
  attestations: ['Attended the above online class in its entirety.',
    'Received an electronic copy of the Westchester County Electrical Licensing Laws, Rules and Regulations.'],
  signer_name: 'Frank J. Farina', archived: false,
};

export default function CourseForm({ course }: { course?: Course }) {
  const router = useRouter();
  const [open, setOpen] = useState(!course);
  const [f, setF] = useState(() => ({ ...(course ?? BLANK), attText: (course ?? BLANK).attestations.join('\n') }));
  const [error, setError] = useState('');
  const set = (k: string, v: unknown) => setF({ ...f, [k]: v });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const row = { title: f.title.trim(), municipality: f.municipality, hours: Number(f.hours), completion_of: f.completion_of.trim(),
      license_purpose: f.license_purpose.trim(), renewal_label: f.renewal_label.trim(), signer_name: f.signer_name.trim(),
      attestations: f.attText.split('\n').map((s) => s.trim()).filter(Boolean), archived: f.archived };
    if (!row.title || !(row.hours > 0) || row.attestations.length === 0) { setError('Title, hours and at least one statement are required.'); return; }
    const supabase = createClient();
    const { error } = course ? await supabase.from('ceu_courses').update(row).eq('id', course.id) : await supabase.from('ceu_courses').insert(row);
    if (error) setError(error.message); else { if (course) setOpen(false); router.refresh(); }
  }

  if (!open) return (
    <div className="row" style={{ borderTop: '1px solid #e5e7eb', padding: '10px 0' }}>
      <div><strong>{course!.title}</strong>{course!.archived && <span className="pill" style={{ marginLeft: 8 }}>Archived</span>}
        <div className="small muted">{course!.hours} hours · {course!.license_purpose || course!.municipality}</div></div>
      <span className="spacer" />
      <button className="ghost" onClick={() => setOpen(true)}>Edit</button>
    </div>
  );
  return (
    <form onSubmit={save} style={{ borderTop: '1px solid #e5e7eb', padding: '12px 0' }}>
      <div className="grid2">
        <label>Course name (sign-in sheet)<input type="text" value={f.title} onChange={(e) => set('title', e.target.value)} /></label>
        <label>License (where the number is saved)
          <select value={f.municipality} onChange={(e) => set('municipality', e.target.value)}>
            {[...new Set([...MUNICIPALITIES, f.municipality])].map((m) => <option key={m}>{m}</option>)}
          </select></label>
        <label>Contact hours<input type="number" step="0.5" min="0.5" value={f.hours} onChange={(e) => set('hours', e.target.value)} /></label>
        <label>Certifies completion of<input type="text" value={f.completion_of} onChange={(e) => set('completion_of', e.target.value)} placeholder="Article 17" /></label>
        <label>For<input type="text" value={f.license_purpose} onChange={(e) => set('license_purpose', e.target.value)} /></label>
        <label>Line under the hours<input type="text" value={f.renewal_label} onChange={(e) => set('renewal_label', e.target.value)} /></label>
        <label>Signed by<input type="text" value={f.signer_name} onChange={(e) => set('signer_name', e.target.value)} /></label>
        {course && <label className="row" style={{ alignItems: 'center' }}><input type="checkbox" checked={f.archived} onChange={(e) => set('archived', e.target.checked)} /> Archived (hide from new class dates)</label>}
      </div>
      <label>Statements students attest to, one per line
        <textarea rows={3} value={f.attText} onChange={(e) => set('attText', e.target.value)} style={{ width: '100%' }} /></label>
      <div className="row" style={{ marginTop: 8 }}>
        <button type="submit">{course ? 'Save course' : 'Add course'}</button>
        {course && <button type="button" className="ghost" onClick={() => setOpen(false)}>Cancel</button>}
        {course && <span className="small muted">Changes show on certificates downloaded from now on, including past classes.</span>}
        {error && <span className="error">{error}</span>}
      </div>
    </form>
  );
}
