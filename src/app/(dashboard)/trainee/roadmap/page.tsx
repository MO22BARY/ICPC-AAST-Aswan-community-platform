// src/app/(dashboard)/trainee/roadmap/page.tsx
import { WorkspaceTasksView } from "@/components/workspace/WorkspaceTasksView";

export const metadata = {
  title: "Training Sheets | ICPC AAST Aswan",
  description: "Problem sheets for your level. Solve them on Codeforces and your XP syncs automatically.",
};

export default function TraineeSheetsPage() {
  return <WorkspaceTasksView />;
}
