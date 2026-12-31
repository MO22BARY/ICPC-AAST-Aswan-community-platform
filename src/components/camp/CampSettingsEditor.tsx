// src/components/camp/CampSettingsEditor.tsx
"use client";

import { useState, type FormEvent } from "react";
import { Form } from "@/components/forms/form";
import { FormField } from "@/components/forms/form-field";
import { Switch } from "@/components/forms/switch";
import { EditorActions, EditorPanel } from "@/components/layout/editor-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { campSettingsSchema, type CampSettings } from "@/lib/camp";

/** Opening registration, the chats of the accepted, and what Level 2 asks for. */
export function CampSettingsEditor({
  settings,
  onClose,
  onSave,
  onForget,
}: {
  settings: CampSettings;
  onClose: () => void;
  onSave: (next: CampSettings) => Promise<void>;
  onForget: (() => void) | null;
}) {
  const [open, setOpen] = useState(settings.open);
  const [closesOn, setClosesOn] = useState(settings.closesOn ?? "");
  const [chat1, setChat1] = useState(settings.chats.level1);
  const [chat2, setChat2] = useState(settings.chats.level2);
  const [fromLevel1, setFromLevel1] = useState(String(settings.level2.fromLevel1));
  const [fromLevel2, setFromLevel2] = useState(String(settings.level2.fromLevel2));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = campSettingsSchema.safeParse({
      open,
      closesOn: closesOn || null,
      chats: { level1: chat1, level2: chat2 },
      // An emptied box is not a zero.
      level2: { fromLevel1: parseInt(fromLevel1, 10), fromLevel2: parseInt(fromLevel2, 10) },
    });
    if (!parsed.success) {
      setErrors(
        Object.fromEntries(
          parsed.error.issues.map((issue) => [
            issue.path.join("."),
            issue.path[0] === "level2" ? "Write a whole number." : issue.message,
          ])
        )
      );
      return;
    }
    setErrors({});
    setSaving(true);
    await onSave(parsed.data);
    setSaving(false);
  };

  const legend = "mb-3 text-[13px] font-bold text-gray-900 dark:text-gray-100";
  return (
    <EditorPanel
      title="Registration settings"
      onClose={onClose}
      className="duration-300 animate-in fade-in slide-in-from-top-3 motion-reduce:animate-none"
    >
      <Form onSubmit={save} noValidate className="space-y-5 text-xs">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-3">
            <Switch id="camp-open" checked={open} onChange={setOpen} label="Registration is open" />
            <span className="text-[13px] font-bold text-gray-900 dark:text-gray-100">
              {open ? "Open" : "Closed"}
              <span className="block text-xs font-normal text-gray-600 dark:text-gray-300">
                {open ? "Members can send requests." : "Nobody can send a request."}
              </span>
            </span>
          </div>
          <FormField label="Last day (Cairo)" error={errors.closesOn} className="w-full sm:w-52">
            <Input type="date" value={closesOn} onChange={(e) => setClosesOn(e.target.value)} className="font-mono text-xs" />
          </FormField>
        </div>

        <fieldset className="border-t border-gray-200 pt-4 dark:border-zinc-700">
          <legend className="sr-only">WhatsApp groups</legend>
          <p className={legend}>WhatsApp groups</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Level 1" error={errors["chats.level1"]} hint="Only accepted members see it.">
              <Input dir="ltr" type="url" value={chat1} onChange={(e) => setChat1(e.target.value)} placeholder="https://chat.whatsapp.com/..." />
            </FormField>
            <FormField label="Level 2" error={errors["chats.level2"]} hint="Turn on admin approval in WhatsApp too.">
              <Input dir="ltr" type="url" value={chat2} onChange={(e) => setChat2(e.target.value)} placeholder="https://chat.whatsapp.com/..." />
            </FormField>
          </div>
        </fieldset>

        <fieldset className="border-t border-gray-200 pt-4 dark:border-zinc-700">
          <legend className="sr-only">Who may ask for Level 2</legend>
          <p className={legend}>Who may ask for Level 2</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="In Level 1 now" error={errors["level2.fromLevel1"]} hint="Level 1 problems they must have solved.">
              <Input type="number" min={0} inputMode="numeric" value={fromLevel1} onChange={(e) => setFromLevel1(e.target.value)} className="font-mono" />
            </FormField>
            <FormField label="In Level 2 now" error={errors["level2.fromLevel2"]} hint="Level 2 problems they must have solved.">
              <Input type="number" min={0} inputMode="numeric" value={fromLevel2} onChange={(e) => setFromLevel2(e.target.value)} className="font-mono" />
            </FormField>
          </div>
        </fieldset>

        <EditorActions onCancel={onClose} submitLabel={saving ? "Saving..." : "Save"} busy={saving} />
      </Form>
      {onForget && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-3 text-xs dark:border-zinc-700">
          <span className="text-gray-600 dark:text-gray-300">After the camp, delete the numbers people gave.</span>
          <Button variant="ghost" size="sm" onClick={onForget} className="text-red-700 dark:text-red-400">
            Delete WhatsApp numbers
          </Button>
        </div>
      )}
    </EditorPanel>
  );
}
