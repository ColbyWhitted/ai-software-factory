import { NextRequest, NextResponse } from "next/server";
import { inngest } from "@/lib/agents/orchestrator";

export async function POST(request: NextRequest) {
  let body: { projectId?: string; request?: string; priority?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { projectId, request: taskRequest, priority } = body;

  if (!projectId || !taskRequest) {
    return NextResponse.json(
      { error: "Missing required fields: projectId, request" },
      { status: 400 }
    );
  }

  const taskId = `TSK-${Date.now().toString(36)}`;

  await inngest.send({
    name: "factory/task.submitted",
    data: {
      projectId,
      request: taskRequest,
      priority: priority || "medium",
    },
  });

  return NextResponse.json({ taskId, status: "submitted" }, { status: 201 });
}
