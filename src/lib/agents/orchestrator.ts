import { Inngest } from "inngest";

// Initialize Inngest client
export const inngest = new Inngest({ id: "ai-software-factory" });

// Event types for the pipeline
export type PipelineEvents = {
  "factory/task.submitted": {
    data: {
      projectId: string;
      request: string;
      priority?: "low" | "medium" | "high";
    };
  };
  "factory/planning.complete": {
    data: {
      runId: string;
      taskSpec: Record<string, unknown>;
    };
  };
  "factory/building.complete": {
    data: {
      runId: string;
      buildReport: Record<string, unknown>;
      prNumber: number;
      branch: string;
    };
  };
  "factory/review.complete": {
    data: {
      runId: string;
      verdict: "approved" | "request_changes" | "rejected";
      reviewReport: Record<string, unknown>;
    };
  };
  "factory/ci.complete": {
    data: {
      runId: string;
      prNumber: number;
      passed: boolean;
      results: Record<string, unknown>;
    };
  };
};
