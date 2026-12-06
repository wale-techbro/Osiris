import { describe, expect, it } from "vitest";
import { AgentNotConfiguredError, runAgentWorkflow } from "./orchestrator";
import type { AgentDefinition } from "./orchestrator";
import type { AgentRole } from "./schemas";

describe("agent workflow foundation", () => {
  it("runs specialist agents in a defined sequence and passes prior outputs", async () => {
    const order: AgentRole[] = [];
    const roles: AgentRole[] = [
      "market_scout",
      "research",
      "risk_analyst",
      "intelligence_synthesis",
    ];
    const agents = new Map<AgentRole, AgentDefinition>(
      roles.map((role) => [
        role,
        {
          role,
          description: `${role} test adapter`,
          run: async ({ previousOutputs }) => {
            order.push(role);
            return { completedBefore: previousOutputs.size };
          },
        },
      ]),
    );

    const result = await runAgentWorkflow(
      { subject: "BTC/USD", question: "What changed?" },
      agents,
    );

    expect(order).toEqual(roles);
    expect(result.get("intelligence_synthesis")).toEqual({
      completedBefore: 3,
    });
  });

  it("fails clearly when an agent runtime is absent", async () => {
    await expect(
      runAgentWorkflow(
        { subject: "BTC/USD", question: "What changed?" },
        new Map(),
      ),
    ).rejects.toBeInstanceOf(AgentNotConfiguredError);
  });
});
