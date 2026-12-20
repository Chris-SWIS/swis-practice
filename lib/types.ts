export type Option = { key: string; text: string };
export type Item = {
  position: number;
  stem: string;
  options: Option[];
  category: string;
  pass_level: string;
  chosen: string | null;
  flagged: boolean;
  answer?: string;
  citation?: string;
  explanation?: string;
  reference?: string;
  is_correct?: boolean;
};
export type Attempt = {
  id: string;
  title: string;
  question_count: number;
  time_limit_minutes: number | null;
  started_at: string;
  submitted_at: string | null;
  correct_count: number | null;
  now: string;
  test_id: string | null;
  review_mode: 'full' | 'score_only';
  student: { full_name: string; email: string } | null;
  by_category: { category: string; n: number; ok: number }[] | null;
  items: Item[];
};
export type Catalog = {
  total: number;
  categories: { name: string; count: number }[];
  pass_levels: { name: string; count: number }[];
};
export const PASS_LABELS: Record<string, string> = {
  'PASS 1': 'Pass 1: find the rule',
  'PASS 2': 'Pass 2: table lookup or one step',
  'PASS 3': 'Pass 3: multi-step calculation',
};
export const pct = (n: number, d: number) => (d ? Math.round((100 * n) / d) : 0);

export type MyTest = {
  id: string;
  title: string;
  instructions: string;
  question_count: number;
  time_limit_minutes: number | null;
  max_attempts: number | null;
  class_names: string | null;
  opens_at: string | null;
  closes_at: string | null;
  attempts_used: number;
  in_progress: string | null;
  best_pct: number | null;
};
export type CatRow = { category: string; n: number; ok: number };
export type Role = 'student' | 'instructor' | 'admin';
export const isStaff = (r?: string | null) => r === 'instructor' || r === 'admin';
export const fmtDate = (d: string) =>
  new Date(d).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/New_York' });

// Municipalities SWIS runs CEU classes for (from swistraining.com).
export const MUNICIPALITIES = ['Connecticut', 'Westchester', 'Putnam', 'Orange', 'Sullivan', 'Ulster'];
export const STATUS_LABELS: Record<string, string> = {
  active: 'Active', finished: 'Finished course', passed_exam: 'Passed the exam', withdrawn: 'Withdrawn',
};

// Long date like "January 10, 2027"; plain YYYY-MM-DD dates are not shifted by time zone.
export function longDateShort(d: string) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00:00Z`) : new Date(d);
  return date.toLocaleDateString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'long', day: 'numeric' });
}
