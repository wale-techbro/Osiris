"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  agentTraceEntrySchema,
  investigationResultSchema,
  type AgentTraceEntry,
} from "@/lib/agents/investigation";
import {
  intelligenceReportSchema,
  type IntelligenceReport,
} from "@/lib/agents/schemas";
import {
  marketSnapshotSchema,
  type MarketAsset,
  type MarketSnapshot,
} from "@/lib/market/provider";
import { detectMarketSignals } from "@/lib/market/signals";

type Section =
  | "overview"
  | "intelligence"
  | "watchlist"
  | "activity"
  | "history"
  | "settings";
type StoredReport = { report: IntelligenceReport; savedAt: string };
const HISTORY_KEY = "osiris:intelligence-history:v1";
const HISTORY_EVENT = "osiris:history-change";
const navigation: { id: Section; label: string; icon: string }[] = [
  { id: "overview", label: "Overview", icon: "◫" },
  { id: "intelligence", label: "Intelligence", icon: "⌁" },
  { id: "watchlist", label: "Watchlist", icon: "◎" },
  { id: "activity", label: "Agent activity", icon: "◈" },
  { id: "history", label: "Research history", icon: "◷" },
  { id: "settings", label: "Settings", icon: "⚙" },
];

const money = (value: number, digits = value >= 1 ? 2 : 6) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: digits,
  }).format(value);
const compactMoney = (value: number | null) =>
  value === null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        notation: "compact",
        maximumFractionDigits: 2,
      }).format(value);
const changeText = (value: number | null) =>
  value === null ? "—" : `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
function timeText(value?: string) {
  if (!value || Number.isNaN(Date.parse(value))) return "—";
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    day: "numeric",
    month: "short",
  }).format(new Date(value));
}

function readHistory(): StoredReport[] {
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(HISTORY_KEY) ?? "[]",
    );
    if (!Array.isArray(value)) return [];
    return value
      .filter(
        (entry): entry is StoredReport =>
          typeof entry === "object" &&
          entry !== null &&
          "savedAt" in entry &&
          "report" in entry &&
          intelligenceReportSchema.safeParse(entry.report).success,
      )
      .slice(0, 20);
  } catch {
    return [];
  }
}

function subscribeToHistory(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(HISTORY_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(HISTORY_EVENT, onChange);
  };
}

function getHistorySnapshot() {
  return JSON.stringify(readHistory());
}

function getServerHistorySnapshot() {
  return "[]";
}

async function requestMarketSnapshot() {
  const response = await fetch("/api/market", { cache: "no-store" });
  const payload: unknown = await response.json();
  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      "error" in payload &&
      typeof payload.error === "string"
        ? payload.error
        : "Market data is temporarily unavailable.";
    throw new Error(message);
  }
  const parsed = marketSnapshotSchema.safeParse(payload);
  if (!parsed.success)
    throw new Error(
      "The market provider returned data that did not pass validation.",
    );
  return parsed.data;
}

export default function Dashboard() {
  const [section, setSection] = useState<Section>("overview");
  const [market, setMarket] = useState<MarketSnapshot | null>(null);
  const [marketStatus, setMarketStatus] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [marketError, setMarketError] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [question, setQuestion] = useState(
    "What stands out in the latest 24-hour market data?",
  );
  const [investigating, setInvestigating] = useState(false);
  const [investigationError, setInvestigationError] = useState("");
  const [report, setReport] = useState<IntelligenceReport | null>(null);
  const historySnapshot = useSyncExternalStore(
    subscribeToHistory,
    getHistorySnapshot,
    getServerHistorySnapshot,
  );
  const history = useMemo(
    () => JSON.parse(historySnapshot) as StoredReport[],
    [historySnapshot],
  );
  const [trace, setTrace] = useState<AgentTraceEntry[]>([]);

  const loadMarket = useCallback(async () => {
    setMarketStatus("loading");
    setMarketError("");
    try {
      const snapshot = await requestMarketSnapshot();
      setMarket(snapshot);
      setSelectedId((current) =>
        snapshot.assets.some((asset) => asset.id === current)
          ? current
          : (snapshot.assets[0]?.id ?? ""),
      );
      setMarketStatus("ready");
    } catch (error) {
      setMarketStatus("error");
      setMarketError(
        error instanceof Error
          ? error.message
          : "Market data is temporarily unavailable.",
      );
    }
  }, []);

  useEffect(() => {
    let active = true;
    void requestMarketSnapshot()
      .then((snapshot) => {
        if (!active) return;
        setMarket(snapshot);
        setSelectedId((current) =>
          snapshot.assets.some((asset) => asset.id === current)
            ? current
            : (snapshot.assets[0]?.id ?? ""),
        );
        setMarketStatus("ready");
      })
      .catch((error: unknown) => {
        if (!active) return;
        setMarketStatus("error");
        setMarketError(
          error instanceof Error
            ? error.message
            : "Market data is temporarily unavailable.",
        );
      });
    return () => {
      active = false;
    };
  }, []);

  const assets = useMemo(() => market?.assets ?? [], [market]);
  const signals = useMemo(() => detectMarketSignals(assets), [assets]);
  const selectedAsset =
    assets.find((asset) => asset.id === selectedId) ?? assets[0];
  const pageTitle =
    navigation.find((item) => item.id === section)?.label ?? "Overview";
  const lastUpdated = assets.reduce(
    (latest, asset) => (asset.observedAt > latest ? asset.observedAt : latest),
    "",
  );

  const runInvestigation = async (asset?: MarketAsset) => {
    const target = asset ?? selectedAsset;
    if (!target) return;
    setSection("intelligence");
    setInvestigating(true);
    setInvestigationError("");
    setReport(null);
    setTrace([]);
    try {
      const response = await fetch("/api/investigations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId: target.id,
          subject: `${target.name} (${target.symbol})`,
          question,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        if (
          typeof payload === "object" &&
          payload !== null &&
          "trace" in payload
        ) {
          const parsedTrace = agentTraceEntrySchema
            .array()
            .safeParse(payload.trace);
          if (parsedTrace.success) setTrace(parsedTrace.data);
        }
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "The investigation could not be completed.";
        throw new Error(message);
      }
      const result = investigationResultSchema.parse(payload);
      setReport(result.report);
      setTrace(result.trace);
      const next = [
        { report: result.report, savedAt: new Date().toISOString() },
        ...history.filter((entry) => entry.report.id !== result.report.id),
      ].slice(0, 20);
      try {
        window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event(HISTORY_EVENT));
      } catch {
        setInvestigationError(
          "Report generated, but browser storage is unavailable; it will not persist after this session.",
        );
      }
    } catch (error) {
      setInvestigationError(
        error instanceof Error
          ? error.message
          : "The investigation could not be completed.",
      );
    } finally {
      setInvestigating(false);
    }
  };

  const clearHistory = () => {
    window.localStorage.removeItem(HISTORY_KEY);
    window.dispatchEvent(new Event(HISTORY_EVENT));
  };

  return (
    <main className="shell">
      <aside className="sidebar">
        <button
          className="brand"
          onClick={() => setSection("overview")}
          aria-label="Osiris home"
          type="button"
        >
          <span className="brand-mark">O</span>
          <span>
            <strong>OSIRIS</strong>
            <small>THE MARKET EYE</small>
          </span>
        </button>
        <div className="workspace-label">INTELLIGENCE DESK</div>
        <nav aria-label="Main navigation">
          {navigation.map((item) => (
            <button
              className={section === item.id ? "nav-link active" : "nav-link"}
              key={item.id}
              onClick={() => setSection(item.id)}
              type="button"
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span
            className={
              marketStatus === "ready" ? "status-dot good" : "status-dot"
            }
          />
          {marketStatus === "ready"
            ? "Market feed connected"
            : marketStatus === "loading"
              ? "Connecting to market feed"
              : "Market feed unavailable"}
          <small>
            {market
              ? `Updated ${timeText(lastUpdated)}`
              : "CoinPaprika · public API"}
          </small>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> {pageTitle}
          </div>
          <div className="topbar-right">
            <span
              className={
                marketStatus === "ready"
                  ? "market-status connected"
                  : "market-status"
              }
            >
              <i />
              {marketStatus === "ready"
                ? "LIVE MARKET DATA"
                : marketStatus === "loading"
                  ? "UPDATING"
                  : "FEED ISSUE"}
            </span>
            <div className="avatar">OS</div>
          </div>
        </header>
        <div className="content">
          {section === "overview" && (
            <>
              <div className="page-heading">
                <div>
                  <p className="eyebrow">
                    MARKET INTELLIGENCE <span>·</span> CRYPTO / USD
                  </p>
                  <h1>Market overview</h1>
                  <p className="subheading">
                    A sourced read on what is moving, and why.
                  </p>
                </div>
                <button
                  className="button-primary"
                  disabled={!selectedAsset || investigating}
                  onClick={() => void runInvestigation()}
                  type="button"
                >
                  ＋ New investigation
                </button>
              </div>
              {marketStatus === "loading" && (
                <div className="notice" role="status">
                  <span className="loader" />
                  <div>
                    <strong>Loading current market snapshot</strong>
                    <p>
                      Fetching a provider response. Values appear only after
                      validation.
                    </p>
                  </div>
                </div>
              )}
              {marketStatus === "error" && (
                <MarketState
                  error={marketError}
                  retry={() => void loadMarket()}
                />
              )}
              {marketStatus === "ready" && market && (
                <>
                  <div className="notice">
                    <span className="notice-icon">i</span>
                    <div>
                      <strong>Live aggregate market snapshot</strong>
                      <p>
                        Five-minute server cache. Each asset shows its provider
                        timestamp; movements are descriptive, not predictive.
                      </p>
                    </div>
                    <span className="notice-tag">
                      {signals.length} SIGNAL{signals.length === 1 ? "" : "S"}
                    </span>
                  </div>
                  <section className="metric-grid" aria-label="Market summary">
                    <Metric
                      label="Assets tracked"
                      value={String(assets.length)}
                      foot="Top ranked provider assets"
                    />
                    <Metric
                      label="Movement signals"
                      value={String(signals.length)}
                      foot="Deterministic rules · see thresholds"
                    />
                    <Metric
                      label="Research reports"
                      value={String(history.length)}
                      foot="Saved in this browser only"
                    />
                    <Metric
                      label="Latest observation"
                      value={timeText(lastUpdated)}
                      foot="Provider timestamp"
                    />
                  </section>
                  <div className="lower-grid">
                    <section className="panel market-panel">
                      <div className="panel-heading">
                        <div>
                          <h2>Market watch</h2>
                          <p>Ranked assets with attributed data</p>
                        </div>
                        <button
                          className="text-button"
                          onClick={() => void loadMarket()}
                          type="button"
                        >
                          Refresh ↻
                        </button>
                      </div>
                      <AssetTable
                        assets={assets.slice(0, 12)}
                        selectedId={selectedId}
                        onSelect={(asset) => {
                          setSelectedId(asset.id);
                          setSection("watchlist");
                        }}
                      />
                    </section>
                    <section className="panel signals-panel">
                      <div className="panel-heading">
                        <div>
                          <h2>Signals to review</h2>
                          <p>24h move ≥ 5% or volume shift ≥ 50%</p>
                        </div>
                        <span className="signal-count">{signals.length}</span>
                      </div>
                      {signals.length ? (
                        <div className="signal-list">
                          {signals.slice(0, 8).map((signal) => (
                            <button
                              className="signal-row"
                              key={signal.id}
                              onClick={() => {
                                setSelectedId(signal.assetId);
                                void runInvestigation(
                                  assets.find(
                                    (asset) => asset.id === signal.assetId,
                                  ),
                                );
                              }}
                              type="button"
                            >
                              <span
                                className={
                                  signal.direction === "up"
                                    ? "signal-arrow positive"
                                    : "signal-arrow negative"
                                }
                              >
                                {signal.direction === "up" ? "↗" : "↘"}
                              </span>
                              <span className="signal-copy">
                                <strong>{signal.title}</strong>
                                <small>
                                  {signal.measuredValue > 0 ? "+" : ""}
                                  {signal.measuredValue.toFixed(2)}
                                  {signal.unit} · {timeText(signal.observedAt)}
                                </small>
                              </span>
                              <span className="signal-chevron">›</span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="empty-signals">
                          <span className="signal-glyph">⌖</span>
                          <strong>No movements crossed the rules</strong>
                          <p>
                            No provider observations met these thresholds; this
                            does not mean market risk is absent.
                          </p>
                        </div>
                      )}
                    </section>
                  </div>
                  <section className="panel activity-chart-panel">
                    <div className="panel-heading">
                      <div>
                        <h2>24-hour price moves</h2>
                        <p>
                          Provider-reported percentage change · top 12 ranked
                          assets
                        </p>
                      </div>
                    </div>
                    <ChangeChart assets={assets.slice(0, 12)} />
                  </section>
                </>
              )}
            </>
          )}

          {section === "watchlist" && (
            <>
              <Heading
                eyebrow="ASSETS · USD"
                title="Watchlist"
                subtitle="Select an asset to inspect its current provider snapshot."
              />
              {marketStatus === "ready" && selectedAsset ? (
                <div className="panel market-panel">
                  <AssetTable
                    assets={assets.slice(0, 30)}
                    selectedId={selectedId}
                    onSelect={(asset) => setSelectedId(asset.id)}
                  />
                  <div className="watchlist-action">
                    <div>
                      <strong>
                        {selectedAsset.name} · {selectedAsset.symbol}
                      </strong>
                      <small>
                        Latest observation {timeText(selectedAsset.observedAt)}
                      </small>
                    </div>
                    <button
                      className="button-primary"
                      disabled={investigating}
                      onClick={() => void runInvestigation()}
                      type="button"
                    >
                      Investigate selected asset →
                    </button>
                  </div>
                </div>
              ) : (
                <MarketState
                  error={marketError}
                  retry={() => void loadMarket()}
                />
              )}
            </>
          )}

          {section === "intelligence" && (
            <>
              <Heading
                eyebrow="EVIDENCE · RISK · CONTEXT"
                title="Intelligence brief"
                subtitle="Run a deterministic investigation against current provider data."
              />
              {marketStatus === "ready" && selectedAsset && (
                <div className="investigation-controls">
                  <label htmlFor="asset-select">
                    Asset
                    <select
                      id="asset-select"
                      value={selectedId}
                      onChange={(event) => setSelectedId(event.target.value)}
                    >
                      {assets.map((asset) => (
                        <option key={asset.id} value={asset.id}>
                          {asset.name} · {asset.symbol}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label htmlFor="research-question">
                    Investigation question
                    <input
                      id="research-question"
                      maxLength={2000}
                      value={question}
                      onChange={(event) => setQuestion(event.target.value)}
                    />
                  </label>
                  <button
                    className="button-primary"
                    disabled={investigating || !question.trim()}
                    onClick={() => void runInvestigation()}
                    type="button"
                  >
                    {investigating ? (
                      <>
                        <span className="loader small" /> Running agent stages…
                      </>
                    ) : (
                      "Run intelligence review →"
                    )}
                  </button>
                </div>
              )}
              {investigationError && (
                <div className="notice error-notice" role="alert">
                  <span className="notice-icon">!</span>
                  <div>
                    <strong>Investigation issue</strong>
                    <p>{investigationError}</p>
                  </div>
                </div>
              )}
              {!report && !investigating && (
                <div className="panel report-placeholder">
                  <span className="chart-icon">⌁</span>
                  <strong>No report selected</strong>
                  <p>
                    Choose a current asset and investigate. Reports include
                    source records, data gaps, and risks.
                  </p>
                </div>
              )}
              {investigating && (
                <div className="panel working-panel">
                  <span className="loader" />
                  <strong>Running the specialist workflow</strong>
                  <p>
                    Market Scout → Research → Risk Analyst → Intelligence
                    Synthesis. The execution trace is returned by completed
                    server-side stages.
                  </p>
                </div>
              )}
              {trace.length > 0 && <TraceList trace={trace} />}
              {report && <ReportView report={report} />}
            </>
          )}

          {section === "activity" && (
            <>
              <Heading
                eyebrow="OBSERVABILITY"
                title="Agent activity"
                subtitle="Only actual deterministic stage execution is recorded."
              />
              {trace.length ? (
                <TraceList trace={trace} />
              ) : (
                <div className="panel report-placeholder">
                  <span className="signal-glyph">◈</span>
                  <strong>No investigation has run in this session</strong>
                  <p>
                    Run one to see actual completed or failed roles, timestamps,
                    and output summaries.
                  </p>
                  <button
                    className="button-outline"
                    onClick={() => setSection("intelligence")}
                    type="button"
                  >
                    Open investigations
                  </button>
                </div>
              )}
              <AgentRoster />
            </>
          )}

          {section === "history" && (
            <>
              <Heading
                eyebrow="LOCAL RESEARCH"
                title="Research history"
                subtitle="Reports are stored only in this browser. They are not synced or backed up."
              />
              {history.length ? (
                <div className="history-list">
                  {history.map((entry) => (
                    <button
                      className="history-row"
                      key={entry.report.id}
                      onClick={() => {
                        setReport(entry.report);
                        setSection("intelligence");
                      }}
                      type="button"
                    >
                      <span className="history-icon">⌁</span>
                      <span className="history-copy">
                        <strong>{entry.report.signalTitle}</strong>
                        <small>
                          {entry.report.subject} · {entry.report.status} ·{" "}
                          {timeText(entry.savedAt)}
                        </small>
                      </span>
                      <span className="signal-chevron">›</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="panel report-placeholder">
                  <strong>No saved research reports</strong>
                  <p>
                    Completed reports are saved locally in this browser only.
                  </p>
                  <button
                    className="button-outline"
                    onClick={() => setSection("intelligence")}
                    type="button"
                  >
                    Start an investigation
                  </button>
                </div>
              )}
            </>
          )}

          {section === "settings" && (
            <>
              <Heading
                eyebrow="DATA & PRIVACY"
                title="Settings"
                subtitle="Prototype configuration and storage boundaries."
              />
              <div className="settings-grid">
                <Setting
                  number="01"
                  title="Market data provider"
                  body="CoinPaprika public API · USD quotes · server-side five-minute cache and schema validation."
                  status={marketStatus.toUpperCase()}
                  href="https://coinpaprika.com/"
                  link="Provider methodology ↗"
                />
                <div className="panel setting-card">
                  <span className="setting-index">02</span>
                  <h2>Persistence</h2>
                  <p>
                    History is stored in browser local storage on this device.
                    No account or database connection is configured.
                  </p>
                  <span className="setting-status">
                    BROWSER ONLY · {history.length} REPORT
                    {history.length === 1 ? "" : "S"}
                  </span>
                  <button
                    className="button-outline"
                    disabled={!history.length}
                    onClick={clearHistory}
                    type="button"
                  >
                    Clear local history
                  </button>
                </div>
                <Setting
                  number="03"
                  title="Analysis mode"
                  body="Deterministic thresholds and risk rules. No LLM, prediction model, trade tool, or automatic execution is active."
                  status="READ-ONLY · NO TRADING"
                  href="https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md"
                  link="Open Agentic Web requirements ↗"
                />
              </div>
            </>
          )}

          <footer className="footer">
            <a href="https://coinpaprika.com/" target="_blank" rel="noreferrer">
              Powered by CoinPaprika
            </a>
            <span>
              Evidence first <b>·</b> Read-only by design <b>·</b> Not financial
              advice
            </span>
          </footer>
        </div>
      </section>
    </main>
  );
}

function Heading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="subheading">{subtitle}</p>
      </div>
    </div>
  );
}
function Metric({
  label,
  value,
  foot,
}: {
  label: string;
  value: string;
  foot: string;
}) {
  return (
    <article className="metric-card">
      <div className="metric-title">{label}</div>
      <div className="metric-value">{value}</div>
      <div className="metric-foot">{foot}</div>
    </article>
  );
}
function AssetTable({
  assets,
  selectedId,
  onSelect,
}: {
  assets: MarketAsset[];
  selectedId: string;
  onSelect: (asset: MarketAsset) => void;
}) {
  return (
    <div className="table-wrap">
      <table className="asset-table">
        <thead>
          <tr>
            <th>ASSET</th>
            <th>PRICE · USD</th>
            <th>24H</th>
            <th>MARKET CAP</th>
            <th>VOLUME · 24H</th>
            <th>OBSERVED</th>
          </tr>
        </thead>
        <tbody>
          {assets.map((asset) => (
            <tr
              className={selectedId === asset.id ? "selected" : ""}
              key={asset.id}
              onClick={() => onSelect(asset)}
            >
              <td>
                <span className="rank">{asset.rank}</span>
                <span className="asset-name">
                  <strong>{asset.name}</strong>
                  <small>{asset.symbol}</small>
                </span>
              </td>
              <td className="numeric">{money(asset.priceUsd)}</td>
              <td
                className={`numeric ${asset.change24hPercent === null ? "" : asset.change24hPercent >= 0 ? "positive" : "negative"}`}
              >
                {changeText(asset.change24hPercent)}
              </td>
              <td className="numeric muted">
                {compactMoney(asset.marketCapUsd)}
              </td>
              <td className="numeric muted">
                {compactMoney(asset.volume24hUsd)}
              </td>
              <td className="numeric observed">{timeText(asset.observedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {assets.length === 0 && (
        <div className="table-empty">
          No validated market assets are available.
        </div>
      )}
    </div>
  );
}
function ChangeChart({ assets }: { assets: MarketAsset[] }) {
  return (
    <div className="change-chart">
      {assets.map((asset) => (
        <div className="change-line" key={asset.id}>
          <span className="change-label">{asset.symbol}</span>
          <div className="change-track">
            <div
              className={
                asset.change24hPercent === null
                  ? "change-fill unavailable"
                  : asset.change24hPercent >= 0
                    ? "change-fill positive-fill"
                    : "change-fill negative-fill"
              }
              style={{
                width: `${Math.min(Math.abs(asset.change24hPercent ?? 0) * 4, 100)}%`,
              }}
            />
          </div>
          <span
            className={`change-value ${asset.change24hPercent === null ? "muted" : asset.change24hPercent >= 0 ? "positive" : "negative"}`}
          >
            {changeText(asset.change24hPercent)}
          </span>
        </div>
      ))}
    </div>
  );
}
function MarketState({ error, retry }: { error: string; retry: () => void }) {
  return (
    <div className="panel report-placeholder">
      <span className="chart-icon">⌁</span>
      <strong>Market data unavailable</strong>
      <p>
        {error ||
          "Waiting for a validated provider response. No sample values are displayed."}
      </p>
      <button className="button-outline" onClick={retry} type="button">
        Retry provider request
      </button>
    </div>
  );
}
function TraceList({ trace }: { trace: AgentTraceEntry[] }) {
  const labels: Record<AgentTraceEntry["role"], string> = {
    market_scout: "Market Scout",
    research: "Research Agent",
    risk_analyst: "Risk Analyst",
    intelligence_synthesis: "Intelligence Synthesis",
  };
  return (
    <section className="panel trace-panel">
      <div className="panel-heading">
        <div>
          <h2>Execution trace</h2>
          <p>Stages returned by the investigation API</p>
        </div>
      </div>
      <div className="trace-list">
        {trace.map((entry, index) => (
          <div className="trace-row" key={`${entry.role}-${entry.startedAt}`}>
            <span
              className={
                entry.status === "completed"
                  ? "trace-index done"
                  : "trace-index failed"
              }
            >
              {entry.status === "completed" ? "✓" : "!"}
            </span>
            <div className="trace-copy">
              <strong>
                {String(index + 1).padStart(2, "0")} · {labels[entry.role]}
              </strong>
              <p>{entry.summary}</p>
            </div>
            <time>{timeText(entry.completedAt)}</time>
          </div>
        ))}
      </div>
    </section>
  );
}
function ReportView({ report }: { report: IntelligenceReport }) {
  return (
    <article className="report-view">
      <div className="report-topline">
        <span className={`report-status ${report.status}`}>
          {report.status === "complete"
            ? "COMPLETE · PROVIDER SOURCES CHECKED"
            : "PARTIAL · EVIDENCE GAP"}
        </span>
        <span className="report-time">
          Generated {timeText(report.generatedAt)}
        </span>
      </div>
      <div className="report-title-block">
        <p className="eyebrow">{report.market}</p>
        <h2>{report.signalTitle}</h2>
        <p>
          {report.subject} <span>·</span> {report.summary}
        </p>
      </div>
      <div className="report-confidence">
        <div>
          <span className="metric-title">EVIDENCE COMPLETENESS</span>
          <strong>
            {Math.round(report.confidence * 100)}
            <small>%</small>
          </strong>
        </div>
        <p>{report.confidenceRationale}</p>
      </div>
      <div className="report-section">
        <h3>Observed event</h3>
        <p>{report.observedEvent}</p>
      </div>
      <div className="report-columns">
        <div className="report-section">
          <h3>Findings</h3>
          <ul>
            {report.findings.map((item, index) => (
              <li key={`${index}-${item}`}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="report-section">
          <h3>Risk assessment</h3>
          {report.risks.length ? (
            <ul>
              {report.risks.map((risk, index) => (
                <li key={`${risk.category}-${index}`}>
                  <span className={`severity ${risk.severity}`}>
                    {risk.severity}
                  </span>
                  <strong>{risk.category.replaceAll("_", " ")}</strong> —{" "}
                  {risk.explanation}
                </li>
              ))}
            </ul>
          ) : (
            <p>
              No risk flags were returned; this does not imply absence of risk.
            </p>
          )}
        </div>
      </div>
      <div className="report-section">
        <h3>
          Evidence & sources{" "}
          <span className="evidence-count">{report.evidence.length}</span>
        </h3>
        <div className="evidence-list">
          {report.evidence.map((item) => (
            <div className="evidence-item" key={item.id}>
              <span className="evidence-marker" />
              <div>
                <strong>{item.claim}</strong>
                <small>
                  {item.sourceName} · observed {timeText(item.observedAt)}
                  {item.publishedAt
                    ? ` · published ${timeText(item.publishedAt)}`
                    : ""}
                </small>
              </div>
              <a
                href={item.sourceUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open source ${item.sourceName}`}
              >
                ↗
              </a>
            </div>
          ))}
        </div>
      </div>
      {report.limitations.length > 0 && (
        <div className="report-section limitations">
          <h3>Limitations and unresolved checks</h3>
          <ul>
            {report.limitations.map((item, index) => (
              <li key={`${index}-${item}`}>{item}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="report-disclaimer">
        Informational market intelligence only. Not a forecast, recommendation,
        or financial advice.
      </p>
    </article>
  );
}
function AgentRoster() {
  const agents = [
    [
      "01",
      "Market Scout",
      "Thresholds on provider-reported 24-hour price and volume changes.",
    ],
    [
      "02",
      "Research Agent",
      "Queries CoinPaprika's coin events endpoint; marks unavailable or empty results as limitations.",
    ],
    [
      "03",
      "Risk Analyst",
      "Checks price movement, market-cap context, timestamp freshness, and deterministic-model limits.",
    ],
    [
      "04",
      "Intelligence Synthesis",
      "Builds and validates the sourced report without adding unsupported claims.",
    ],
  ];
  return (
    <section className="panel agent-roster">
      <div className="panel-heading">
        <div>
          <h2>Specialist responsibilities</h2>
          <p>Deterministic adapters · no LLM execution claimed</p>
        </div>
      </div>
      {agents.map(([number, name, description]) => (
        <div className="agent-roster-row" key={number}>
          <span>{number}</span>
          <div>
            <strong>{name}</strong>
            <small>{description}</small>
          </div>
          <i>READY</i>
        </div>
      ))}
    </section>
  );
}
function Setting({
  number,
  title,
  body,
  status,
  href,
  link,
}: {
  number: string;
  title: string;
  body: string;
  status: string;
  href: string;
  link: string;
}) {
  return (
    <div className="panel setting-card">
      <span className="setting-index">{number}</span>
      <h2>{title}</h2>
      <p>{body}</p>
      <span className="setting-status">{status}</span>
      <a href={href} target="_blank" rel="noreferrer">
        {link}
      </a>
    </div>
  );
}
