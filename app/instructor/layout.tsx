import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getProfile } from '../../lib/supabase/server';
import { isStaff } from '../../lib/types';

export const dynamic = 'force-dynamic';

export default async function InstructorLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await getProfile();
  if (!isStaff(profile?.role)) redirect('/dashboard');
  return (
    <>
      <div className="row small" style={{ marginBottom: 16 }}>
        <Link href="/instructor">Tests and classes</Link>
        <Link href="/instructor/tests/new">New test</Link>
        <Link href="/instructor/students">Students</Link>
        <Link href="/instructor/questions">Question bank</Link>
        <Link href="/instructor/ceu">CEU classes</Link>
        <Link href="/instructor/payments">Payments</Link>
        {profile?.role === 'admin' && <Link href="/instructor/people">People</Link>}
      </div>
      {children}
    </>
  );
}
