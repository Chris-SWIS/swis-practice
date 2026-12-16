// Builds data/questions.json from the desktop app's shared_bank.json.
// Usage: node scripts/build-bank.mjs /path/to/shared_bank.json
import fs from 'node:fs';

const src = process.argv[2];
if (!src) { console.error('usage: build-bank.mjs <shared_bank.json>'); process.exit(1); }
const bank = JSON.parse(fs.readFileSync(src, 'utf8'));
if (bank.schema_version !== 2) throw new Error('expected shared_bank schema 2');

const necPdf = (pdf) => /NFPA-70/.test(pdf || '') ? 'NEC 2023' : '';
const out = bank.scored.map((q) => {
  const opts = Object.entries(q.options).map(([key, text]) => ({ key, text: String(text) }));
  if (!opts.some((o) => o.key === q.answer)) throw new Error(`answer not in options: ${q.id}`);
  return {
    id: q.id,
    version_id: q.version_id,
    stem: q.question,
    options: opts,
    answer: q.answer,
    citation: q.citation || '',
    pass_level: q.pass_level,
    category: q.category,
    article: String(q.article || ''),
    question_type: q.question_type || (opts.length === 2 ? 'true_false' : 'multiple_choice'),
    duplicate_group: q.duplicate_group || q.id,
    explanation: q.feedback?.explanation || '',
    reference: [necPdf(q.feedback?.pdf), q.feedback?.page ? `PDF page ${q.feedback.page}` : ''].filter(Boolean).join(', '),
    source: q.source,
    source_page: q.source_page ?? null,
    source_question: q.source_question ?? null,
  };
});
const ids = new Set(out.map((q) => q.id));
if (ids.size !== out.length) throw new Error('duplicate ids');
fs.writeFileSync(new URL('../data/questions.json', import.meta.url), JSON.stringify(out));
console.log(`wrote ${out.length} questions`);
