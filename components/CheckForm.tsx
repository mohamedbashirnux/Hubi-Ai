"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "@/lib/format";
import { useI18n } from "./I18nProvider";

const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

export function CheckForm({ maxMb, limit, remaining }: { maxMb: number; limit: number; remaining: number }) {
  const { t } = useI18n();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<"upload" | "url">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Free the object URL when the preview changes.
  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function errorText(code: string) {
    const msg = (t.errors as Record<string, string>)[code] ?? t.errors.SERVER_ERROR;
    return format(msg, { mb: maxMb, limit });
  }

  function onFile(f: File | undefined) {
    setError(null);
    if (!f) return;
    // Quick checks in the browser for fast feedback; the server checks the real file type again.
    if (!ACCEPT.includes(f.type)) return setError(errorText("BAD_FILE_TYPE"));
    if (f.size > maxMb * 1024 * 1024) return setError(errorText("FILE_TOO_LARGE"));
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  function showUrlPreview() {
    setError(null);
    try {
      const u = new URL(url.trim());
      if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error();
      setPreview(u.toString());
    } catch {
      setError(errorText("BAD_URL"));
    }
  }

  function reset() {
    setFile(null);
    setPreview(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function submit() {
    setError(null);
    const body = new FormData();
    if (tab === "upload") {
      if (!file) return setError(errorText("NO_FILE"));
      body.append("file", file);
    } else {
      if (!url.trim()) return setError(errorText("BAD_URL"));
      body.append("url", url.trim());
    }

    setLoading(true);
    try {
      const res = await fetch("/api/check", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.id) {
        if (res.status === 401) return router.push("/login?next=/check");
        setError(errorText(data.error ?? "SERVER_ERROR"));
        setLoading(false);
        return;
      }
      router.push(`/r/${data.id}`);
    } catch {
      setError(errorText("NETWORK"));
      setLoading(false);
    }
  }

  const ready = tab === "upload" ? !!file : !!url.trim();

  return (
    <div className="mt-6 space-y-4">
      <div className="grid grid-cols-2 rounded-xl bg-slate-200 p-1 text-sm font-semibold">
        {(["upload", "url"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setTab(k);
              reset();
            }}
            className={`rounded-lg py-2 ${tab === k ? "bg-white shadow-sm" : "text-slate-600"}`}
          >
            {k === "upload" ? t.check.tabUpload : t.check.tabUrl}
          </button>
        ))}
      </div>

      {tab === "upload" ? (
        <label
          className={`relative flex min-h-56 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed bg-white text-center ${
            preview ? "border-transparent" : "border-slate-300 hover:border-brand-500"
          }`}
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local blob preview
            <img src={preview} alt="" className="max-h-96 w-full object-contain" />
          ) : (
            <div className="p-6">
              <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-2xl">📷</div>
              <p className="font-semibold">{t.check.choose}</p>
              <p className="mt-1 text-sm text-slate-500">{format(t.check.formats, { mb: maxMb })}</p>
            </div>
          )}
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT.join(",")}
            className="sr-only"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              type="url"
              inputMode="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setPreview(null);
              }}
              placeholder={t.check.urlPlaceholder}
              className="input"
            />
            <button type="button" onClick={showUrlPreview} className="btn-secondary shrink-0 px-4">
              {t.check.urlPreview}
            </button>
          </div>
          {preview && (
            <div className="overflow-hidden rounded-2xl bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element -- remote preview shown directly by the browser */}
              <img src={preview} alt="" className="max-h-96 w-full object-contain" referrerPolicy="no-referrer" />
            </div>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        {tab === "upload" && file && (
          <button type="button" onClick={reset} disabled={loading} className="btn-secondary">
            {t.check.change}
          </button>
        )}
        <button type="button" onClick={submit} disabled={!ready || loading} className="btn-primary flex-1 py-4 text-lg">
          {loading && <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />}
          {loading ? t.check.checking : t.check.submit}
        </button>
      </div>

      <p className="text-center text-sm text-slate-500">
        {format(t.check.remaining, { n: remaining, limit })}
        <br />
        <span className="text-xs">{t.check.cachedNote}</span>
      </p>
    </div>
  );
}
