import { redirect } from 'next/navigation';
import { requireUser } from '../../../lib/supabase/server';
import TestRunner from './TestRunner';
import type { Attempt } from '../../../lib/types';

export const dynamic = 'force-dynamic';

export default async function TestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc('get_attempt', { p_attempt: id });
  if (error || !data) return <p className="error">That test could not be found.</p>;
  const attempt = data as Attempt;
  if (attempt.submitted_at) redirect(`/results/${id}`);
  return <TestRunner initial={attempt} />;
}
