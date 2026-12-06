const sections = ["Overview", "Intelligence", "Watchlists", "Agent network"];

export default function DashboardPage() {
  return (
    <main className="shell">
      <aside className="sidebar">
        <a className="brand" href="#overview" aria-label="Osiris home">
          <span className="brand-mark">O</span>
          <span>
            <strong>OSIRIS</strong>
            <small>THE MARKET EYE</small>
          </span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          {sections.map((section, index) => (
            <a
              className={index === 0 ? "nav-link active" : "nav-link"}
              href="#overview"
              key={section}
            >
              <span className="nav-icon">{["◫", "⌁", "◎", "◈"][index]}</span>
              {section}
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="status-dot" /> System ready
          <small>Data connections not configured</small>
        </div>
      </aside>

      <section className="main-panel" id="overview">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> Overview
          </div>
          <div className="topbar-right">
            <span className="market-status">
              <i /> No market feed
            </span>
            <div className="avatar">OW</div>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">
                MARKET INTELLIGENCE <span>·</span> WORKSPACE
              </p>
              <h1>Market overview</h1>
              <p className="subheading">
                A clear view of what is moving, and why.
              </p>
            </div>
            <button className="button-muted" type="button" disabled>
              ＋ New investigation
            </button>
          </div>

          <div className="notice" role="status">
            <span className="notice-icon">i</span>
            <div>
              <strong>Market data is not connected yet</strong>
              <p>
                Connect a provider to populate live prices, signals, and
                research. Osiris will not display sample values as market data.
              </p>
            </div>
            <span className="notice-tag">SETUP REQUIRED</span>
          </div>

          <section className="metric-grid" aria-label="Market summary">
            {[
              "Assets monitored",
              "Signals today",
              "Research briefs",
              "Network status",
            ].map((label, index) => (
              <article className="metric-card" key={label}>
                <div className="metric-title">{label}</div>
                <div className="metric-value">
                  {index === 3 ? (
                    <span className="status-text">Standby</span>
                  ) : (
                    "—"
                  )}
                </div>
                <div className="metric-foot">
                  {index === 3
                    ? "No agents configured"
                    : "Awaiting data connection"}
                </div>
              </article>
            ))}
          </section>

          <section className="lower-grid">
            <article className="panel chart-panel">
              <div className="panel-heading">
                <div>
                  <h2>Market activity</h2>
                  <p>Price movement across monitored assets</p>
                </div>
                <span className="range-pill">
                  1D <span>⌄</span>
                </span>
              </div>
              <div className="empty-chart">
                <div className="chart-grid-lines">
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
                <div className="chart-empty-content">
                  <span className="chart-icon">⌁</span>
                  <strong>Waiting for a market connection</strong>
                  <p>
                    Price history will appear here when a provider is
                    configured.
                  </p>
                </div>
                <div className="chart-axis">
                  <span>00:00</span>
                  <span>06:00</span>
                  <span>12:00</span>
                  <span>18:00</span>
                  <span>NOW</span>
                </div>
              </div>
            </article>
            <article className="panel signals-panel">
              <div className="panel-heading">
                <div>
                  <h2>Latest signals</h2>
                  <p>Unusual movements worth a closer look</p>
                </div>
                <span className="signal-count">0</span>
              </div>
              <div className="empty-signals">
                <span className="signal-glyph">⌖</span>
                <strong>No signals to review</strong>
                <p>
                  Signals will be detected from connected market data and shown
                  with their supporting evidence.
                </p>
              </div>
            </article>
          </section>

          <footer className="footer">
            <span>OSIRIS INTELLIGENCE NETWORK</span>
            <span>
              Evidence first <b>·</b> Read-only by design
            </span>
          </footer>
        </div>
      </section>
    </main>
  );
}
