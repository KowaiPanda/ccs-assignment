"use client";

import { useCallback, useMemo, useState } from "react";
import { hashText } from "@/lib/hash";

export default function HashPlayground() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [md5, setMd5] = useState<{ hash: string; time: number } | null>(null);
  const [sha, setSha] = useState<{ hash: string; time: number } | null>(null);

  const length = useMemo(() => new TextEncoder().encode(text).byteLength, [text]);

  const run = useCallback(async (algo: "MD5" | "SHA-256") => {
    setBusy(true);
    try {
      const res = await hashText(text, algo);
      if (algo === "MD5") setMd5({ hash: res.hashHex, time: res.durationMs });
      else setSha({ hash: res.hashHex, time: res.durationMs });
    } finally {
      setBusy(false);
    }
  }, [text]);

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white/70 p-5 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/60">
      <h2 className="mb-3 text-lg font-semibold">Interactive Test</h2>
      <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">Enter plaintext and hash it using MD5 or SHA-256.</p>
      <textarea
        className="h-24 w-full resize-y rounded-xl border border-zinc-300 bg-white p-3 text-sm outline-none focus:border-[#007BFF] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
        placeholder="Type your plaintext here..."
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Plaintext input"
      />
      <div className="mt-2 text-xs text-zinc-500">Length: {length.toLocaleString()} bytes</div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          className="btn-md5 px-4 py-2 text-sm disabled:opacity-60"
          onClick={() => run("MD5")}
          disabled={busy || !text}
          aria-label="Hash with MD5"
        >
          Hash with MD5
        </button>
        <button
          className="btn-sha px-4 py-2 text-sm disabled:opacity-60"
          onClick={() => run("SHA-256")}
          disabled={busy || !text}
          aria-label="Hash with SHA-256"
        >
          Hash with SHA-256
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <ResultCard title="MD5 Result" color="#E74C3C" result={md5} />
        <ResultCard title="SHA-256 Result" color="#2ECC71" result={sha} />
      </div>
    </section>
  );
}

function ResultCard({ title, color, result }: { title: string; color: string; result: { hash: string; time: number } | null }) {
  return (
    <div className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="mb-2 flex items-center gap-2">
        <div className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
        <h3 className="text-sm font-semibold">{title}</h3>
      </div>
      {result ? (
        <>
          <div className="code-box text-xs" aria-live="polite">{result.hash}</div>
          <div className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">Execution time: {result.time.toFixed(2)} ms • Hash length: {result.hash.length} chars</div>
          <button
            className="mt-2 rounded-md border border-zinc-300 px-2 py-1 text-xs hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
            onClick={() => navigator.clipboard.writeText(result.hash)}
            aria-label="Copy hash to clipboard"
          >
            Copy
          </button>
        </>
      ) : (
        <div className="text-xs text-zinc-500">No result yet.</div>
      )}
    </div>
  );
}


