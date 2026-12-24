/** A kind of work in a project (design, build, docs); a task is in one or none. */
export type TaskCategory = {
  id: string;
  project_id: string;
  name: string;
  /** #rrggbb. */
  color: string;
  created_at: string;
  updated_at: string;
  /** How many of the project's tasks are in it. */
  task_count?: number;
};
