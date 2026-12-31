// src/components/forms/season-field.tsx
"use client";

import { FormField } from "@/components/forms/form-field";
import { StatusPill } from "@/components/data-display/status-pill";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { COMMUNITY } from "@/config/community";
import { formatCairoDay } from "@/lib/profile-fields";
import { cairoDateString, labDayRangeUtc } from "@/lib/server-time";

const nameOf = (camp: boolean) => (camp ? COMMUNITY.season.fullName : COMMUNITY.season.previous);

/** What picking a season does to a sheet or a topic, on this day. */
function effectOf(camp: boolean, campStartsOn: string): string {
  const day = formatCairoDay(labDayRangeUtc(campStartsOn).start);
  const started = cairoDateString() >= campStartsOn;
  if (camp) {
    return `Only the ${COMMUNITY.season.name} groups see it${started ? "." : `, from ${day}. It is hidden until then.`}`;
  }
  return started
    ? "Stays open to its level. New solves add to the total XP only."
    : `Open to its level now. From ${day} new solves add to the total XP only.`;
}

/** Which season a sheet or a topic is for. Render it only when the camp has a start day. */
export function SeasonField({
  value,
  onChange,
  campStartsOn,
  labelClassName,
}: {
  /** Whether it is one of the camp's. */
  value: boolean;
  onChange: (camp: boolean) => void;
  campStartsOn: string;
  labelClassName?: string;
}) {
  return (
    <FormField label="Season" hint={effectOf(value, campStartsOn)} labelClassName={labelClassName}>
      <Select value={value ? "camp" : "past"} onValueChange={(picked) => onChange(picked === "camp")}>
        <SelectTrigger className="h-9 text-xs font-bold">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="camp">{nameOf(true)}</SelectItem>
          <SelectItem value="past">{nameOf(false)}</SelectItem>
        </SelectContent>
      </Select>
    </FormField>
  );
}

export function SeasonPill({ camp }: { camp: boolean }) {
  return <StatusPill color={camp ? "sky" : "neutral"}>{camp ? COMMUNITY.season.name : COMMUNITY.season.previous}</StatusPill>;
}
