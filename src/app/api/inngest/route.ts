import { serve } from "inngest/next";
import { inngest } from "@/lib/agents/orchestrator";
import { planTask, buildTask, reviewTask } from "@/lib/agents/pipeline";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [planTask, buildTask, reviewTask],
});
