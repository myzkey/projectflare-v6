import {
  BookOpenText,
  Columns3,
  GanttChart,
  LayoutDashboard,
  ListChecks,
  PlugZap,
  RadioTower,
  Settings,
  Users,
} from "lucide-react";
import type { NavigationView } from "@/shared/routing";

const icons: Record<NavigationView, typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  tasks: ListChecks,
  board: Columns3,
  plan: GanttChart,
  wiki: BookOpenText,
  integrations: RadioTower,
  plugins: PlugZap,
  members: Users,
  settings: Settings,
};

export function NavIcon({ view }: { view: NavigationView }) {
  const Icon = icons[view];
  return <Icon />;
}
