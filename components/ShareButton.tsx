"use client";

import { useState } from "react";
import { useI18n } from "./I18nProvider";

export function ShareButton() {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = window.location.href;
    try {
      // Native share sheet on phones (WhatsApp, Telegram...), otherwise copy the link.
      if (navigator.share) {
        await navigator.share({ title: "Hubi", url });
        return;
      }
      await navigator.clipboard.writeText(url);
    } catch {
      return; // user cancelled the share sheet
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <button type="button" onClick={share} className="btn-secondary flex-1">
      🔗 {copied ? t.result.copied : t.result.share}
    </button>
  );
}
