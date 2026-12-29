// Experience asked for by a job. Older jobs have no range, only a number of years.
export const RANGES = [
  ['fresher', 'Fresher'], ['0-1', '0–1 year'], ['1-3', '1–3 years'], ['3-5', '3–5 years'], ['5-10', '5–10 years'], ['10+', '10+ years'],
] as const;

export function experienceLabel(job: { experienceRange?: string | null; experienceYears: number | null }) {
  const range = RANGES.find(([v]) => v === job.experienceRange);
  if (range) return range[1];
  return job.experienceYears ? `${job.experienceYears}+ years` : 'Freshers welcome';
}
