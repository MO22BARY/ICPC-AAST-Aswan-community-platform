// src/components/feedback/confirm-dialog.tsx
"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Question {
  title: string;
  /** What is lost, in full: this is the last thing read before it happens. */
  body?: string;
  action: string;
  /** For a big step that loses nothing, so its button is not drawn in red. */
  safe?: boolean;
}

let ask: ((question: Question, answer: (yes: boolean) => void) => void) | null = null;

/** Asks before something that cannot be undone. Resolves false when it is closed. */
export function confirmAction(question: Question): Promise<boolean> {
  return new Promise((resolve) => (ask ? ask(question, resolve) : resolve(false)));
}

/** Mounted once, in `Providers`. */
export function ConfirmDialogHost() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<{
    question: Question;
    answer: (yes: boolean) => void;
  } | null>(null);

  useEffect(() => {
    ask = (question, answer) => {
      setCurrent({ question, answer });
      setOpen(true);
    };
    return () => {
      ask = null;
    };
  }, []);

  const close = (yes: boolean) => {
    current?.answer(yes);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close(false)}>
      <DialogContent className="max-w-[calc(100vw-2rem)] rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="pr-6 text-base leading-snug">{current?.question.title}</DialogTitle>
          <DialogDescription className="text-[13px] leading-relaxed">
            {current?.question.body ?? "This cannot be undone."}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button variant={current?.question.safe ? "primaryBlue" : "destructive"} size="sm" onClick={() => close(true)}>
            {current?.question.action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
