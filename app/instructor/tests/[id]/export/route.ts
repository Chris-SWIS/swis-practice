import { NextResponse } from 'next/server';
import { getProfile } from '../../../../../lib/supabase/server';
import { isStaff } from '../../../../../lib/types';

const cell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  // Quote everything and neutralize spreadsheet formulas.
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getProfile();
  if (!isStaff(profile?.role)) return new NextResponse('Not allowed', { status: 403 });
  const { data: t } = await supabase.from('tests').select('title').eq('id', id).single();
  if (!t) return new NextResponse('Not found', { status: 404 });
  const { data: attempts } = await supabase.from('attempts')
    .select('user_id, started_at, submitted_at, correct_count, question_count').eq('test_id', id).order('started_at');
  const ids = [...new Set((attempts ?? []).map((a) => a.user_id))];
  const { data: people } = ids.length ? await supabase.from('profiles').select('id, full_name, email').in('id', ids) : { data: [] };
  const who = new Map((people ?? []).map((p) => [p.id, p]));
  const fmt = (d: string | null) => d ? new Date(d).toLocaleString('en-US', { timeZone: 'America/New_York' }) : '';
  const rows = [['Name', 'Email', 'Started', 'Submitted', 'Correct', 'Questions', 'Percent']];
  for (const a of attempts ?? []) {
    const p = who.get(a.user_id);
    rows.push([p?.full_name ?? '', p?.email ?? '', fmt(a.started_at), fmt(a.submitted_at),
      a.submitted_at ? String(a.correct_count) : '', String(a.question_count),
      a.submitted_at ? String(Math.round((100 * (a.correct_count ?? 0)) / a.question_count)) : '']);
  }
  const csv = rows.map((r) => r.map(cell).join(',')).join('\r\n');
  const name = t.title.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'results';
  return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${name}-results.csv"`, 'Cache-Control': 'no-store' } });
}
