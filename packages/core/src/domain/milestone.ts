/** A point the project works toward (a release, a review), with the date it is due; tasks belong to one or none. */
export type Milestone = {
  id: string;
  project_id: string;
  name: string;
  /** YYYY-MM-DD, or null when it has no date yet. */
  due_on: string | null;
  created_at: string;
  updated_at: string;
  /** How many of the project's tasks are in it, and how many of those are done. */
  task_count?: number;
  done_count?: number;
};
