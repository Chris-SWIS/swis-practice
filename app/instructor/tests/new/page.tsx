import { createClient } from '../../../../lib/supabase/server';
import Builder, { type Q } from './Builder';

export default async function NewTest() {
  const supabase = await createClient();
  const { data, error } = await supabase.from('questions')
    .select('id, stem, options, answer, citation, pass_level, category, article, duplicate_group, source, source_question')
    .eq('active', true).order('id').range(0, 4999);
  if (error) return <p className="error">{error.message}</p>;
  return <Builder questions={(data ?? []) as Q[]} />;
}
