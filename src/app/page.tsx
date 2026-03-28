"use client";

import { useState } from "react";

interface Run {
  id: string;
  task_id: string;
  title: string;
  status: string;
  created_at: string;
}

export default function Dashboard() {
  const [projectId, setProjectId] = useState("");
  const [request, setRequest] = useState("");
  const [runs, setRuns] = useState<Run[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  async function submitTask(e: React.FormEvent) {
    e.preventDefault();
    if (!projectId || !request) return;

    setSubmitting(true);
    setMessage("");

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, request }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage(`Task submitted: ${data.taskId}`);
        setRequest("");
      } else {
        setMessage(`Error: ${data.error}`);
      }
    } catch (err) {
      setMessage(`Network error: ${err}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function loadRuns() {
    if (!projectId) return;
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/runs?project_id=eq.${projectId}&order=created_at.desc&limit=20`,
        {
          headers: {
            apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
            Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""}`,
          },
        }
      );
      if (res.ok) {
        setRuns(await res.json());
      }
    } catch {
      // Supabase may not be running
    }
  }

  const statusColor: Record<string, string> = {
    pending: "bg-gray-500",
    planning: "bg-blue-500",
    building: "bg-yellow-500",
    reviewing: "bg-purple-500",
    approved: "bg-green-500",
    merged: "bg-green-700",
    rejected: "bg-red-500",
    failed: "bg-red-700",
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8 font-mono">
      <h1 className="text-3xl font-bold mb-2">AI Software Factory</h1>
      <p className="text-zinc-400 mb-8">Submit tasks. Watch them build.</p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Submit Task */}
        <div className="bg-zinc-900 rounded-lg p-6 border border-zinc-800">
          <h2 className="text-xl font-semibold mb-4">Submit a Task</h2>
          <form onSubmit={submitTask} className="space-y-4">
            <div>
              <label className="block text-sm text-zinc-400 mb-1">Project ID</label>
              <input
                type="text"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                placeholder="UUID from projects table"
                className="w-full bg-zinc-800 border border-zinc-700 rounded px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-zinc-400 mb-1">Task Request</label>
              <textarea
                value={request}
                onChange={(e) => setRequest(e.target.value)}
                placeholder="Describe what you want built..."
                rows={4}
                className="w-full bg-zinc-800 border border-zinc-700 rounded px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || !projectId || !request}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 px-4 py-2 rounded text-sm font-medium"
            >
              {submitting ? "Submitting..." : "Submit Task"}
            </button>
          </form>
          {message && (
            <p className="mt-3 text-sm text-zinc-300">{message}</p>
          )}
        </div>

        {/* Recent Runs */}
        <div className="bg-zinc-900 rounded-lg p-6 border border-zinc-800">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold">Recent Runs</h2>
            <button
              onClick={loadRuns}
              className="text-sm text-blue-400 hover:text-blue-300"
            >
              Refresh
            </button>
          </div>
          {runs.length === 0 ? (
            <p className="text-zinc-500 text-sm">
              No runs yet. Submit a task or click Refresh.
            </p>
          ) : (
            <div className="space-y-2">
              {runs.map((run) => (
                <div
                  key={run.id}
                  className="bg-zinc-800 rounded p-3 flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm font-medium">{run.task_id}</p>
                    <p className="text-xs text-zinc-400 truncate max-w-[300px]">
                      {run.title}
                    </p>
                  </div>
                  <span
                    className={`${statusColor[run.status] || "bg-zinc-600"} text-xs px-2 py-1 rounded`}
                  >
                    {run.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
