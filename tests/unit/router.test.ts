import { describe, it, expect } from "vitest";
import { selectModel } from "@/lib/agents/router";

describe("Model Router", () => {
  describe("Planner", () => {
    it("defaults to Sonnet for normal complexity", () => {
      expect(
        selectModel({ role: "planner", complexity: "medium", retryCount: 0 })
      ).toBe("claude-sonnet-4-6");
    });

    it("escalates to Opus for high complexity", () => {
      expect(
        selectModel({ role: "planner", complexity: "high", retryCount: 0 })
      ).toBe("claude-opus-4-6");
    });

    it("escalates to Opus when explicitly requested", () => {
      expect(
        selectModel({
          role: "planner",
          complexity: "low",
          retryCount: 0,
          isEscalation: true,
        })
      ).toBe("claude-opus-4-6");
    });
  });

  describe("Builder", () => {
    it("defaults to Sonnet", () => {
      expect(
        selectModel({ role: "builder", complexity: "medium", retryCount: 0 })
      ).toBe("claude-sonnet-4-6");
    });

    it("escalates to Codex after 2 retries", () => {
      expect(
        selectModel({ role: "builder", complexity: "medium", retryCount: 2 })
      ).toBe("codex-gpt-5.4");
    });

    it("escalates to Codex when explicitly requested", () => {
      expect(
        selectModel({
          role: "builder",
          complexity: "medium",
          retryCount: 0,
          isEscalation: true,
        })
      ).toBe("codex-gpt-5.4");
    });
  });

  describe("Reviewer", () => {
    it("uses Codex when Builder used Sonnet", () => {
      expect(
        selectModel({
          role: "reviewer",
          complexity: "medium",
          retryCount: 0,
          builderModel: "claude-sonnet-4-6",
        })
      ).toBe("codex-gpt-5.4");
    });

    it("uses Sonnet when Builder used Codex", () => {
      expect(
        selectModel({
          role: "reviewer",
          complexity: "medium",
          retryCount: 0,
          builderModel: "codex-gpt-5.4",
        })
      ).toBe("claude-sonnet-4-6");
    });
  });
});
