import { useCallback } from "react";
import { useProjects } from "../api/project-queries";
import { type ProjectLook, projectColor, projectLook } from "./project-color";

/**
 * How each project is marked, by its id, for lists that hold only ids (tasks across projects, the roadmap): the
 * project's own colour and emoji once the projects have loaded.
 */
export function useProjectLook(): (projectId: string) => ProjectLook {
  const { projects } = useProjects();
  return useCallback(
    (projectId: string) => {
      const project = projects.find((candidate) => candidate.id === projectId);
      return project ? projectLook(project) : { color: projectColor(projectId), icon: null };
    },
    [projects],
  );
}
