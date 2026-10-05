// src/components/dashboard/SquadCard.tsx
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users } from "lucide-react";

export interface SquadCardData {
  id: string;
  name: string;
  description?: string | null;
  memberCount: number;
}

export function SquadCard({ squad }: { squad: SquadCardData }) {
  return (
    <Card className="bg-[#fffdf9]">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">{squad.name}</CardTitle>
          <Badge variant="secondary" className="flex items-center gap-1">
            <Users className="h-3 w-3" />
            {squad.memberCount}
          </Badge>
        </div>
        <CardDescription>{squad.description ?? "No description provided."}</CardDescription>
      </CardHeader>
    </Card>
  );
}
