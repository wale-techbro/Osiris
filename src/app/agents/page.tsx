"use client";

import Link from "next/link";
import { useState } from "react";
import {
  callPeerCapability,
  discoverPeer,
  listPeerCapabilities,
  type DiscoveredPeer,
} from "@/lib/agentic-web/client";

const officialNetwork =
  "https://osiris-lac.vercel.app/osiris_market_intelligence";

export default function AgentDiscoveryPage() {
  const [networkUrl, setNetworkUrl] = useState(officialNetwork);
  const [assetId, setAssetId] = useState("btc-bitcoin");
  const [subject, setSubject] = useState("Bitcoin (BTC)");
  const [question, setQuestion] = useState(
    "Assess the current market conditions, evidence, and risks.",
  );
  const [peer, setPeer] = useState<DiscoveredPeer | null>(null);
  const [capabilities, setCapabilities] = useState<
    Array<{ name: string; description?: string }>
  >([]);
  const [result, setResult] = useState<unknown>(null);
  const [status, setStatus] = useState(
    "Enter a published network URL to discover its capabilities.",
  );
  const [busy, setBusy] = useState(false);

  const consent = (origin: string, purpose: string) =>
    window.confirm(
      `Allow ${origin} to ${purpose}? No cookies, API keys, or private context will be sent.`,
    );

  async function discover() {
    setBusy(true);
    setPeer(null);
    setCapabilities([]);
    setResult(null);
    try {
      const found = await discoverPeer(networkUrl, {
        currentOrigin: window.location.origin,
        consent,
      });
      setPeer(found);
      setStatus(
        `Discovered ${found.networkName} from ${found.origin}; network shape checks passed.`,
      );
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Discovery failed.");
    } finally {
      setBusy(false);
    }
  }

  async function inspectCapabilities() {
    if (!peer) return;
    setBusy(true);
    try {
      const found = await listPeerCapabilities(peer, {
        currentOrigin: window.location.origin,
        consent,
      });
      setCapabilities(found);
      setStatus(
        found.length
          ? `Discovered ${found.length} MCP capability${found.length === 1 ? "" : "ies"}.`
          : "The peer published no callable MCP tools.",
      );
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : "Capability discovery failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function requestIntelligence() {
    if (!peer) return;
    setBusy(true);
    setResult(null);
    try {
      const response = await callPeerCapability(
        peer,
        "run_market_intelligence",
        { assetId, subject, question },
        { currentOrigin: window.location.origin, consent },
      );
      if (response.isError) {
        const message = (
          response.content as Array<{ text?: string }> | undefined
        )?.[0]?.text;
        throw new Error(
          message ??
            "The peer reported that it could not complete the investigation.",
        );
      }
      const structured = response.structuredContent;
      const text = (
        response.content as Array<{ text?: string }> | undefined
      )?.[0]?.text;
      setResult(structured ?? (text ? JSON.parse(text) : response));
      setStatus(
        "Structured peer response received. Review its evidence, sources, and execution trace.",
      );
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : "Peer request failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="agent-console">
      <header className="agent-console-header">
        <div>
          <span className="eyebrow">OPEN AGENTIC WEB · PEER CONSOLE</span>
          <h1>Agent discovery</h1>
          <p>
            Resolve a published Neuro SAN network, inspect its capabilities,
            then approve a bounded read-only request.
          </p>
        </div>
        <Link href="/">← Dashboard</Link>
      </header>

      <section className="agent-console-card">
        <label htmlFor="network-url">Published network URL</label>
        <div className="agent-console-row">
          <input
            id="network-url"
            value={networkUrl}
            onChange={(event) => setNetworkUrl(event.target.value)}
            spellCheck={false}
          />
          <button onClick={discover} disabled={busy}>
            {busy ? "Working…" : "Discover network"}
          </button>
        </div>
        <p className="agent-console-status" role="status">
          {status}
        </p>
      </section>

      {peer && (
        <section className="agent-console-card">
          <div className="agent-console-network-title">
            <div>
              <span className="eyebrow">DISCOVERED NETWORK</span>
              <h2>{peer.networkName}</h2>
            </div>
            <span className="agent-console-badge">Read only</span>
          </div>
          <p>{peer.description}</p>
          <dl className="agent-console-details">
            <div>
              <dt>Origin</dt>
              <dd>{peer.origin}</dd>
            </div>
            <div>
              <dt>Front Man</dt>
              <dd>{peer.frontMan}</dd>
            </div>
            <div>
              <dt>Specialists</dt>
              <dd>{peer.network.tools.length - 1} internal agents</dd>
            </div>
          </dl>
          <div className="agent-console-actions">
            <button
              className="secondary"
              onClick={inspectCapabilities}
              disabled={busy}
            >
              Inspect MCP capabilities
            </button>
            {capabilities.map((capability) => (
              <span key={capability.name} title={capability.description}>
                {capability.name}
              </span>
            ))}
          </div>
        </section>
      )}

      {peer && (
        <section className="agent-console-card">
          <span className="eyebrow">REQUEST · EXPLICIT CONSENT REQUIRED</span>
          <h2>Market intelligence</h2>
          <div className="agent-console-form">
            <label>
              Asset ID
              <input
                value={assetId}
                onChange={(event) => setAssetId(event.target.value)}
                maxLength={80}
              />
            </label>
            <label>
              Subject
              <input
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                maxLength={200}
              />
            </label>
            <label className="full">
              Question
              <textarea
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                maxLength={2000}
                rows={3}
              />
            </label>
          </div>
          <button
            onClick={requestIntelligence}
            disabled={
              busy ||
              !capabilities.some(
                (item) => item.name === "run_market_intelligence",
              )
            }
          >
            Approve and request report
          </button>
          {result !== null && (
            <div className="agent-console-result">
              <h3>Structured response and provenance</h3>
              <pre>{JSON.stringify(result, null, 2)}</pre>
            </div>
          )}
        </section>
      )}

      <footer className="agent-console-footer">
        No trading actions are exposed. Peer artifacts are fetched without
        credentials. Each third-party contact and report request requires a
        separate approval.
      </footer>
    </main>
  );
}
