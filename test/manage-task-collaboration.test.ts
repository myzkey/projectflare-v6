import { describe, expect, it, vi } from "vitest";
import {
  createTaskDependencyUseCase,
  listTaskCommentsUseCase,
} from "../packages/core/src/application/usecases/manage-task-collaboration";
import { ApplicationError } from "../packages/core/src/domain/errors";
import type { TaskComment } from "../packages/core/src/domain/task-collaboration";
import type { TaskCollaborationUseCasePorts } from "../packages/core/src/ports/task-collaboration";

function createPorts() {
  const comments: TaskComment[] = Array.from({ length: 75 }, (_, index) => ({
    id: `comment_${index}`,
    task_id: "task_1",
    author_user_id: "user_1",
    author_name: "Local",
    body: `Comment ${index}`,
    created_at: `2026-06-11T00:${String(index).padStart(2, "0")}:00.000Z`,
    updated_at: `2026-06-11T00:${String(index).padStart(2, "0")}:00.000Z`,
  }));

  const ports: TaskCollaborationUseCasePorts = {
    ids: { create: vi.fn(() => "comment_new") },
    clock: { now: vi.fn(() => "2026-06-11T00:00:00.000Z") },
    collaboration: {
      listProjectDependencies: vi.fn(async () => []),
      listTaskDependencies: vi.fn(async () => []),
      createDependency: vi.fn(async () => undefined),
      findTaskProjectId: vi.fn(async (taskId: string) => (taskId.startsWith("foreign") ? "project_2" : "project_1")),
      listComments: vi.fn(async (_taskId, options) => comments.slice(0, options.limit)),
      createComment: vi.fn(async () => undefined),
      findComment: vi.fn(async () => null),
      updateComment: vi.fn(async () => undefined),
      findTaskNotificationTarget: vi.fn(async () => null),
    },
  };

  return ports;
}

describe("task collaboration use cases", () => {
  it("defaults comment listing to the latest 20 entries", async () => {
    const ports = createPorts();

    const comments = await listTaskCommentsUseCase({ taskId: "task_1" }, ports);

    expect(comments).toHaveLength(20);
    expect(ports.collaboration.listComments).toHaveBeenCalledWith("task_1", { limit: 20, before: null });
  });

  it("caps requested comment listing at 50 entries", async () => {
    const ports = createPorts();

    const comments = await listTaskCommentsUseCase({ taskId: "task_1", limit: 100 }, ports);

    expect(comments).toHaveLength(50);
    expect(ports.collaboration.listComments).toHaveBeenCalledWith("task_1", { limit: 50, before: null });
  });
});

describe("task dependency isolation", () => {
  it("refuses a dependency on a task of another project", async () => {
    const ports = createPorts();

    await expect(
      createTaskDependencyUseCase({ taskId: "task_1", dependsOnTaskId: "foreign_task" }, ports),
    ).rejects.toEqual(new ApplicationError("dependency_must_be_in_same_project", 400));
    expect(ports.collaboration.createDependency).not.toHaveBeenCalled();
  });
});
