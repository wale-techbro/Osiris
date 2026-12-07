import { afterEach, describe, expect, it, vi } from "vitest";
import { modelSynthesisSchema } from "./schemas";
import {
  getConfiguredModelProvider,
  OpenAICompatibleProvider,
} from "./model-provider";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("optional OpenAI-compatible model provider", () => {
  it("uses deterministic mode when no paid API credential is configured", () => {
    vi.stubEnv("LLM_API_KEY", "");
    expect(getConfiguredModelProvider()).toBeNull();
  });

  it("validates structured output and keeps model credentials in the server request", async () => {
    const fetcher = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        expect(new URL(String(_input)).toString()).toBe(
          "https://models.example/v1/chat/completions",
        );
        expect(new Headers(init?.headers).get("authorization")).toBe(
          "Bearer secret-test-key",
        );
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    signalTitle: "24-hour price review",
                    summary: "Provider observations show a measured movement.",
                    confidenceRationale:
                      "Evidence coverage is limited to the returned provider records.",
                  }),
                },
              },
            ],
          }),
        );
      },
    );
    const provider = new OpenAICompatibleProvider(
      {
        apiKey: "secret-test-key",
        baseUrl: "https://models.example/v1",
        model: "model-x",
      },
      fetcher as unknown as typeof fetch,
    );
    const result = await provider.generateJson({
      system: "Summarize supplied facts only.",
      input: { facts: ["measured observation"] },
      schema: modelSynthesisSchema,
    });
    expect(result.signalTitle).toBe("24-hour price review");
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("rejects a model output that fails its response schema", async () => {
    const provider = new OpenAICompatibleProvider(
      {
        apiKey: "secret-test-key",
        baseUrl: "https://models.example/v1",
        model: "model-x",
      },
      (async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    signalTitle: "ok",
                    summary: "missing rationale",
                  }),
                },
              },
            ],
          }),
        )) as typeof fetch,
    );
    await expect(
      provider.generateJson({
        system: "Summarize supplied facts only.",
        input: { facts: [] },
        schema: modelSynthesisSchema,
      }),
    ).rejects.toThrow();
  });
});
