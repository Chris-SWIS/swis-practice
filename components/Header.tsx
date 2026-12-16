import Link from 'next/link';
import { createClient } from '../lib/supabase/server';

export default async function Header() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return (
    <header className="top">
      <div className="inner">
        <Link href="/dashboard"><img src="/swis-logo.png" alt="SWIS Training Center" /></Link>
        <div>
          <div className="name">SWIS Practice Tests</div>
          <div className="sub">NEC 2023 master electrician exam prep</div>
        </div>
        {data.user && (
          <nav>
            <Link href="/dashboard">My tests</Link>
            <form action="/auth/signout" method="post"><button className="link" type="submit">Sign out</button></form>
          </nav>
        )}
      </div>
    </header>
  );
}
