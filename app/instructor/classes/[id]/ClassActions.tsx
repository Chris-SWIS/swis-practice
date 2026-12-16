'use client';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/client';

export default function ClassActions({ classId, archived, removeUser }: { classId: string; archived?: boolean; removeUser?: string }) {
  const router = useRouter();
  const supabase = createClient();
  async function run(fn: () => PromiseLike<{ error: { message: string } | null } | unknown>) {
    const res = (await fn()) as { error: { message: string } | null };
    if (res.error) alert(res.error.message); else router.refresh();
  }
  async function newCode() {
    const { data, error } = await supabase.rpc('new_join_code');
    if (error) return alert(error.message);
    await run(() => supabase.from('classes').update({ join_code: data }).eq('id', classId));
  }
  if (removeUser) return (
    <button className="link" onClick={() => confirm('Remove this student from the class?') &&
      run(() => supabase.from('class_members').delete().eq('class_id', classId).eq('user_id', removeUser))}>Remove</button>);
  return (
    <div className="row" style={{ marginTop: 10 }}>
      <button className="ghost" onClick={() => confirm('Make a new code? The old one stops working.') &&
        newCode()}>New code</button>
      <button className="ghost" onClick={() => run(() => supabase.from('classes').update({ archived: !archived }).eq('id', classId))}>
        {archived ? 'Restore class' : 'Archive class'}</button>
    </div>
  );
}
