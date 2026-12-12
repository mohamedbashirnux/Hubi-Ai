"use client";

import { useState } from "react";
import { CheckIcon, LinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyLinkButton() {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 2500);
  }

  return (
    <Button type="button" variant="outline" size="lg" onClick={copy}>
      {status === "copied" ? <CheckIcon /> : <LinkIcon />}
      <span aria-live="polite">
        {status === "copied" ? "Link copied" : status === "failed" ? "Couldn't copy" : "Copy link"}
      </span>
    </Button>
  );
}
