// src/app/(dashboard)/trainee/roadmap/page.tsx
import { WorkspaceTasksView } from "@/components/workspace/WorkspaceTasksView";

export const metadata = {
  title: "Global Roadmap Sheets | ICPC AAST Aswan",
  description: "Global curriculum problem sheets categorized by competitive programming levels.",
};

export default function TraineeRoadmapPage() {
  return <WorkspaceTasksView initialMode="GLOBAL" />;
}
