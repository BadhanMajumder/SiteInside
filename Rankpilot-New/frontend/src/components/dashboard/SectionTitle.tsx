type SectionTitleProps = {
  title: string;
  description?: string;
};

export function SectionTitle({ title, description }: SectionTitleProps) {
  return (
    <header className="space-y-1">
      <h2 className="panel-heading">{title}</h2>
      {description ? <p className="panel-description">{description}</p> : null}
    </header>
  );
}
