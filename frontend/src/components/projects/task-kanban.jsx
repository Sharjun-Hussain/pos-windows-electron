import React, { useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  MapPin,
  Plus,
  MoreHorizontal,
  Calendar,
  Clock,
  User,
  X,
  Check,
  Trash2,
  Pencil,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { format } from "date-fns";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const phaseDot = (status) =>
  status === "Completed"
    ? "bg-blue-500"
    : status === "In Progress"
      ? "bg-emerald-500"
      : status === "Delayed"
        ? "bg-rose-500"
        : "bg-slate-300";

const taskBadge = (status) =>
  status === "Completed"
    ? "bg-emerald-100 text-emerald-700"
    : status === "In Progress"
      ? "bg-amber-100 text-amber-700"
      : status === "Review"
        ? "bg-sky-100 text-sky-700"
        : "bg-slate-100 text-slate-700";

export function TaskKanban({ projectId, phases = [], onChanged }) {
  const { data: session } = useSession();
  const headers = { Authorization: `Bearer ${session?.accessToken}` };

  const [addingPhase, setAddingPhase] = useState(false);
  const [phaseName, setPhaseName] = useState("");
  const [savingPhase, setSavingPhase] = useState(false);
  const [addingTaskFor, setAddingTaskFor] = useState(null);
  const [taskTitle, setTaskTitle] = useState("");
  const [savingTask, setSavingTask] = useState(false);
  const [menuFor, setMenuFor] = useState(null);
  const [editingTask, setEditingTask] = useState(null);
  const [editTitle, setEditTitle] = useState("");

  const refresh = () => {
    if (typeof onChanged === "function") onChanged();
  };

  const savePhase = async () => {
    if (!phaseName.trim()) {
      toast.error("Give the phase a name");
      return;
    }
    setSavingPhase(true);
    try {
      await fetch(`${API}/projects/phases`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ project_id: projectId, name: phaseName.trim() }),
      }).then(async (res) => {
        if (!res.ok) {
          const r = await res.json().catch(() => ({}));
          throw new Error(r.message || "Failed to create phase");
        }
      });
      toast.success("Phase added");
      setPhaseName("");
      setAddingPhase(false);
      refresh();
    } catch (err) {
      toast.error(err.message || "Failed to create phase");
    } finally {
      setSavingPhase(false);
    }
  };

  const removePhase = async (phase) => {
    if ((phase.tasks || []).length > 0) {
      toast.error("Delete or move this phase's tasks first");
      return;
    }
    if (!confirm(`Delete phase "${phase.name}"?`)) return;
    try {
      const res = await fetch(`${API}/projects/phases/${phase.id}`, {
        method: "DELETE",
        headers,
      });
      if (!res.ok) throw new Error("Failed to delete phase");
      toast.success("Phase deleted");
      refresh();
    } catch (err) {
      toast.error(err.message || "Failed to delete phase");
    }
  };

  const saveTask = async () => {
    if (!taskTitle.trim()) {
      toast.error("Give the task a title");
      return;
    }
    setSavingTask(true);
    try {
      const res = await fetch(`${API}/projects/tasks`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          phase_id: addingTaskFor,
          title: taskTitle.trim(),
        }),
      });
      if (!res.ok) {
        const r = await res.json().catch(() => ({}));
        throw new Error(r.message || "Failed to create task");
      }
      toast.success("Task added");
      setTaskTitle("");
      setAddingTaskFor(null);
      refresh();
    } catch (err) {
      toast.error(err.message || "Failed to create task");
    } finally {
      setSavingTask(false);
    }
  };

  const patchTask = async (id, payload, okMsg) => {
    try {
      const res = await fetch(`${API}/projects/tasks/${id}`, {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const r = await res.json().catch(() => ({}));
        throw new Error(r.message || "Failed to update task");
      }
      if (okMsg) toast.success(okMsg);
      setMenuFor(null);
      setEditingTask(null);
      refresh();
    } catch (err) {
      toast.error(err.message || "Failed to update task");
    }
  };

  const removeTask = async (id) => {
    if (!confirm("Delete this task?")) return;
    try {
      const res = await fetch(`${API}/projects/tasks/${id}`, {
        method: "DELETE",
        headers,
      });
      if (!res.ok) throw new Error("Failed to delete task");
      toast.success("Task deleted");
      setMenuFor(null);
      refresh();
    } catch (err) {
      toast.error(err.message || "Failed to delete task");
    }
  };

  const startRename = (task) => {
    setEditingTask(task.id);
    setEditTitle(task.title || "");
    setMenuFor(null);
  };

  return (
    <div className="flex gap-6 overflow-x-auto pb-6 pt-2 thin-scrollbar min-h-[500px]">
      {phases.length === 0 && !addingPhase ? (
        <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground">
          <MapPin className="w-12 h-12 mb-4 text-emerald-600/30" />
          <p>No phases exist for this project yet.</p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => setAddingPhase(true)}
          >
            <Plus className="w-4 h-4 mr-2" /> Add First Phase
          </Button>
        </div>
      ) : (
        phases.map((phase) => (
          <div
            key={phase.id}
            className="min-w-[320px] max-w-[320px] flex flex-col bg-muted/40 rounded-3xl p-3 border border-border shrink-0"
          >
            <div className="flex items-center justify-between px-3 py-2 mb-3">
              <h4 className="font-bold text-foreground text-sm flex items-center gap-2">
                <div
                  className={cn(
                    "w-2.5 h-2.5 rounded-full shadow-sm",
                    phaseDot(phase.status),
                  )}
                />
                {phase.name}
              </h4>
              <div className="flex items-center gap-1">
                <Badge
                  variant="secondary"
                  className="bg-background shadow-xs text-[10px] font-bold"
                >
                  {phase.tasks?.length || 0}
                </Badge>
                <button
                  type="button"
                  className="p-1 rounded-md text-muted-foreground hover:text-rose-600 hover:bg-rose-50"
                  title="Delete phase"
                  onClick={() => removePhase(phase)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3 overflow-y-auto thin-scrollbar px-1 pb-2 h-[500px]">
              {phase.tasks?.map((task) => (
                <Card
                  key={task.id}
                  className="rounded-2xl border-border/50 shadow-sm hover:border-emerald-500/50 hover:shadow-md transition-all"
                >
                  <CardContent className="p-4 flex flex-col gap-3">
                    {editingTask === task.id ? (
                      <div className="flex flex-col gap-2">
                        <input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg border border-border bg-background text-[13px] font-semibold outline-none focus:border-emerald-500"
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2.5 text-xs"
                            onClick={() => setEditingTask(null)}
                          >
                            <X className="w-3.5 h-3.5 mr-1" /> Cancel
                          </Button>
                          <Button
                            size="sm"
                            className="h-8 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                            onClick={() => {
                              if (!editTitle.trim())
                                return toast.error("Title cannot be empty");
                              patchTask(
                                task.id,
                                { title: editTitle.trim() },
                                "Task renamed",
                              );
                            }}
                          >
                            <Check className="w-3.5 h-3.5 mr-1" /> Save
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between items-start">
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[9px] uppercase tracking-wider font-bold mb-1 border-0 px-2 py-0.5",
                              taskBadge(task.status),
                            )}
                          >
                            {(task.status || "To Do").replace("_", " ")}
                          </Badge>
                          <div className="relative">
                            <button
                              type="button"
                              className="text-muted-foreground hover:text-foreground p-0.5 rounded-md hover:bg-muted"
                              onClick={() =>
                                setMenuFor(menuFor === task.id ? null : task.id)
                              }
                              aria-label="Task actions"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </button>
                            {menuFor === task.id && (
                              <>
                                <div
                                  className="fixed inset-0 z-40"
                                  onClick={() => setMenuFor(null)}
                                  aria-hidden="true"
                                />
                                <div className="absolute right-0 top-7 z-50 w-44 rounded-xl border border-border bg-card shadow-xl py-1">
                                  {task.status !== "Completed" ? (
                                    <button
                                      type="button"
                                      className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] font-medium hover:bg-muted"
                                      onClick={() =>
                                        patchTask(
                                          task.id,
                                          { status: "Completed" },
                                          "Task completed",
                                        )
                                      }
                                    >
                                      <Check className="w-3.5 h-3.5 text-emerald-600" />{" "}
                                      Mark completed
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] font-medium hover:bg-muted"
                                      onClick={() =>
                                        patchTask(
                                          task.id,
                                          { status: "To Do" },
                                          "Task reopened",
                                        )
                                      }
                                    >
                                      <Calendar className="w-3.5 h-3.5 text-amber-600" />{" "}
                                      Reopen task
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] font-medium hover:bg-muted"
                                    onClick={() => startRename(task)}
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-blue-600" />{" "}
                                    Rename
                                  </button>
                                  <button
                                    type="button"
                                    className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] font-medium text-rose-600 hover:bg-rose-50"
                                    onClick={() => removeTask(task.id)}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /> Delete
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                        <h5 className="font-bold text-sm tracking-tight text-foreground leading-tight">
                          {task.title}
                        </h5>

                        <div className="flex items-center justify-between mt-2 pt-3 border-t border-border/50">
                          <div className="flex items-center gap-1.5 text-muted-foreground">
                            <Clock className="w-3.5 h-3.5" />
                            <span className="text-[10px] font-semibold">
                              {task.due_date
                                ? format(new Date(task.due_date), "MMM dd")
                                : "No Date"}
                            </span>
                          </div>

                          <Avatar className="w-6 h-6 border border-border shadow-xs">
                            <AvatarFallback className="bg-emerald-500/10 text-emerald-600 text-[9px] font-bold">
                              {task.assigned_to ? (
                                <User className="w-3 h-3" />
                              ) : (
                                "+"
                              )}
                            </AvatarFallback>
                          </Avatar>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              ))}

              {addingTaskFor === phase.id ? (
                <div className="flex flex-col gap-2 rounded-2xl border border-emerald-500/40 bg-background p-3">
                  <input
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="Task title…"
                    className="w-full h-9 px-2.5 rounded-lg border border-border bg-background text-[13px] outline-none focus:border-emerald-500 placeholder:text-muted-foreground"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2.5 text-xs"
                      onClick={() => {
                        setAddingTaskFor(null);
                        setTaskTitle("");
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      className="h-8 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                      disabled={savingTask}
                      onClick={saveTask}
                    >
                      {savingTask ? "Saving…" : "Add task"}
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAddingTaskFor(phase.id);
                    setTaskTitle("");
                  }}
                  className="w-full flex items-center justify-center py-3 rounded-2xl border border-dashed border-border/70 text-muted-foreground hover:bg-muted/80 hover:text-emerald-600 transition-colors mt-2 text-xs font-semibold gap-2"
                >
                  <Plus className="w-4 h-4" /> Add Task
                </button>
              )}
            </div>
          </div>
        ))
      )}

      {addingPhase ? (
        <div className="min-w-[320px] max-w-[320px] flex flex-col gap-2 rounded-3xl border border-emerald-500/40 bg-muted/40 p-4 shrink-0 self-start">
          <span className="text-[12px] font-bold text-muted-foreground uppercase tracking-widest">
            New phase
          </span>
          <input
            value={phaseName}
            onChange={(e) => setPhaseName(e.target.value)}
            placeholder="e.g. Foundation"
            className="w-full h-10 px-3 rounded-xl border border-border bg-background text-[13px] font-semibold outline-none focus:border-emerald-500 placeholder:text-muted-foreground"
          />
          <div className="flex items-center justify-end gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setAddingPhase(false);
                setPhaseName("");
              }}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              disabled={savingPhase}
              onClick={savePhase}
            >
              {savingPhase ? "Saving…" : "Add phase"}
            </Button>
          </div>
        </div>
      ) : (
        phases.length > 0 && (
          <button
            type="button"
            onClick={() => setAddingPhase(true)}
            className="min-w-[120px] self-start flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border border-dashed border-border/70 text-muted-foreground hover:bg-muted/80 hover:text-emerald-600 transition-colors text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Phase
          </button>
        )
      )}
    </div>
  );
}
