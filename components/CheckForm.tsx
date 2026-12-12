"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UploadIcon } from "lucide-react";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

export function CheckForm({ maxMb, limit, remaining }: { maxMb: number; limit: number; remaining: number }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<"upload" | "url">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);

  // Free the object URL when the preview changes.
  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function fail(code: Parameters<typeof errorMessage>[0]) {
    setError(errorMessage(code, { maxMb, limit }));
  }

  function onFile(f: File | undefined) {
    setError(null);
    if (!f) return;
    // Quick checks in the browser for fast feedback; the server checks the real file type again.
    if (!ACCEPT.includes(f.type)) return fail("BAD_FILE_TYPE");
    if (f.size > maxMb * 1024 * 1024) return fail("FILE_TOO_LARGE");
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
      fail("BAD_URL");
    }
  }

  function reset() {
    setFile(null);
    setPreview(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const body = new FormData();
    if (tab === "upload") {
      if (!file) return fail("NO_FILE");
      body.append("file", file);
    } else {
      if (!url.trim()) return fail("BAD_URL");
      body.append("url", url.trim());
    }

    setLoading(true);
    try {
      const res = await fetch("/api/check", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.id) return router.push(`/r/${data.id}`);
      if (res.status === 401) return router.push("/login?next=/check");
      fail(data.error ?? "SERVER_ERROR");
    } catch {
      fail("NETWORK");
    }
    setLoading(false);
  }

  const ready = tab === "upload" ? !!file : !!url.trim();

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Tabs
        value={tab}
        onValueChange={(v) => {
          setTab(v as "upload" | "url");
          reset();
        }}
        className="gap-4"
      >
        <TabsList>
          <TabsTrigger value="upload" disabled={loading} className="px-3">
            Upload
          </TabsTrigger>
          <TabsTrigger value="url" disabled={loading} className="px-3">
            Link
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upload">
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (!loading) onFile(e.dataTransfer.files[0]);
            }}
            className={cn(
              "flex min-h-64 cursor-pointer flex-col items-center justify-center rounded-lg border text-center transition-colors has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
              preview ? "bg-muted/50 p-2" : "border-dashed border-muted-foreground/50 p-6 hover:bg-muted/50",
              dragging && "border-ring bg-muted",
            )}
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local blob preview
              <img src={preview} alt="Selected image" className="max-h-96 max-w-full rounded-md object-contain" />
            ) : (
              <>
                <UploadIcon className="mb-3 size-5 text-muted-foreground" />
                <span className="font-medium">Choose an image or drop it here</span>
                <span className="mt-1 text-muted-foreground">JPG, PNG or WEBP, up to {maxMb} MB</span>
              </>
            )}
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT.join(",")}
              className="sr-only"
              disabled={loading}
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </label>
        </TabsContent>

        <TabsContent value="url" className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="image-url">Image link</FieldLabel>
            <div className="flex gap-2">
              <Input
                id="image-url"
                type="url"
                value={url}
                disabled={loading}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setPreview(null);
                }}
                placeholder="https://example.com/photo.jpg"
              />
              <Button type="button" variant="outline" size="lg" onClick={showUrlPreview} disabled={loading}>
                Preview
              </Button>
            </div>
          </Field>
          {preview && (
            <div className="flex justify-center rounded-lg border bg-muted/50 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- remote preview shown directly by the browser */}
              <img
                src={preview}
                alt="Image from the link"
                className="max-h-96 max-w-full rounded-md object-contain"
                referrerPolicy="no-referrer"
                onError={() => {
                  setPreview(null);
                  setError("Couldn't show a preview for that link. Make sure it points straight to an image.");
                }}
              />
            </div>
          )}
        </TabsContent>
      </Tabs>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={!ready || loading}>
          {loading && <Spinner />}
          {loading ? "Checking" : "Check image"}
        </Button>
        {tab === "upload" && file && (
          <Button type="button" variant="ghost" size="lg" onClick={reset} disabled={loading}>
            Remove
          </Button>
        )}
        <p className="ml-auto text-sm text-muted-foreground tabular-nums">
          {remaining} of {limit} checks left today
        </p>
      </div>
    </form>
  );
}
