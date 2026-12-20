import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import QRCode from 'qrcode';
import { SWIS_LOGO_PNG_BASE64 } from './logo';

export type CeuRecord = {
  id: string;
  signed_name: string;
  license_no: string;
  signed_at: string;
  status: string;
  reviewed_at: string | null;
  certificate_no: string | null;
  class_date: string;
  location: string;
  course: {
    title: string;
    municipality: string;
    hours: number;
    completion_of: string;
    license_purpose: string;
    renewal_label: string;
    attestations: string[];
    signer_name: string;
  };
};

const BLUE = rgb(0.13, 0.27, 0.55);
const INK = rgb(0.1, 0.1, 0.12);
const GRAY = rgb(0.4, 0.4, 0.45);
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

export function hoursInWords(h: number) {
  const n = Number(h);
  return Number.isInteger(n) && n >= 0 && n <= 20 ? WORDS[n] : String(n);
}

// Dates in the database are plain dates (YYYY-MM-DD) or timestamps; show them the way the old forms did.
export function longDate(d: string, weekday = false) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00:00Z`) : new Date(d);
  return date.toLocaleDateString('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: 'long', day: 'numeric', ...(weekday ? { weekday: 'long' } : {}),
  });
}

function centered(page: PDFPage, text: string, y: number, font: PDFFont, size: number, color = INK) {
  let s = size;
  const maxW = page.getWidth() - 140;
  while (font.widthOfTextAtSize(text, s) > maxW && s > 8) s -= 0.5;
  const w = font.widthOfTextAtSize(text, s);
  page.drawText(text, { x: (page.getWidth() - w) / 2, y, size: s, font, color });
}

async function logo(pdf: PDFDocument) {
  try {
    return await pdf.embedPng(Buffer.from(SWIS_LOGO_PNG_BASE64, 'base64'));
  } catch {
    return null;
  }
}

// Ring border in the spirit of the guilloche frame on the paper certificates.
function border(page: PDFPage) {
  const W = page.getWidth(), H = page.getHeight(), m = 22, band = 34;
  const ring = (x: number, y: number) => {
    for (let r = 4; r <= 22; r += 3.6) page.drawCircle({ x, y, size: r, borderColor: BLUE, borderWidth: 0.45, opacity: 0, borderOpacity: 0.55 });
  };
  const step = 16;
  for (let x = m + band / 2; x <= W - m - band / 2 + 0.1; x += step) { ring(x, m + band / 2); ring(x, H - m - band / 2); }
  for (let y = m + band / 2 + step; y < H - m - band / 2 - 0.1; y += step) { ring(m + band / 2, y); ring(W - m - band / 2, y); }
  // White panel over the inner edge of the rings, then framing lines.
  page.drawRectangle({ x: m + band, y: m + band, width: W - 2 * (m + band), height: H - 2 * (m + band), color: rgb(1, 1, 1) });
  page.drawRectangle({ x: m, y: m, width: W - 2 * m, height: H - 2 * m, borderColor: BLUE, borderWidth: 1.2 });
  page.drawRectangle({ x: m + band, y: m + band, width: W - 2 * (m + band), height: H - 2 * (m + band), borderColor: BLUE, borderWidth: 1.2 });
}

export async function certificatePdf(r: CeuRecord, verifyUrl: string) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Certificate of Compliance - ${r.signed_name}`);
  pdf.setAuthor('SWIS Training LLC');
  const page = pdf.addPage([792, 612]); // US letter, landscape
  const W = page.getWidth();
  const [serifBold, sans, sansBold, sansBoldItalic, serifItalic] = await Promise.all([
    pdf.embedFont(StandardFonts.TimesRomanBold), pdf.embedFont(StandardFonts.Helvetica),
    pdf.embedFont(StandardFonts.HelveticaBold), pdf.embedFont(StandardFonts.HelveticaBoldOblique),
    pdf.embedFont(StandardFonts.TimesRomanItalic),
  ]);
  border(page);
  const img = await logo(pdf);
  if (img) {
    const h = 54, w = (img.width / img.height) * h;
    page.drawImage(img, { x: (W - w) / 2, y: 488, width: w, height: h });
  }
  const c = r.course;
  centered(page, 'Certificate of Compliance', 448, serifBold, 32);
  centered(page, 'is hereby granted to', 428, sans, 12);
  centered(page, r.signed_name, 388, sans, 26);
  const lic = `License # `;
  const licW = sansBold.widthOfTextAtSize(lic, 11) + sans.widthOfTextAtSize(r.license_no, 15);
  page.drawText(lic, { x: (W - licW) / 2, y: 356, size: 11, font: sansBold, color: INK });
  page.drawText(r.license_no, { x: (W - licW) / 2 + sansBold.widthOfTextAtSize(lic, 11), y: 356, size: 15, font: sans, color: INK });
  centered(page, 'to certify the successful completion to satisfaction of', 338, sans, 11);
  centered(page, c.completion_of || c.title, 310, sansBold, 20);
  if (c.license_purpose) {
    centered(page, 'for', 295, sans, 10);
    centered(page, c.license_purpose, 276, sansBold, 15);
  }
  centered(page, `and has earned ${hoursInWords(c.hours)} contact hour${Number(c.hours) === 1 ? '' : 's'}`, 250, sansBold, 15);
  if (c.renewal_label) centered(page, c.renewal_label, 226, sansBoldItalic, 12.5);

  const granted = longDate(r.reviewed_at ?? r.class_date);
  page.drawText(`Granted:  ${granted}`, { x: 230, y: 178, size: 16, font: sans, color: INK });

  // Signature block: the signer's printed name in script-like italics over a line.
  if (c.signer_name) {
    page.drawText(c.signer_name, { x: 548, y: 152, size: 17, font: serifItalic, color: BLUE });
    page.drawLine({ start: { x: 540, y: 146 }, end: { x: 690, y: 146 }, thickness: 0.8, color: INK });
    const nw = sans.widthOfTextAtSize(c.signer_name, 9);
    page.drawText(c.signer_name, { x: 615 - nw / 2, y: 134, size: 9, font: sans, color: GRAY });
  }

  // QR code in place of the seal: scans to the public check page.
  const qr = await QRCode.toBuffer(verifyUrl, { margin: 1, width: 240, color: { dark: '#20468c', light: '#ffffff' } });
  const qrImg = await pdf.embedPng(qr);
  page.drawImage(qrImg, { x: 96, y: 104, width: 82, height: 82 });
  page.drawText('Scan to verify', { x: 104, y: 94, size: 7.5, font: sans, color: GRAY });

  const foot = `Certificate No. ${r.certificate_no}   -   Verify at ${verifyUrl.replace(/^https?:\/\//, '')}`;
  page.drawText(foot, { x: W - 22 - sans.widthOfTextAtSize(foot, 7), y: 8, size: 7, font: sans, color: GRAY });
  return pdf.save();
}

export async function signInSheetPdf(r: CeuRecord) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Attendee Sign In Verification - ${r.signed_name}`);
  pdf.setAuthor('SWIS Training LLC');
  const page = pdf.addPage([612, 792]); // US letter, portrait
  const [sans, sansBold, serifItalic] = await Promise.all([
    pdf.embedFont(StandardFonts.Helvetica), pdf.embedFont(StandardFonts.HelveticaBold), pdf.embedFont(StandardFonts.TimesRomanItalic),
  ]);
  const L = 72;
  const img = await logo(pdf);
  if (img) {
    const h = 48, w = (img.width / img.height) * h;
    page.drawImage(img, { x: 612 - L - w, y: 690, width: w, height: h });
  }
  const text = (s: string, x: number, y: number, size = 11, font = sans, color = INK) => page.drawText(s, { x, y, size, font, color });
  text('SWIS TRAINING LLC', L, 722, 13, sansBold);
  text('8 North Lawn Avenue', L, 706);
  text('Elmsford, NY 10523', L, 692);
  text('914-338-8818 | office@swistraining.com', L, 678);

  text('ATTENDEE SIGN IN VERIFICATION:', L, 620, 12, sansBold);
  const rows: [string, string][] = [
    ['Course:', r.course.title], ['Date:', longDate(r.class_date, true)],
    ['Duration:', `${r.course.hours} Hour${Number(r.course.hours) === 1 ? '' : 's'}`],
    ['Location:', r.location], ['Provider:', 'SWIS Training'],
  ];
  rows.forEach(([k, v], i) => { text(k, L, 596 - i * 18); text(v, L + 90, 596 - i * 18); });

  text('By my electronic signature below I attest that I have:', L, 488);
  let y = 464;
  for (const a of r.course.attestations) {
    page.drawRectangle({ x: L + 18, y: y - 1, width: 9, height: 9, borderColor: INK, borderWidth: 0.8 });
    text('X', L + 19.6, y + 0.4, 8.5, sansBold);
    // Wrap long statements.
    const words = a.split(/\s+/); let line = ''; const lines: string[] = [];
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (sans.widthOfTextAtSize(next, 11) > 400) { lines.push(line); line = w; } else line = next;
    }
    if (line) lines.push(line);
    lines.forEach((ln, i) => text(ln, L + 36, y - i * 14));
    y -= 14 * lines.length + 8;
  }

  const field = (label: string, value: string, x: number, yy: number, font = sans, size = 12) => {
    text(value, x, yy + 6, size, font, font === serifItalic ? rgb(0.1, 0.2, 0.5) : INK);
    page.drawLine({ start: { x, y: yy }, end: { x: x + 190, y: yy }, thickness: 0.8, color: INK });
    text(label, x, yy - 14, 10, sans, GRAY);
  };
  const signed = new Date(r.signed_at);
  const mdY = signed.toLocaleDateString('en-US', { timeZone: 'America/New_York', month: '2-digit', day: '2-digit', year: 'numeric' }).replace(/\//g, ' / ');
  field('Name', r.signed_name, L, y - 50);
  field('License #', r.license_no, 340, y - 50);
  field('Signature', r.signed_name, L, y - 120, serifItalic, 18);
  field('Date', mdY, 340, y - 120);

  const when = signed.toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' });
  text(`Signed electronically on swis-practice.vercel.app at ${when} (Eastern). Status: ${r.status}.`, L, y - 170, 8.5, sans, GRAY);
  text(`Doc ID: ${r.id}${r.certificate_no ? `   Certificate No. ${r.certificate_no}` : ''}`, L, 40, 8, sans, GRAY);
  return pdf.save();
}
