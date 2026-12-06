import type { AgentRole, ResearchRequest } from "./schemas";

export interface AgentContext {
  request: ResearchRequest;
  previousOutputs: ReadonlyMap<AgentRole, unknown>;
}

export interface AgentDefinition<TOutput = unknown> {
  role: AgentRole;
  description: string;
  run(context: AgentContext): Promise<TOutput>;
}

export class AgentNotConfiguredError extends Error {
  constructor(role: AgentRole) {
    super(`The ${role} agent has no runtime implementation configured.`);
    this.name = "AgentNotConfiguredError";
  }
}

const workflow: readonly AgentRole[] = [
  "market_scout",
  "research",
  "risk_analyst",
  "intelligence_synthesis",
];

export async function runAgentWorkflow(
  request: ResearchRequest,
  agents: ReadonlyMap<AgentRole, AgentDefinition>,
) {
  const outputs = new Map<AgentRole, unknown>();
  for (const role of workflow) {
    const agent = agents.get(role);
    if (!agent) throw new AgentNotConfiguredError(role);
    outputs.set(role, await agent.run({ request, previousOutputs: outputs }));
  }
  return outputs;
}
