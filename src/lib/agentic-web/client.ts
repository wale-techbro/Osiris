import { z } from "zod";

const descriptionSchema = z.object({
  name: z.string().min(1),
  function: z.object({
    description: z.string().min(1),
    parameters: z.object({
      type: z.literal("object"),
      properties: z.record(z.string(), z.unknown()),
    }),
  }),
  instructions: z.string().min(1),
  tools: z
    .array(
      z.union([
        z.string(),
        z.object({
          url: z.string().url(),
          tools: z.array(z.string()).optional(),
        }),
      ]),
    )
    .optional(),
});

export const neuroSanNetworkSchema = z.object({
  metadata: z.object({ description: z.string().optional() }).optional(),
  tools: z.array(descriptionSchema).min(1),
  max_steps: z.number().int().positive().max(100).optional(),
  max_execution_seconds: z.number().positive().max(300).optional(),
});

export const agentManifestSchema = z.object({
  llm_router: z.object({
    base_url: z.string().url(),
    mock: z.boolean(),
    byok_router: z.string().url(),
  }),
  peer_policy: z.object({
    mode: z.string(),
    deny_origins: z.array(z.string()),
    note: z.string(),
  }),
  networks: z.array(
    z.object({
      name: z.string().min(1),
      front_man: z.string().min(1),
      hocon: z.string().min(1),
      description: z.string().optional(),
    }),
  ),
  agent_mcp: z.object({ endpoint: z.string().optional() }).optional(),
});

export type DiscoveredPeer = {
  origin: string;
  networkName: string;
  frontMan: string;
  description: string;
  network: z.infer<typeof neuroSanNetworkSchema>;
  mcpUrl: string;
};

export type PeerFetch = typeof fetch;
export type Consent = (
  origin: string,
  purpose: string,
) => boolean | Promise<boolean>;

function peerUrl(value: string): URL {
  const url = new URL(value);
  if (
    url.protocol !== "https:" &&
    !(
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    )
  ) {
    throw new Error(
      "Peer networks must use HTTPS, except loopback development URLs.",
    );
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error(
      "Peer network URLs cannot contain credentials, query parameters, or fragments.",
    );
  }
  return url;
}

async function authorizeOrigin(
  origin: string,
  currentOrigin: string,
  consent: Consent,
  purpose: string,
) {
  if (origin !== currentOrigin && !(await consent(origin, purpose))) {
    throw new Error(`Contact with ${origin} was not approved.`);
  }
}

async function readJson(
  response: Response,
  maxBytes: number,
): Promise<unknown> {
  if (!response.ok) throw new Error(`Peer returned HTTP ${response.status}.`);
  const length = Number(response.headers.get("content-length") ?? 0);
  if (length > maxBytes)
    throw new Error("Peer response exceeded the allowed size.");
  const text = await response.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    throw new Error("Peer response exceeded the allowed size.");
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error("Peer returned malformed JSON.");
  }
}

export async function discoverPeer(
  input: string,
  options: { currentOrigin: string; consent: Consent; fetcher?: PeerFetch },
): Promise<DiscoveredPeer> {
  const requested = peerUrl(input.trim());
  const networkName = requested.pathname.split("/").filter(Boolean).at(-1);
  if (!networkName)
    throw new Error("Peer URL must end with the requested network name.");
  const basePath = requested.pathname.slice(
    0,
    requested.pathname.lastIndexOf(networkName),
  );
  const baseUrl = `${requested.origin}${basePath}`;
  const fetcher = options.fetcher ?? fetch;
  const requestArtifact = async (url: string, purpose: string) => {
    const target = new URL(url);
    await authorizeOrigin(
      target.origin,
      options.currentOrigin,
      options.consent,
      purpose,
    );
    return fetcher(target, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
      headers: { Accept: "application/json" },
    });
  };

  const manifestValue = await readJson(
    await requestArtifact(
      `${baseUrl}agent-manifest.json`,
      "fetch its public agent manifest",
    ),
    128 * 1024,
  );
  const manifest = agentManifestSchema.parse(manifestValue);
  const entry = manifest.networks.find(
    (network) => network.name === networkName,
  );
  if (!entry)
    throw new Error(
      `Manifest does not publish the exact network name “${networkName}”.`,
    );
  const artifactUrl = new URL(entry.hocon, baseUrl);
  if (
    artifactUrl.origin !== requested.origin ||
    !["https:", "http:"].includes(artifactUrl.protocol)
  ) {
    throw new Error(
      "Manifest network artifact must remain on the publisher's origin.",
    );
  }
  const networkValue = await readJson(
    await requestArtifact(
      artifactUrl.toString(),
      "fetch its public Neuro SAN network description",
    ),
    512 * 1024,
  );
  const network = neuroSanNetworkSchema.parse(networkValue);
  const names = network.tools.map((agent) => agent.name);
  if (new Set(names).size !== names.length || names[0] !== entry.front_man) {
    throw new Error(
      "Neuro SAN requires unique agent names and front_man as the first tools entry.",
    );
  }
  const endpoint = new URL(manifest.agent_mcp?.endpoint ?? "/api/mcp", baseUrl);
  if (
    endpoint.origin !== requested.origin ||
    !["https:", "http:"].includes(endpoint.protocol)
  ) {
    throw new Error(
      "The published MCP endpoint must remain on the publisher's origin.",
    );
  }
  return {
    origin: requested.origin,
    networkName,
    frontMan: entry.front_man,
    description:
      entry.description ??
      network.metadata?.description ??
      "Published agent network.",
    network,
    mcpUrl: endpoint.toString(),
  };
}

async function mcpRequest(
  peer: DiscoveredPeer,
  method: string,
  params: Record<string, unknown>,
  options: {
    currentOrigin: string;
    consent: Consent;
    fetcher?: PeerFetch;
    name?: string;
    timeoutSignal?: (milliseconds: number) => AbortSignal;
  },
) {
  await authorizeOrigin(
    peer.origin,
    options.currentOrigin,
    options.consent,
    `send an MCP ${method} request to its published endpoint`,
  );
  const fetcher = options.fetcher ?? fetch;
  const url = new URL(peer.mcpUrl);
  if (
    url.origin !== peer.origin ||
    !["https:", "http:"].includes(url.protocol)
  ) {
    throw new Error("MCP endpoint origin does not match the discovered peer.");
  }
  const protocolVersion = "2026-07-28";
  const response = await fetcher(url, {
    method: "POST",
    mode: "cors",
    credentials: "omit",
    redirect: "error",
    signal: (options.timeoutSignal ?? AbortSignal.timeout)(
      method === "tools/call" ? 12_000 : 10_000,
    ),
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": protocolVersion,
      "Mcp-Method": method,
      ...(options.name ? { "Mcp-Name": options.name } : {}),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: crypto.randomUUID(),
      method,
      params: {
        ...params,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": protocolVersion,
          "io.modelcontextprotocol/clientInfo": {
            name: "osiris-peer-console",
            version: "1.0.0",
          },
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });
  const body = (await readJson(response, 1024 * 1024)) as {
    result?: unknown;
    error?: { message?: string };
  };
  if (body.error) throw new Error(body.error.message ?? "MCP request failed.");
  if (!body.result) throw new Error("MCP peer returned no result.");
  return body.result as Record<string, unknown>;
}

export async function listPeerCapabilities(
  peer: DiscoveredPeer,
  options: { currentOrigin: string; consent: Consent; fetcher?: PeerFetch },
) {
  const result = await mcpRequest(peer, "tools/list", {}, options);
  return z
    .array(
      z.object({
        name: z.string().min(1),
        description: z.string().optional(),
        inputSchema: z.record(z.string(), z.unknown()).optional(),
        outputSchema: z.record(z.string(), z.unknown()).optional(),
      }),
    )
    .parse((result as { tools?: unknown }).tools);
}

export async function callPeerCapability(
  peer: DiscoveredPeer,
  capability: string,
  args: Record<string, unknown>,
  options: {
    currentOrigin: string;
    consent: Consent;
    fetcher?: PeerFetch;
    timeoutSignal?: (milliseconds: number) => AbortSignal;
  },
) {
  return mcpRequest(
    peer,
    "tools/call",
    { name: capability, arguments: args },
    { ...options, name: capability },
  );
}
