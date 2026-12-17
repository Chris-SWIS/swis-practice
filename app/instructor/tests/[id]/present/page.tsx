import { createClient } from '../../../../../lib/supabase/server';
import Presenter, { type PQ } from './Presenter';

export default async function Present({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: t } = await supabase.from('tests').select('id, title, question_ids').eq('id', id).single();
  if (!t) return <p className="error">Test not found.</p>;
  const { data: qs } = await supabase.from('questions')
    .select('id, stem, options, answer, citation, explanation, reference, category, pass_level').in('id', t.question_ids);
  const byId = new Map((qs ?? []).map((q) => [q.id, q]));
  const ordered = t.question_ids.map((qid: string) => byId.get(qid)).filter(Boolean) as PQ[];
  return <Presenter testId={t.id} title={t.title} questions={ordered} />;
}
