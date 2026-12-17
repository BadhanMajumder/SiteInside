import { Link, Outlet } from 'react-router-dom';

const navigation = [
  { label: 'Dashboard', target: '#dashboard', icon: 'grid' },
  { label: 'Website Analyzer', target: '#website-analyzer', icon: 'search' },
  { label: 'SEO Analysis', target: '#seo-analysis', icon: 'chart' },
  { label: 'AEO Analysis', target: '#aeo-analysis', icon: 'sparkles' },
  { label: 'AI Recommendations', target: '#ai-recommendations', icon: 'bulb' },
  { label: 'Correction Verification', target: '#correction-verification', icon: 'check' },
  { label: 'Settings', target: '#settings', icon: 'settings' },
];

function NavigationIcon({ name }: { name: string }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    strokeWidth: 1.7,
  };

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" {...common}>
      {name === 'grid' ? <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></> : null}
      {name === 'search' ? <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></> : null}
      {name === 'chart' ? <><path d="M4 19.5h16" /><path d="M7 16V10" /><path d="M12 16V5" /><path d="M17 16v-4" /></> : null}
      {name === 'sparkles' ? <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" /></> : null}
      {name === 'bulb' ? <><path d="M9 18h6" /><path d="M10 21h4" /><path d="M8.2 14.5A7 7 0 1 1 15.8 14.5c-1 .8-1.5 1.7-1.7 2.5h-4.2c-.2-.8-.7-1.7-1.7-2.5Z" /></> : null}
      {name === 'check' ? <><path d="M12 3 19 6v5c0 4.5-3 7.7-7 10-4-2.3-7-5.5-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></> : null}
      {name === 'settings' ? <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.1.9-1.5 2.6-1.4-.6a7.8 7.8 0 0 1-1.6.9l-.2 1.5h-3l-.2-1.5a7.8 7.8 0 0 1-1.6-.9l-1.4.6-1.5-2.6 1.1-.9a7.6 7.6 0 0 1 0-1.8l-1.1-.9 1.5-2.6 1.4.6a7.8 7.8 0 0 1 1.6-.9l.2-1.5h3l.2 1.5a7.8 7.8 0 0 1 1.6.9l1.4-.6 1.5 2.6-1.1.9a7.6 7.6 0 0 1-.1 1.7Z" transform="translate(-1 -1)" /></> : null}
    </svg>
  );
}

export function RootLayout() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link to="/" className="brand-lockup" aria-label="SiteInsight dashboard">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none">
              <path d="M5 22.5 12.2 15l4.3 4.3L27 8.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M19.5 8.5H27V16" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="brand-name">Site<span>Insight</span></span>
        </Link>

        <div className="sidebar-label">Workspace</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navigation.map((item, index) => (
            <a
              key={item.label}
              href={item.target}
              className={`sidebar-link${index === 0 ? ' sidebar-link-active' : ''}`}
            >
              <NavigationIcon name={item.icon} />
              <span>{item.label}</span>
            </a>
          ))}
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-help">
          <div className="help-indicator"><span /></div>
          <div>
            <p className="text-sm font-semibold text-white">Analysis workspace</p>
            <p className="mt-1 text-xs leading-5 text-slate-400">SEO &amp; answer engine insights</p>
          </div>
        </div>
        <div className="sidebar-footer">SiteInsight</div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>Dashboard</strong>
          </div>
          <div className="topbar-meta">
            <span className="topbar-status"><span /> Analysis workspace</span>
            <span className="topbar-avatar" aria-label="SiteInsight">S</span>
          </div>
        </header>
        <main className="workspace-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
