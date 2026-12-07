import { z } from "zod";

const completionSchema = z.object({
  choices: z
    .array(z.object({ message: z.object({ content: z.string().nullable() }) }))
    .min(1),
});

export type ModelRequest = {
  system: string;
  input: unknown;
  schema: z.ZodType;
};

export interface ModelProvider {
  generateJson<T>(request: ModelRequest & { schema: z.ZodType<T> }): Promise<T>;
}

export class OpenAICompatibleProvider implements ModelProvider {
  constructor(
    private readonly config: { apiKey: string; baseUrl: string; model: string },
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async generateJson<T>(
    request: ModelRequest & { schema: z.ZodType<T> },
  ): Promise<T> {
    const endpoint = new URL(
      "chat/completions",
      `${this.config.baseUrl.replace(/\/$/, "")}/`,
    );
    const response = await this.fetcher(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(6_000),
      body: JSON.stringify({
        model: this.config.model,
        temperature: 0.1,
        max_tokens: 400,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: request.system },
          {
            role: "user",
            content: JSON.stringify({
              task: "Return one JSON object matching the requested schema. Do not add facts beyond the supplied input.",
              input: request.input,
              schema: z.toJSONSchema(request.schema),
            }),
          },
        ],
      }),
    });
    if (!response.ok)
      throw new Error(`Model provider returned HTTP ${response.status}.`);
    const completion = completionSchema.parse(await response.json());
    const content = completion.choices[0]?.message.content;
    if (!content) throw new Error("Model provider returned empty content.");
    return request.schema.parse(JSON.parse(content) as unknown);
  }
}

export function getConfiguredModelProvider(): ModelProvider | null {
  const apiKey = process.env.LLM_API_KEY?.trim();
  if (!apiKey) return null;
  const baseUrl =
    process.env.LLM_BASE_URL?.trim() || "https://api.openai.com/v1";
  const model = process.env.LLM_MODEL?.trim() || "gpt-4.1-mini";
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("LLM_BASE_URL must be a valid URL.");
  }
  if (
    parsed.protocol !== "https:" &&
    parsed.hostname !== "localhost" &&
    parsed.hostname !== "127.0.0.1"
  ) {
    throw new Error(
      "LLM_BASE_URL must use HTTPS outside loopback development.",
    );
  }
  return new OpenAICompatibleProvider({
    apiKey,
    baseUrl: parsed.toString(),
    model,
  });
}
