export type Issue = {
  id: string;
  title: string;
  description: string;
  score: number;
  triaged_at: string | null;
  created_at: string;
  updated_at: string;
};
