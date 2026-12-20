import Link from 'next/link';
import { createClient } from '../../../lib/supabase/server';
import { longDateShort } from '../../../lib/types';
import CourseForm, { type Course } from './CourseForm';
import NewSession from './NewSession';

export const dynamic = 'force-dynamic';

export default async function CeuAdmin() {
  const supabase = await createClient();
  const [{ data: courses }, { data: sessions }, { data: counts }] = await Promise.all([
    supabase.from('ceu_courses').select('*').order('archived').order('title'),
    supabase.from('ceu_sessions').select('id, course_id, class_date, location, sign_in_code, sign_in_open').order('class_date', { ascending: false }).limit(100),
    supabase.from('ceu_attendance').select('session_id, status'),
  ]);
  const list = (courses ?? []) as Course[];
  const byId = new Map(list.map((c) => [c.id, c]));
  const tally = new Map<string, { all: number; pending: number }>();
  for (const a of counts ?? []) {
    const t = tally.get(a.session_id) ?? { all: 0, pending: 0 };
    t.all++; if (a.status === 'pending') t.pending++;
    tally.set(a.session_id, t);
  }
  return (
    <>
      <h1>CEU classes</h1>
      <p className="muted">Set up each CEU course once (what the certificate says), then add a class date. Read the class code out in class. Students go to
        the CEU page, enter the code, check the statements, and type their name as a signature. You approve them, and they download their certificate.</p>
      <div className="card">
        <h2>Class dates</h2>
        {list.filter((c) => !c.archived).length > 0 && <NewSession courses={list.filter((c) => !c.archived).map((c) => ({ id: c.id, title: c.title }))} />}
        {!sessions?.length ? <p className="muted">No class dates yet.</p> : (
          <table style={{ marginTop: 12 }}>
            <thead><tr><th>Date</th><th>Course</th><th>Code</th><th>Signed in</th><th></th></tr></thead>
            <tbody>{sessions.map((s) => {
              const t = tally.get(s.id);
              return (
                <tr key={s.id}>
                  <td>{longDateShort(s.class_date)}</td>
                  <td>{byId.get(s.course_id)?.title}<div className="small muted">{s.location}</div></td>
                  <td><strong style={{ letterSpacing: 2 }}>{s.sign_in_code}</strong>{!s.sign_in_open && <div className="small muted">Sign-in closed</div>}</td>
                  <td>{t?.all ?? 0}{t?.pending ? <span className="pill" style={{ marginLeft: 6 }}>{t.pending} to approve</span> : null}</td>
                  <td><Link href={`/instructor/ceu/${s.id}`}>Open</Link></td>
                </tr>);
            })}</tbody>
          </table>
        )}
      </div>
      <div className="card">
        <h2>CEU courses</h2>
        {list.map((c) => <CourseForm key={c.id} course={c} />)}
        <h3 style={{ marginTop: 20 }}>Add a course</h3>
        <CourseForm />
      </div>
    </>
  );
}
