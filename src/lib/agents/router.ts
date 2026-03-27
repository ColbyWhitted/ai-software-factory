/**
 * Model Router — selects the appropriate AI model for each task.
 *
 * Routing strategy (from V1 spec):
 * - Planner: Sonnet (default), Opus (escalation for ambiguity/risk)
 * - Builder: Sonnet (~80%), Codex (~15% escalation), Opus (~5% rare)
 * - Reviewer: Sonnet or Codex (whichever Builder did NOT use)
 */

export type ModelId =
  | "claude-sonnet-4-6"
  | "claude-opus-4-6"
  | "codex-gpt-5.4"
  | "codex-mini-5.1";

export type AgentRole = "planner" | "builder" | "reviewer";

export interface RoutingContext {
  role: AgentRole;
  complexity: "low" | "medium" | "high";
  retryCount: number;
  builderModel?: ModelId; // For reviewer: which model did the builder use?
  isEscalation?: boolean;
}

export function selectModel(ctx: RoutingContext): ModelId {
  const { role, complexity, retryCount, builderModel, isEscalation } = ctx;

  switch (role) {
    case "planner":
      // Escalate to Opus for high-complexity or ambiguous tasks
      if (complexity === "high" || isEscalation) {
        return "claude-opus-4-6";
      }
      return "claude-sonnet-4-6";

    case "builder":
      // After 2 failed Sonnet attempts, escalate to Codex
      if (retryCount >= 2) {
        return "codex-gpt-5.4";
      }
      // Escalation request (complex refactor, debugging)
      if (isEscalation) {
        return "codex-gpt-5.4";
      }
      // Default: Sonnet
      return "claude-sonnet-4-6";

    case "reviewer":
      // Must be a different model than the Builder
      if (builderModel === "claude-sonnet-4-6") {
        return "codex-gpt-5.4";
      }
      return "claude-sonnet-4-6";

    default:
      return "claude-sonnet-4-6";
  }
}
