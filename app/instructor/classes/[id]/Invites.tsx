'use client';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/client';

export function RemoveInvite({ id }: { id: string }) {
  const router = useRouter();
  return <button className="link" onClick={async () => { await createClient().from('roster_invites').delete().eq('id', id); router.refresh(); }}>Remove</button>;
}

export function CopyWelcome({ text }: { text: string }) {
  return <button className="ghost" onClick={() => navigator.clipboard.writeText(text)}>Copy welcome message</button>;
}
