import { NextResponse, type NextRequest } from 'next/server';
import { getProfile } from '../../../../lib/supabase/server';
import { isStaff, MUNICIPALITIES, STATUS_LABELS } from '../../../../lib/types';

const cell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export async function GET(req: NextRequest) {
  const { supabase, profile } = await getProfile();
  if (!isStaff(profile?.role)) return new NextResponse('Not allowed', { status: 403 });
  const classId = req.nextUrl.searchParams.get('class');
  let ids: string[] | null = null;
  let className = 'all-students';
  if (classId) {
    const [{ data: m }, { data: c }] = await Promise.all([
      supabase.from('class_members').select('user_id').eq('class_id', classId),
      supabase.from('classes').select('name').eq('id', classId).single(),
    ]);
    ids = (m ?? []).map((x) => x.user_id);
    className = c?.name ?? 'class';
  }
  let q = supabase.from('profiles').select('id, full_name, email, phone, licenses, created_at').eq('role', 'student').order('full_name');
  if (ids) q = q.in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000']);
  const [{ data: people }, { data: records }, { data: attempts }] = await Promise.all([
    q, supabase.from('student_records').select('user_id, status, exam_date, notes'),
    supabase.from('attempts').select('user_id, correct_count, question_count').not('submitted_at', 'is', null),
  ]);
  const rec = new Map((records ?? []).map((r) => [r.user_id, r]));
  const score = new Map<string, { t: number; r: number; n: number }>();
  for (const a of attempts ?? []) {
    const s = score.get(a.user_id) ?? { t: 0, r: 0, n: 0 }; s.t++; s.r += a.correct_count ?? 0; s.n += a.question_count; score.set(a.user_id, s);
  }
  const rows = [['Name', 'Email', 'Phone', ...MUNICIPALITIES.map((m) => `${m} license`), 'Status', 'Exam date', 'Tests submitted', 'Overall %', 'Signed up', 'Notes']];
  for (const p of people ?? []) {
    const r = rec.get(p.id); const s = score.get(p.id); const lic = (p.licenses ?? {}) as Record<string, string>;
    rows.push([p.full_name, p.email, p.phone, ...MUNICIPALITIES.map((m) => lic[m] ?? ''), STATUS_LABELS[r?.status ?? 'active'],
      r?.exam_date ?? '', String(s?.t ?? 0), s ? String(Math.round((100 * s.r) / s.n)) : '',
      new Date(p.created_at).toLocaleDateString('en-US', { timeZone: 'America/New_York' }), r?.notes ?? '']);
  }
  const csv = rows.map((r) => r.map(cell).join(',')).join('\r\n');
  const name = className.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'roster';
  return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${name}-roster.csv"`, 'Cache-Control': 'no-store' } });
}
