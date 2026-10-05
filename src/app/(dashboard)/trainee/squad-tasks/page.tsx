// src/app/(dashboard)/trainee/squad-tasks/page.tsx
import { WorkspaceTasksView } from "@/components/workspace/WorkspaceTasksView";

export const metadata = {
  title: "Group Training Sheets | ICPC AAST Aswan",
  description: "Targeted problem sheets assigned specifically to your community training group.",
};

export default function TraineeSquadTasksPage() {
  return <WorkspaceTasksView initialMode="SQUAD" />;
}
