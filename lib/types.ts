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
