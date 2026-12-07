import { NextResponse } from "next/server";
import { investigationRequestSchema } from "@/lib/agents/schemas";
import { runInvestigation } from "@/lib/agents/investigation";

export const maxDuration = 10;
export const runtime = "nodejs";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Accept, Mcp-Protocol-Version, Mcp-Method, Mcp-Name",
  "Access-Control-Max-Age": "86400",
  "Cache-Control": "no-store",
};

const protocolVersions = new Set(["2025-11-25", "2026-07-28"]);

function rpc(id: unknown, result: unknown) {
  return NextResponse.json({ jsonrpc: "2.0", id, result }, { headers });
}

function rpcError(id: unknown, code: number, message: string, status = 200) {
  return NextResponse.json(
    { jsonrpc: "2.0", id: id ?? null, error: { code, message } },
    { status, headers },
  );
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== "null") {
    try {
      const parsedOrigin = new URL(origin);
      if (
        !["http:", "https:"].includes(parsedOrigin.protocol) ||
        parsedOrigin.origin !== origin
      ) {
        return rpcError(null, -32600, "Invalid Origin header.", 403);
      }
    } catch {
      return rpcError(null, -32600, "Invalid Origin header.", 403);
    }
  }
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .includes("application/json")
  ) {
    return rpcError(
      null,
      -32600,
      "Content-Type must be application/json.",
      415,
    );
  }
  let text: string;
  try {
    text = await request.text();
  } catch {
    return rpcError(null, -32700, "Could not read request body.", 400);
  }
  if (new TextEncoder().encode(text).byteLength > 8_192) {
    return rpcError(null, -32600, "Request exceeds the 8 KiB limit.", 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(text) as unknown;
  } catch {
    return rpcError(null, -32700, "Request body must be valid JSON.", 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return rpcError(null, -32600, "Expected a JSON-RPC request object.", 400);
  }

  const message = body as Record<string, unknown>;
  const id = message.id;
  if (message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    return rpcError(id, -32600, "Invalid JSON-RPC request.", 400);
  }
  if (id === undefined) {
    return new Response(null, { status: 202, headers });
  }

  const method = message.method;
  const params =
    message.params && typeof message.params === "object"
      ? (message.params as Record<string, unknown>)
      : {};
  const requestedVersion =
    request.headers.get("mcp-protocol-version") ??
    ((params._meta as Record<string, unknown> | undefined)?.[
      "io.modelcontextprotocol/protocolVersion"
    ] as string | undefined);
  const metaVersion = (params._meta as Record<string, unknown> | undefined)?.[
    "io.modelcontextprotocol/protocolVersion"
  ];
  if (requestedVersion && !protocolVersions.has(requestedVersion)) {
    return rpcError(id, -32600, "Unsupported MCP protocol version.", 400);
  }
  if (requestedVersion === "2026-07-28") {
    if (
      request.headers.get("mcp-protocol-version") !== metaVersion ||
      request.headers.get("mcp-method") !== method ||
      (method === "tools/call" &&
        request.headers.get("mcp-name") !== params.name)
    ) {
      return rpcError(
        id,
        -32020,
        "MCP request headers do not match the JSON-RPC body.",
        400,
      );
    }
  } else if (
    request.headers.has("mcp-method") &&
    request.headers.get("mcp-method") !== method
  ) {
    return rpcError(
      id,
      -32020,
      "MCP-Method header does not match the request.",
      400,
    );
  }

  if (method === "initialize") {
    const offered =
      typeof params.protocolVersion === "string"
        ? params.protocolVersion
        : "2025-11-25";
    return rpc(id, {
      protocolVersion: protocolVersions.has(offered) ? offered : "2025-11-25",
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "osiris-market-intelligence", version: "1.0.0" },
      instructions:
        "Read-only market intelligence. Tool results include provider evidence, limitations, and deterministic execution trace.",
    });
  }

  if (method === "notifications/initialized") {
    return new Response(null, { status: 202, headers });
  }

  if (method === "ping") return rpc(id, {});

  if (method === "tools/list") {
    return rpc(id, {
      tools: [
        {
          name: "run_market_intelligence",
          title: "Run market intelligence investigation",
          description:
            "Fetches current CoinPaprika observations, applies deterministic signal rules, gathers attributed coin-event records, assesses data and market risks, and returns an evidence-backed report. Read-only; never executes trades.",
          inputSchema: {
            type: "object",
            properties: {
              assetId: {
                type: "string",
                pattern: "^[a-z0-9-]{2,80}$",
                description:
                  "CoinPaprika asset ID, such as btc-bitcoin or eth-ethereum.",
              },
              subject: {
                type: "string",
                minLength: 2,
                maxLength: 200,
                description: "Asset label for the request context.",
              },
              question: {
                type: "string",
                minLength: 5,
                maxLength: 2000,
                description: "The question to investigate.",
              },
            },
            required: ["assetId", "subject", "question"],
            additionalProperties: false,
          },
          outputSchema: {
            type: "object",
            properties: {
              report: { type: "object" },
              trace: { type: "array", items: { type: "object" } },
              persistence: { const: "browser_only" },
            },
            required: ["report", "trace", "persistence"],
          },
          annotations: {
            readOnlyHint: true,
            destructiveHint: false,
            openWorldHint: true,
          },
        },
      ],
    });
  }

  if (method === "tools/call") {
    if (params.name !== "run_market_intelligence") {
      return rpcError(id, -32602, "Unknown tool name.");
    }
    const parsed = investigationRequestSchema.safeParse(params.arguments);
    if (!parsed.success) {
      return rpcError(
        id,
        -32602,
        "Invalid tool arguments: assetId, subject, and question are required and bounded.",
      );
    }
    try {
      const structuredContent = await runInvestigation(parsed.data);
      return rpc(id, {
        content: [
          {
            type: "text",
            text: JSON.stringify(structuredContent),
          },
        ],
        structuredContent,
        isError: false,
      });
    } catch (error) {
      const trace =
        error && typeof error === "object" && "trace" in error
          ? (error as { trace: unknown }).trace
          : undefined;
      const message =
        error instanceof Error
          ? error.message
          : error &&
              typeof error === "object" &&
              "message" in error &&
              typeof error.message === "string"
            ? error.message
            : undefined;
      return rpc(id, {
        content: [
          {
            type: "text",
            text: message
              ? JSON.stringify({ error: message, ...(trace ? { trace } : {}) })
              : "Market intelligence is temporarily unavailable. No report was produced.",
          },
        ],
        isError: true,
      });
    }
  }

  return rpcError(
    id,
    -32601,
    `Method not found: ${method}`,
    requestedVersion === "2026-07-28" ? 404 : 200,
  );
}
