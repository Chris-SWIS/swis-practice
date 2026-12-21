import Link from 'next/link';
import { createClient } from '../lib/supabase/server';
import { isStaff } from '../lib/types';
import { paymentsEnabled } from '../lib/stripe';

export default async function Header() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  let role: string | null = null;
  if (data.user) {
    const { data: p } = await supabase.from('profiles').select('role').eq('id', data.user.id).single();
    role = p?.role ?? null;
  }
  return (
    <header className="top">
      <div className="inner">
        <Link href="/dashboard"><img src="/swis-logo.png" alt="SWIS Training Center" /></Link>
        <div>
          <div className="name">SWIS Tests</div>
          <div className="sub">NEC 2023 master electrician exam prep</div>
        </div>
        {data.user && (
          <nav>
            <Link href="/dashboard">My tests</Link>
            <Link href="/flashcards">Flashcards</Link>
            <Link href="/ceu">CEU</Link>
            {paymentsEnabled() && <Link href="/enroll">Enroll</Link>}
            <Link href="/account">My account</Link>
            {isStaff(role) && <Link href="/instructor">Instructor</Link>}
            <form action="/auth/signout" method="post"><button className="link" type="submit">Sign out</button></form>
          </nav>
        )}
      </div>
    </header>
  );
}
