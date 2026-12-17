type MetricTone = 'emerald' | 'teal' | 'amber';

type MetricCardProps = {
  label: string;
  value: string;
  helperText: string;
  tone: MetricTone;
};

const toneClasses: Record<MetricTone, string> = {
  emerald: 'metric-card-emerald',
  teal: 'metric-card-teal',
  amber: 'metric-card-amber',
};

export function MetricCard({ label, value, helperText, tone }: MetricCardProps) {
  return (
    <article className={`metric-card ${toneClasses[tone]}`}>
      <p className="metric-card-label">{label}</p>
      <p className="metric-card-value">{value}</p>
      <p className="metric-card-helper">{helperText}</p>
    </article>
  );
}
