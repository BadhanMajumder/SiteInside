import { FormEvent, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MetricCard } from '../components/dashboard/MetricCard';
import { SectionTitle } from '../components/dashboard/SectionTitle';
import {
  AEOCriterionId,
  AnalyzeResponse,
  AIStatus,
  analyzeWebsite,
} from '../services/analyze';

type AnalysisStatus = 'ready' | 'loading' | 'success' | 'error';
type Priority = 'High' | 'Medium' | 'Low';
type CheckState = 'pass' | 'fail' | 'info';

type IssueDetail = {
  title: string;
  priority: Priority;
  whyItMatters: string;
  howToFix: string;
  status: CheckState;
};

type RecommendationGroup = {
  issue: string;
  recommendations: string[];
};

function toDisplayText(item: unknown): string {
  if (typeof item === 'string') {
    return item;
  }

  if (item && typeof item === 'object') {
    if ('text' in item && typeof item.text === 'string') {
      return item.text;
    }
    if ('message' in item && typeof item.message === 'string') {
      return item.message;
    }

    try {
      return JSON.stringify(item);
    } catch {
      return 'Unsupported item format';
    }
  }

  return String(item);
}

function getScoreTone(score: number) {
  if (score >= 80) {
    return 'text-emerald-700';
  }
  if (score >= 50) {
    return 'text-amber-700';
  }
  return 'text-rose-700';
}

function getPriorityForIssue(issue: string, score: number): Priority {
  const normalized = issue.toLowerCase();
  if (
    normalized.includes('missing title') ||
    normalized.includes('missing meta description') ||
    normalized.includes('missing h1') ||
    normalized.includes('content is too short') ||
    normalized.includes('images missing alt')
  ) {
    return score < 60 ? 'High' : 'Medium';
  }

  if (normalized.includes('heading') || normalized.includes('faq') || normalized.includes('question')) {
    return 'Medium';
  }

  return 'Low';
}

function issueToGuidance(issue: string) {
  const normalized = issue.toLowerCase();

  if (normalized.includes('missing title')) {
    return {
      whyItMatters: 'A clear page title helps people understand the page quickly and makes search listings more useful.',
      howToFix: 'Add a unique page title that clearly describes the page topic and includes the main keyword where appropriate.',
    };
  }

  if (normalized.includes('missing meta description')) {
    return {
      whyItMatters: 'Without a meta description, the search snippet is less informative and can reduce click-through rates.',
      howToFix: 'Write a concise summary that explains the page value and matches the user intent behind the page.',
    };
  }

  if (normalized.includes('missing h1')) {
    return {
      whyItMatters: 'A strong H1 makes the page structure easier to understand for both users and search engines.',
      howToFix: 'Add a single, clear H1 that matches the page purpose and main topic.',
    };
  }

  if (normalized.includes('images missing alt')) {
    return {
      whyItMatters: 'Missing ALT text reduces accessibility and makes image content harder for screen-reader users to understand.',
      howToFix: 'Add descriptive ALT text for every meaningful image and keep it brief and relevant.',
    };
  }

  if (normalized.includes('content is too short')) {
    return {
      whyItMatters: 'Short pages often do not provide enough context or depth to satisfy user intent or rank well.',
      howToFix: 'Expand the page with useful detail, supporting information, and clear answers to the main audience questions.',
    };
  }

  if (normalized.includes('faq') || normalized.includes('q&a') || normalized.includes('questions and answers')) {
    return {
      whyItMatters: 'FAQ and Q&A patterns help answer direct customer questions and improve answer-oriented search visibility.',
      howToFix: 'Add a clear FAQ section or answer-first headings that address the main questions your audience is asking.',
    };
  }

  if (normalized.includes('heading structure') || normalized.includes('question-heading') || normalized.includes('question')) {
    return {
      whyItMatters: 'A well-structured page makes information easier to scan and helps answer engines understand the content flow.',
      howToFix: 'Organize the page with logical headings and answer-style sections that follow natural customer questions.',
    };
  }

  if (normalized.includes('structured data') || normalized.includes('json-ld')) {
    return {
      whyItMatters: 'Structured data helps search engines interpret the page type and content more clearly.',
      howToFix: 'Add relevant JSON-LD schema such as WebPage, Article, or FAQPage where the page supports it.',
    };
  }

  if (normalized.includes('freshness')) {
    return {
      whyItMatters: 'Freshness signals can help demonstrate that the content is current and maintained.',
      howToFix: 'Update published dates or revision metadata where relevant to show the page stays current.',
    };
  }

  return {
    whyItMatters: 'This issue can reduce clarity for both users and search engines, making the page less effective at serving intent.',
    howToFix: 'Review the page content and improve the relevant element with a clear, customer-focused update.',
  };
}

function getAeoChecks(issues: string[]) {
  const rows = [
    {
      label: 'Heading structure',
      matcher: /heading structure|clear heading/i,
      detail: 'Headings help users and search engines scan the page quickly.',
    },
    {
      label: 'Question-based content',
      matcher: /question-like|question-heading|question/i,
      detail: 'Answer-style sections are useful for customer questions and AEO.',
    },
    {
      label: 'Content depth',
      matcher: /content is short|300\+|word count/i,
      detail: 'Longer, useful content gives more room to answer customer needs.',
    },
    {
      label: 'FAQ / Q&A signals',
      matcher: /faq|q&a|questions and answers/i,
      detail: 'FAQ content helps pages answer common customer questions directly.',
    },
    {
      label: 'Structured data',
      matcher: /structured data|json-ld|webpage|article|faqpage|howto/i,
      detail: 'Schema markup helps answer engines understand page context.',
    },
    {
      label: 'Freshness signals',
      matcher: /freshness|dateModified|modified_time|<time datetime/i,
      detail: 'Freshness signals show the content remains relevant and maintained.',
    },
  ];

  return rows.map((check) => {
    const failed = issues.some((issue) => check.matcher.test(issue));
    return {
      ...check,
      status: failed ? 'fail' : 'pass',
      passLabel: failed ? 'Needs attention' : 'Passed',
    };
  });
}

function ScoreRing({ score, tone }: { score: number; tone: 'indigo' | 'teal' }) {
  const circumference = 2 * Math.PI * 17;
  const progress = Math.max(0, Math.min(100, score));

  return (
    <svg aria-label={`${score} out of 100`} role="img" viewBox="0 0 42 42" className="h-11 w-11 -rotate-90">
      <circle cx="21" cy="21" r="17" fill="none" stroke="#e9edf4" strokeWidth="4" />
      <circle
        cx="21"
        cy="21"
        r="17"
        fill="none"
        stroke={tone === 'indigo' ? '#6366f1' : '#14b8a6'}
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={`${(progress / 100) * circumference} ${circumference}`}
      />
    </svg>
  );
}

function RuleLabel({ ruleId }: { ruleId: string }) {
  const labels: Record<string, string> = {
    'seo.title_present': 'Page title',
    'seo.meta_description_present': 'Meta description',
    'seo.h1_present': 'H1 heading',
    'seo.images_alt': 'Image alt text',
    'seo.content_length': 'Content length',
  };
  return <>{labels[ruleId] ?? ruleId}</>;
}

function toNormalizedIssueList(items: unknown[]) {
  return items.map(toDisplayText).map((text) => text.trim()).filter(Boolean);
}

const criterionLabels: Record<AEOCriterionId, string> = {
  'aeo.heading_structure': 'Heading structure',
  'aeo.question_like_content': 'Question-like content',
  'aeo.content_depth': 'Content depth',
  'aeo.faq_signal': 'FAQ signal',
  'aeo.question_answer_structure': 'Question-answer structure',
  'aeo.structured_data': 'Structured data',
  'aeo.freshness': 'Freshness',
};

const aiStatusLabels: Record<AIStatus, string> = {
  not_configured: 'AI is not configured',
  generated: 'AI recommendations generated',
  failed: 'AI recommendations unavailable due to a provider failure',
  invalid_response: 'AI returned an invalid recommendation response',
};

const reportSections = [
  { id: 'seo-analysis', title: 'SEO analysis' },
  { id: 'aeo-analysis', title: 'AEO analysis' },
  { id: 'ai-recommendations', title: 'AI recommendations' },
  { id: 'correction-verification', title: 'Correction verification' },
];

function formatPercentage(value: number | null | undefined): string {
  return value === null || value === undefined ? 'Not produced' : `${value.toFixed(1)}%`;
}

function parseRecommendation(text: string) {
  const explanationPrefix = 'Explanation:\n';
  const recommendationMarker = '\n\nRecommendation:\n';
  const suggestedMarker = '\n\nSuggested:\n';

  if (!text.startsWith(explanationPrefix)) {
    return { explanation: null, recommendation: text, suggestedAction: null };
  }

  const recommendationIndex = text.indexOf(recommendationMarker, explanationPrefix.length);
  if (recommendationIndex < 0) {
    return { explanation: null, recommendation: text, suggestedAction: null };
  }

  const suggestedIndex = text.indexOf(
    suggestedMarker,
    recommendationIndex + recommendationMarker.length,
  );
  return {
    explanation: text.slice(explanationPrefix.length, recommendationIndex).trim(),
    recommendation: text
      .slice(
        recommendationIndex + recommendationMarker.length,
        suggestedIndex < 0 ? undefined : suggestedIndex,
      )
      .trim(),
    suggestedAction:
      suggestedIndex < 0
        ? null
        : text.slice(suggestedIndex + suggestedMarker.length).trim(),
  };
}

function getAIStatusLabel(status: AIStatus | null | undefined): string {
  return status ? aiStatusLabels[status] : 'AI status not returned';
}

function groupRecommendations(issues: string[], recommendations: string[]) {
  const issueKeys = issues.length > 0 ? issues : ['General recommendations'];

  const groups = new Map<string, RecommendationGroup>();
  issueKeys.forEach((issue) => {
    groups.set(issue, { issue, recommendations: [] });
  });

  recommendations.forEach((recommendation) => {
    const normalized = recommendation.trim();
    const match = issues.find((issue) =>
      normalized.toLowerCase().includes(issue.toLowerCase()) ||
      issue.toLowerCase().includes(normalized.toLowerCase().replace(/^fix:\s*/i, ''))
    );

    const key = match ?? 'General recommendations';
    const existing = groups.get(key) ?? { issue: key, recommendations: [] };
    existing.recommendations.push(normalized);
    groups.set(key, existing);
  });

  return Array.from(groups.values()).filter((group) => group.recommendations.length > 0 || group.issue === 'General recommendations');
}

export function HomePage() {
  const [url, setUrl] = useState('');
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [seoOpen, setSeoOpen] = useState(true);
  const [aeoOpen, setAeoOpen] = useState(true);
  const [recommendationsOpen, setRecommendationsOpen] = useState(true);

  const status: AnalysisStatus = loading ? 'loading' : error ? 'error' : analysis ? 'success' : 'ready';

  const statusText =
    status === 'loading'
      ? 'Analyzing...'
      : status === 'success'
        ? 'Analysis completed'
        : status === 'error'
          ? 'Analysis failed'
          : 'Ready to analyze';

  const issueItems = useMemo(() => {
    if (!analysis) {
      return [] as string[];
    }

    return toNormalizedIssueList(analysis.issues);
  }, [analysis]);

  const recommendationItems = useMemo(() => {
    if (!analysis) {
      return [] as string[];
    }

    return toNormalizedIssueList(analysis.recommendations);
  }, [analysis]);

  const recommendationGroups = useMemo(
    () => groupRecommendations(issueItems, recommendationItems),
    [issueItems, recommendationItems],
  );

  const issueDetails = useMemo<IssueDetail[]>(() => {
    if (!issueItems.length) {
      return [];
    }

    return issueItems.map((issue) => ({
      title: issue,
      priority: getPriorityForIssue(issue, analysis?.seo_score ?? 0),
      ...issueToGuidance(issue),
      status: 'fail',
    }));
  }, [analysis?.seo_score, issueItems]);

  const seoRuleCounts = useMemo(() => {
    const rules = analysis?.seo_rule_results ?? [];
    return [
      { name: 'Passed', value: rules.filter((rule) => rule.passed).length, color: '#14b8a6' },
      { name: 'Needs attention', value: rules.filter((rule) => !rule.passed).length, color: '#f87171' },
    ].filter((item) => item.value > 0);
  }, [analysis]);

  const aeoChartData = useMemo(
    () =>
      (analysis?.aeo_criteria ?? [])
        .filter((criterion) => criterion.state !== 'unavailable')
        .map((criterion) => ({
          name: criterionLabels[criterion.criterion_id],
          result: criterion.state === 'pass' ? 100 : 0,
          state: criterion.state,
        })),
    [analysis],
  );

  const priorityCounts = useMemo(
    () =>
      (['High', 'Medium', 'Low'] as const).map((priority) => ({
        name: priority,
        value: issueItems.filter((issue) => getPriorityForIssue(issue, analysis?.seo_score ?? 0) === priority).length,
      })),
    [analysis?.seo_score, issueItems],
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (loading) {
      return;
    }

    const trimmedUrl = url.trim();

    if (!trimmedUrl) {
      setError('Please enter a website URL.');
      return;
    }

    try {
      const parsedUrl = new URL(trimmedUrl);
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        throw new Error('Unsupported protocol');
      }
    } catch {
      setError('Please enter a valid HTTP or HTTPS URL.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await analyzeWebsite(trimmedUrl);
      setAnalysis(response);
    } catch {
      setError('Unable to complete analysis right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dashboard-page">
      <header id="dashboard" className="dashboard-heading">
        <div>
          <p className="dashboard-eyebrow">Search performance workspace</p>
          <h1 className="dashboard-title">Website overview</h1>
          <p className="dashboard-subtitle">
            Understand how your pages perform across search and answer engines.
          </p>
        </div>
        <span className={`status-pill status-${status}`}>
          <span />
          {statusText}
        </span>
      </header>

      <section id="website-analyzer" className="panel analyzer-panel">
        <div className="dashboard-eyebrow">Website analyzer</div>
        <h2 className="dashboard-title" style={{ fontSize: 'clamp(22px, 2.5vw, 28px)' }}>
          Turn a URL into actionable insights.
        </h2>
        <p className="dashboard-subtitle">
          Run an SEO and answer-engine analysis using your connected SiteInsight services.
        </p>

        <form className="analyzer-form" onSubmit={handleSubmit}>
          <label className="sr-only" htmlFor="website-url">Website URL</label>
          <div className="analyzer-input-wrap">
            <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="10.8" cy="10.8" r="6.8" />
              <path d="m16 16 4.5 4.5" />
            </svg>
            <input
              id="website-url"
              type="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="Enter a website URL, e.g. https://example.com"
              disabled={loading}
            />
          </div>
          <button type="submit" disabled={loading} className="primary-button">
            {loading ? (
              <>
                <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                Analyzing...
              </>
            ) : (
              <>
                <svg aria-hidden="true" viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 10h13M10 4l6 6-6 6" />
                </svg>
                Analyze Website
              </>
            )}
          </button>
        </form>

        {error ? <div role="alert" className="form-error">{error}</div> : null}
      </section>

        {status === 'ready' ? (
          <section className="panel panel-pad">
            <h2 className="panel-heading">Your report will appear here</h2>
            <p className="panel-description">Start with any publicly reachable HTTP or HTTPS website.</p>
            <div className="empty-state mt-4">
              SiteInsight will display the SEO and AEO scores, evidence-backed findings, and recommendations returned by the analysis service. No sample metrics are shown.
            </div>
          </section>
        ) : null}

        {!analysis ? (
          <section className="analysis-grid" aria-label="Report sections">
            {reportSections.map((section) => (
              <article key={section.id} id={section.id} className="panel panel-pad">
                <h2 className="panel-heading">{section.title}</h2>
                <p className="panel-description">
                  Run a website analysis to see the findings and evidence returned for this section.
                </p>
              </article>
            ))}
          </section>
        ) : null}

        {analysis ? (
          <>
            <section className="panel panel-pad">
              <SectionTitle title="Performance overview" description="Scores and issue count from the latest completed analysis." />

              <div className="kpi-grid mt-4">
                <article className="panel kpi-card">
                  <ScoreRing score={analysis.seo_score} tone="indigo" />
                  <div><p className="kpi-label">SEO score</p><p className="kpi-value">{analysis.seo_score}<span className="text-sm font-medium text-slate-400"> / 100</span></p><p className="kpi-hint">Search optimization</p></div>
                </article>
                <article className="panel kpi-card">
                  <ScoreRing score={analysis.aeo_score} tone="teal" />
                  <div><p className="kpi-label">AEO score</p><p className="kpi-value">{analysis.aeo_score}<span className="text-sm font-medium text-slate-400"> / 100</span></p><p className="kpi-hint">Answer engine readiness</p></div>
                </article>
                <article className="panel kpi-card">
                  <span className="kpi-icon kpi-icon-amber" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 9v4m0 4h.01" /><path d="M10.3 4.8 2.9 18a1.8 1.8 0 0 0 1.6 2.7h15a1.8 1.8 0 0 0 1.6-2.7L13.7 4.8a1.9 1.9 0 0 0-3.4 0Z" /></svg>
                  </span>
                  <div><p className="kpi-label">Total issues</p><p className="kpi-value">{issueItems.length}</p><p className="kpi-hint">Returned by this analysis</p></div>
                </article>
                <article className="panel kpi-card">
                  <span className="kpi-icon kpi-icon-teal" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6" /><circle cx="12" cy="12" r="9" /></svg>
                  </span>
                  <div><p className="kpi-label">Analysis status</p><p className="kpi-value text-base">{statusText}</p><p className="kpi-hint break-all">{analysis.url}</p></div>
                </article>
              </div>
            </section>

            <section className="chart-grid" aria-label="Analysis charts">
              <article className="panel panel-pad chart-panel">
                <h2 className="panel-heading">SEO vs AEO scores</h2>
                <p className="panel-description">Backend scores from this analysis, on a 0-100 scale.</p>
                <div className="chart-area">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={[{ name: 'SEO', score: analysis.seo_score }, { name: 'AEO', score: analysis.aeo_score }]} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 8 }}>
                      <CartesianGrid stroke="#eef0f5" horizontal={false} />
                      <XAxis type="number" domain={[0, 100]} tick={{ fill: '#8b95a5', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={42} tick={{ fill: '#667085', fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{ fill: '#f7f8fc' }} formatter={(value) => [`${value}/100`, 'Score']} />
                      <Bar dataKey="score" radius={[0, 6, 6, 0]} barSize={20}>
                        <Cell fill="#6366f1" />
                        <Cell fill="#14b8a6" />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </article>
              <article className="panel panel-pad chart-panel">
                <h2 className="panel-heading">SEO rule results</h2>
                <p className="panel-description">Distribution of structured SEO rules returned by the API.</p>
                {seoRuleCounts.length ? (
                  <div className="flex h-[190px] items-center justify-center gap-8">
                    <div className="h-full w-[52%]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={seoRuleCounts} dataKey="value" nameKey="name" innerRadius={49} outerRadius={68} paddingAngle={4} stroke="none">
                            {seoRuleCounts.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="grid gap-3">
                      {seoRuleCounts.map((entry) => (
                        <div key={entry.name} className="flex items-center gap-2 text-xs text-slate-600">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                          {entry.name}<strong className="ml-1 text-slate-800">{entry.value}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : <div className="chart-empty">Structured SEO rule results were not returned.</div>}
              </article>
              <article className="panel panel-pad chart-panel">
                <h2 className="panel-heading">AEO criterion performance</h2>
                <p className="panel-description">Binary pass/fail view of evaluated criteria. Unavailable criteria are omitted.</p>
                {aeoChartData.length ? (
                  <div className="chart-area">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={aeoChartData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                        <CartesianGrid stroke="#eef0f5" vertical={false} />
                        <XAxis dataKey="name" interval={0} angle={-24} textAnchor="end" height={57} tick={{ fill: '#788397', fontSize: 9 }} axisLine={false} tickLine={false} />
                        <YAxis domain={[0, 100]} hide />
                        <Tooltip formatter={(value) => [value === 100 ? 'Pass' : 'Fail', 'Criterion']} />
                        <Bar dataKey="result" radius={[5, 5, 0, 0]} barSize={24}>
                          {aeoChartData.map((item) => <Cell key={item.name} fill={item.state === 'pass' ? '#14b8a6' : '#f87171'} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : <div className="chart-empty">Evaluated AEO criteria were not returned.</div>}
              </article>
              <article className="panel panel-pad chart-panel">
                <h2 className="panel-heading">Issue priority distribution</h2>
                <p className="panel-description">Priority is estimated from issue text and SEO score; the API does not provide severity.</p>
                {issueItems.length ? (
                  <div className="chart-area">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={priorityCounts} margin={{ top: 10, right: 8, bottom: 0, left: -20 }}>
                        <CartesianGrid stroke="#eef0f5" vertical={false} />
                        <XAxis dataKey="name" tick={{ fill: '#788397', fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fill: '#9aa3b2', fontSize: 10 }} axisLine={false} tickLine={false} />
                        <Tooltip />
                        <Bar dataKey="value" name="Issues" radius={[5, 5, 0, 0]} barSize={32}>
                          <Cell fill="#ef6461" />
                          <Cell fill="#e9a23b" />
                          <Cell fill="#14b8a6" />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : <div className="chart-empty">No issues were returned for this analysis.</div>}
              </article>
            </section>

            <section id="priority-analysis" className="panel panel-pad">
              <SectionTitle
                title="Priority analysis"
                description="Issue grouping is estimated from issue text and SEO score; severity is not provided by the API."
              />
              <div className="priority-grid mt-4">
                {priorityCounts.map((priority) => {
                  const key = priority.name.toLowerCase();
                  const matchingIssues = issueDetails.filter((issue) => issue.priority === priority.name);
                  return (
                    <div key={priority.name} className={`priority-column priority-${key}`}>
                      <h3 className="text-xs font-semibold text-slate-700">
                        {priority.name} priority
                        <span className="priority-count">{priority.value}</span>
                      </h3>
                      <div className="mt-3 space-y-2">
                        {matchingIssues.map((issue) => (
                          <p key={issue.title} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs leading-5 text-slate-700">
                            {issue.title}
                          </p>
                        ))}
                        {priority.name === 'Low' && issueItems.length === 0 ? (
                          <p className="text-xs leading-5 text-slate-500">No issues were returned.</p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section id="seo-analysis" className="panel panel-pad">
              <button
                type="button"
                onClick={() => setSeoOpen((open) => !open)}
                className="section-toggle"
                aria-expanded={seoOpen}
              >
                <SectionTitle
                  title="SEO analysis"
                  description={`SEO score ${analysis.seo_score}/100 · ${analysis.seo_rule_results?.filter((rule) => rule.passed).length ?? 0} passed · ${analysis.seo_rule_results?.filter((rule) => !rule.passed).length ?? 0} failed`}
                />
                <span className="toggle-label">
                  {seoOpen ? 'Hide' : 'Show'}
                </span>
              </button>

              {seoOpen ? (
                <div className="mt-4 space-y-3">
                  {issueDetails.length > 0 ? (
                    issueDetails.map((issue) => (
                      <div key={issue.title} className="rule-card">
                        <div className="space-y-3">
                          <div>
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-sm font-semibold text-slate-900">{issue.title}</p>
                              <span className={`rule-status rule-status-${issue.status === 'pass' ? 'pass' : 'fail'}`}>{issue.priority}</span>
                            </div>
                          </div>

                          <div>
                            <p className="text-[10px] font-semibold tracking-[0.12em] text-slate-400 uppercase">Why it matters</p>
                            <p className="mt-1 text-sm leading-6 text-slate-700">{issue.whyItMatters}</p>
                          </div>

                          <div>
                            <p className="text-[10px] font-semibold tracking-[0.12em] text-slate-400 uppercase">How to fix</p>
                            <p className="mt-1 text-sm leading-6 text-slate-700">{issue.howToFix}</p>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
                      No SEO issues were returned for this page.
                    </div>
                  )}

                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-slate-900">Structured SEO rule results</h3>
                    {analysis.seo_rule_results?.length ? (
                      analysis.seo_rule_results.map((rule) => (
                        <article key={rule.rule_id} className="rule-card">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="text-sm font-semibold text-slate-900"><RuleLabel ruleId={rule.rule_id} /></h4>
                            <span className={`rule-status ${rule.passed ? 'rule-status-pass' : 'rule-status-fail'}`}>
                              {rule.passed ? 'Pass' : 'Fail'}
                            </span>
                          </div>
                          {rule.evidence.length > 0 ? (
                            <ul className="evidence-list">
                              {rule.evidence.map((evidence, index) => (
                                <li key={`${evidence.source}-${index}`} className="text-sm leading-6 text-slate-700">
                                  <span className="font-medium">{evidence.source}: </span>
                                  {evidence.observed}
                                  {evidence.expected ? ` Expected: ${evidence.expected}` : ''}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-2 text-sm text-slate-600">No evidence was returned for this rule.</p>
                          )}
                        </article>
                      ))
                    ) : (
                      <p className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-600">
                        Structured SEO rule results were not returned.
                      </p>
                    )}
                  </div>
                </div>
              ) : null}
            </section>

            <section id="aeo-analysis" className="panel panel-pad">
              <button
                type="button"
                onClick={() => setAeoOpen((open) => !open)}
                className="section-toggle"
                aria-expanded={aeoOpen}
              >
                <SectionTitle
                  title="AEO Analysis"
                  description="Coverage-aware criteria and measurements are shown separately from the legacy AEO score."
                />
                <span className="toggle-label">
                  {aeoOpen ? 'Hide' : 'Show'}
                </span>
              </button>

              {aeoOpen ? (
                <div className="mt-4 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <MetricCard
                      label="AEO readiness"
                      value={formatPercentage(analysis.aeo_readiness_score)}
                      helperText="Score across criteria that had usable evidence."
                      tone="teal"
                    />
                    <MetricCard
                      label="Evidence coverage"
                      value={formatPercentage(analysis.aeo_evidence_coverage)}
                      helperText="Share of the total criterion weight that was evaluated."
                      tone="emerald"
                    />
                    <MetricCard
                      label="Coverage-adjusted score"
                      value={formatPercentage(analysis.aeo_coverage_adjusted_score)}
                      helperText="Passed criterion weight divided by the full criterion weight."
                      tone="amber"
                    />
                    <MetricCard
                      label="Legacy AEO score"
                      value={`${analysis.aeo_score}/100`}
                      helperText="Existing AEO score; retained independently from the new measurements."
                      tone="teal"
                    />
                  </div>

                  {analysis.aeo_criteria?.length ? (
                    <div className="space-y-3">
                      {analysis.aeo_criteria.map((criterion, index) => (
                        <article key={`${criterion.criterion_id}-${index}`} className="rule-card">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-slate-900">
                              {criterionLabels[criterion.criterion_id]} <span className="font-normal text-slate-500">({criterion.weight} weight)</span>
                            </h3>
                            <span className={`rule-status rule-status-${criterion.state}`}>
                              {criterion.state}
                            </span>
                          </div>
                          {criterion.state === 'unavailable' ? (
                            <p className="mt-2 text-sm leading-6 text-slate-700">
                              {criterion.unavailable_reason ?? 'No unavailable reason was returned.'}
                            </p>
                          ) : criterion.evidence.length > 0 ? (
                            <ul className="evidence-list">
                              {criterion.evidence.map((evidence, evidenceIndex) => (
                                <li
                                  key={`${evidence.source}-${evidenceIndex}`}
                                  className="text-sm leading-6 text-slate-700"
                                >
                                  <span className="font-medium">{evidence.source}: </span>
                                  {evidence.observed}
                                  {evidence.expected ? ` Expected: ${evidence.expected}` : ''}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-2 text-sm text-slate-600">No evidence was returned.</p>
                          )}
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600">
                      Structured AEO criteria were not returned. Empty criteria do not mean every criterion passed.
                    </div>
                  )}

                  <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                    <h3 className="text-sm font-semibold text-slate-900">Legacy issue messages</h3>
                    {issueItems.length > 0 ? (
                      <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-slate-700">
                        {issueItems.map((issue, index) => <li key={`${issue}-${index}`}>{issue}</li>)}
                      </ul>
                    ) : (
                      <p className="mt-2 text-sm text-slate-600">No legacy issue messages were returned.</p>
                    )}
                  </div>
                </div>
              ) : null}
            </section>

            <section id="ai-recommendations" className="panel panel-pad">
              <button
                type="button"
                onClick={() => setRecommendationsOpen((open) => !open)}
                className="section-toggle"
                aria-expanded={recommendationsOpen}
              >
                <SectionTitle
                  title="AI Recommendations"
                  description="Recommendations returned by the API are grouped with their related issue where possible."
                />
                <span className="toggle-label">
                  {recommendationsOpen ? 'Hide' : 'Show'}
                </span>
              </button>

              {recommendationsOpen ? (
                <div className="mt-4 space-y-3">
                  <div className="analysis-notice">
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">AI availability</p>
                    <p className="mt-1 text-sm font-medium text-slate-800">
                      {getAIStatusLabel(analysis.ai_status)}
                    </p>
                  </div>

                  {recommendationGroups.length > 0 ? (
                    recommendationGroups.map((group) => (
                      <div key={group.issue} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                        {group.issue !== 'General recommendations' ? (
                          <>
                            <p className="text-[10px] font-semibold tracking-[0.2em] text-slate-500 uppercase">Related issue</p>
                            <p className="mt-2 text-base font-semibold text-slate-900">{group.issue}</p>
                          </>
                        ) : null}

                        <div className="mt-3 space-y-2">
                          {group.recommendations.map((recommendation, index) => {
                            const parsed = parseRecommendation(recommendation);
                            return (
                              <article key={`${group.issue}-${index}`} className="rule-card recommendation-card">
                                <div className="space-y-2.5">
                                  {parsed.explanation ? (
                                    <div>
                                      <p className="text-[10px] font-semibold tracking-[0.18em] text-slate-500 uppercase">AI explanation</p>
                                      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{parsed.explanation}</p>
                                    </div>
                                  ) : null}
                                  <div>
                                    <p className="text-[10px] font-semibold tracking-[0.18em] text-slate-500 uppercase">Recommendation</p>
                                    <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-slate-800">{parsed.recommendation}</p>
                                  </div>
                                  {parsed.suggestedAction ? (
                                    <div>
                                      <p className="text-[10px] font-semibold tracking-[0.12em] text-amber-700 uppercase">Suggested corrective action - not applied</p>
                                      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{parsed.suggestedAction}</p>
                                    </div>
                                  ) : null}
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600">
                      No AI recommendations were returned for the current result.
                    </div>
                  )}
                </div>
              ) : null}
            </section>

            <section id="correction-verification" className="panel panel-pad">
              <SectionTitle
                title="Correction verification"
                description="Each result is an independent in-memory simulation. No correction is applied to the live website."
              />
              <div className="simulated-notice mt-3">
                <span aria-hidden="true">i</span>
                Simulated preview only — no changes are made to the live website
              </div>
              <div className="mt-4 space-y-3">
                {analysis.correction_verifications?.length ? (
                  analysis.correction_verifications.map((verification, index) => (
                    <article
                      key={`${verification.target_rule_id}-${index}`}
                      className="rule-card"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900"><RuleLabel ruleId={verification.target_rule_id} /></h3>
                        <span className={`rule-status rule-status-${verification.status === 'verified' ? 'pass' : verification.status === 'rejected' ? 'fail' : 'unavailable'}`}>
                          {verification.status}
                        </span>
                      </div>
                      {verification.corrective_action ? (
                        <p className="mt-2 break-words text-sm leading-6 text-slate-700">
                          Proposed action: {verification.corrective_action.operation} — {verification.corrective_action.value}
                        </p>
                      ) : null}
                      <div className="mt-3 grid gap-2 sm:grid-cols-3">
                        <p className="rounded-lg bg-white p-3 text-sm text-slate-700">
                          Original SEO score: <span className="font-semibold">{verification.before_score}/100</span>
                        </p>
                        <p className="rounded-lg bg-white p-3 text-sm text-slate-700">
                          Simulated score: <span className="font-semibold">
                            {verification.simulated_after_score === null || verification.simulated_after_score === undefined
                              ? 'Not available'
                              : `${verification.simulated_after_score}/100`}
                          </span>
                        </p>
                        <p className="rounded-lg bg-white p-3 text-sm text-slate-700">
                          Target resolved: <span className="font-semibold">
                            {verification.target_resolved === null || verification.target_resolved === undefined
                              ? 'Not determined'
                              : verification.target_resolved
                                ? 'Yes'
                                : 'No'}
                          </span>
                        </p>
                      </div>
                      {verification.reason ? (
                        <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                          Reason: {verification.reason}
                        </p>
                      ) : null}
                      <div className="mt-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">Regressions</p>
                        {verification.regressions.length > 0 ? (
                          <ul className="mt-1 list-inside list-disc text-sm text-rose-800">
                            {verification.regressions.map((regression, regressionIndex) => (
                              <li key={`${regression}-${regressionIndex}`}>{regression}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-1 text-sm text-slate-700">None reported.</p>
                        )}
                      </div>
                    </article>
                  ))
                ) : (
                  <p className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-600">
                    No correction verification results were returned.
                  </p>
                )}
              </div>
            </section>

          </>
        ) : null}

        {status === 'loading' ? (
          <section className="panel panel-pad">
            <SectionTitle title="Analysis in progress" description="The dashboard is loading results from the backend API." />
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-sm text-teal-800">
              <span className="inline-flex h-3 w-3 animate-pulse rounded-full bg-teal-500" />
              {statusText}
            </div>
          </section>
        ) : null}

        {status === 'error' && !analysis ? (
          <section className="panel panel-pad">
            <SectionTitle title="Unable to complete the analysis" description="The request was rejected or the backend could not return a valid response." />
            <div className="mt-4 rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-sm leading-6 text-rose-700">
              Please check the URL format and try again. If the issue continues, the backend may be unavailable or the page may not be reachable.
            </div>
          </section>
        ) : null}
      <footer id="settings" className="site-footer">
        Settings and analysis endpoint are managed by the existing workspace configuration.
      </footer>
    </div>
  );
}