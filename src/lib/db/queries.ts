import { createServiceClient } from "./client";

const db = createServiceClient();

export async function createProject(
  name: string,
  description: string,
  repoUrl: string
) {
  const { data, error } = await db
    .from("projects")
    .insert({ name, description, repo_url: repoUrl })
    .select()
    .single();
  if (error) throw new Error(`createProject failed: ${error.message}`);
  return data;
}

export async function createRun(
  projectId: string,
  taskId: string,
  title: string
) {
  const { data, error } = await db
    .from("runs")
    .insert({ project_id: projectId, task_id: taskId, title, status: "pending" })
    .select()
    .single();
  if (error) throw new Error(`createRun failed: ${error.message}`);
  return data;
}

export async function updateRunStatus(
  runId: string,
  status: string,
  fields?: Record<string, unknown>
) {
  const update: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
    ...fields,
  };
  const { error } = await db.from("runs").update(update).eq("id", runId);
  if (error) throw new Error(`updateRunStatus failed: ${error.message}`);
}

export async function createStep(
  runId: string,
  agent: string,
  action: string
) {
  const { data, error } = await db
    .from("steps")
    .insert({ run_id: runId, agent, action, status: "running" })
    .select()
    .single();
  if (error) throw new Error(`createStep failed: ${error.message}`);
  return data;
}

export async function completeStep(
  stepId: string,
  output: Record<string, unknown>,
  modelUsed: string,
  tokensIn: number,
  tokensOut: number,
  durationMs: number
) {
  const { error } = await db
    .from("steps")
    .update({
      status: "completed",
      output,
      model_used: modelUsed,
      tokens_in: tokensIn,
      tokens_out: tokensOut,
      duration_ms: durationMs,
      completed_at: new Date().toISOString(),
    })
    .eq("id", stepId);
  if (error) throw new Error(`completeStep failed: ${error.message}`);
}

export async function createArtifact(
  runId: string,
  stepId: string | null,
  artifactType: string,
  content: Record<string, unknown>
) {
  const { data, error } = await db
    .from("artifacts")
    .insert({
      run_id: runId,
      step_id: stepId,
      artifact_type: artifactType,
      content,
    })
    .select()
    .single();
  if (error) throw new Error(`createArtifact failed: ${error.message}`);
  return data;
}

export async function getRun(runId: string) {
  const { data, error } = await db
    .from("runs")
    .select("*, steps(*), artifacts(*)")
    .eq("id", runId)
    .single();
  if (error) throw new Error(`getRun failed: ${error.message}`);
  return data;
}

export async function listRuns(projectId: string, limit = 20) {
  const { data, error } = await db
    .from("runs")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`listRuns failed: ${error.message}`);
  return data;
}
