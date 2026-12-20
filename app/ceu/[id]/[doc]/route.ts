import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { certificatePdf, signInSheetPdf, type CeuRecord } from '../../../../lib/ceu-pdf';

export const runtime = 'nodejs';

export async function GET(req: Request, { params }: { params: Promise<{ id: string; doc: string }> }) {
  const { id, doc } = await params;
  if (doc !== 'certificate' && doc !== 'sign-in-sheet') return new NextResponse('Not found', { status: 404 });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('ceu_record', { p_attendance: id });
  if (error || !data) return new NextResponse('Not found', { status: 404 });
  const r = data as CeuRecord;
  const safe = r.signed_name.replace(/[^A-Za-z0-9 ]/g, '').trim().replace(/\s+/g, '_') || 'attendee';
  let bytes: Uint8Array, name: string;
  if (doc === 'certificate') {
    if (r.status !== 'approved' || !r.certificate_no) return new NextResponse('This certificate has not been approved yet.', { status: 403 });
    const origin = new URL(req.url).origin;
    bytes = await certificatePdf(r, `${origin}/verify?no=${encodeURIComponent(r.certificate_no)}`);
    name = `SWIS_CEU_Certificate_${safe}_${r.class_date}.pdf`;
  } else {
    bytes = await signInSheetPdf(r);
    name = `SWIS_CEU_Sign_In_${safe}_${r.class_date}.pdf`;
  }
  return new NextResponse(Buffer.from(bytes), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'private, no-store' },
  });
}
