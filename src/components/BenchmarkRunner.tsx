"use client";

import { useCallback, useMemo, useState } from "react";
import FileDrop from "./FileDrop";
import ResultsChart from "./ResultsChart";
import ResultsMemoryChart from "./ResultsMemoryChart";
import ResultsBarChart from "./ResultsBarChart";
import { hashFile, hashText, type Algorithm } from "@/lib/hash";
import type { BenchmarkResult } from "@/types";

type QueueItem = { kind: "file"; file: File } | { kind: "text"; label: string; text: string };

const defaultSizes = [1 * 1024, 256 * 1024, 1024 * 1024, 5 * 1024 * 1024];

export default function BenchmarkRunner() {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [runsPerItem, setRunsPerItem] = useState(1);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<BenchmarkResult[]>([]);
  const [customText, setCustomText] = useState("");
  const [customSizeValue, setCustomSizeValue] = useState<number>(1);
  const [customSizeUnit, setCustomSizeUnit] = useState<"B" | "KB" | "MB" | "GB">("MB");
  const [activeTab, setActiveTab] = useState<"time" | "memory" | "bar-time" | "bar-throughput">("time");
  const [scaleType, setScaleType] = useState<"linear" | "log">("linear");
  const [sortKey, setSortKey] = useState<"size" | "md5" | "sha" | "throughput">("size");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const onFiles = useCallback((files: File[]) => {
    setQueue((q) => [...q, ...files.map((f) => ({ kind: "file", file: f }) as QueueItem)]);
  }, []);

  const addCustomText = useCallback(() => {
    if (!customText.trim()) return;
    setQueue((q) => [...q, { kind: "text", label: `Text(${customText.length})`, text: customText }]);
    setCustomText("");
  }, [customText]);

  const generateSamples = useCallback((sizes: number[] = defaultSizes) => {
    const blobs = sizes.map((s) => new File([new Uint8Array(makeRandomBytes(s))], `sample_${s}.bin`));
    onFiles(blobs);
  }, [onFiles]);

  const clearQueue = useCallback(() => setQueue([]), []);
  const clearResults = useCallback(() => setResults([]), []);

  const runForItem = useCallback(async (item: QueueItem) => {
    const label = item.kind === "file" ? item.file.name : item.label;
    const sizeBytes = item.kind === "file" ? item.file.size : new TextEncoder().encode(item.text).byteLength;

    const md5Stats = await runMultiple(runsPerItem, async () =>
      item.kind === "file" ? hashFile(item.file, "MD5") : hashText(item.text, "MD5")
    );
    const shaStats = await runMultiple(runsPerItem, async () =>
      item.kind === "file" ? hashFile(item.file, "SHA-256") : hashText(item.text, "SHA-256")
    );

    const md5Avg = average(md5Stats.map((s) => s.durationMs));
    const shaAvg = average(shaStats.map((s) => s.durationMs));
    const diffPercent = md5Avg > 0 ? ((shaAvg - md5Avg) / md5Avg) * 100 : undefined;

    const md5Peak = averageNullable(md5Stats.map((s) => s.memoryPeakMB));
    const shaPeak = averageNullable(shaStats.map((s) => s.memoryPeakMB));

    const md5ThroughputMBps = sizeBytes / (1024 * 1024) / (md5Avg / 1000);
    const shaThroughputMBps = sizeBytes / (1024 * 1024) / (shaAvg / 1000);

    return {
      id: `${label}-${sizeBytes}-${Date.now()}`,
      label,
      sizeBytes,
      md5: { timeMs: md5Avg, memoryMB: averageNullable(md5Stats.map((s) => s.memoryUsedMB)), hashLen: md5Stats[0]?.hashHex.length },
      sha256: { timeMs: shaAvg, memoryMB: averageNullable(shaStats.map((s) => s.memoryUsedMB)), hashLen: shaStats[0]?.hashHex.length },
      diffPercent,
      md5ThroughputMBps,
      shaThroughputMBps,
      md5PeakMB: md5Peak,
      shaPeakMB: shaPeak,
    } satisfies BenchmarkResult;
  }, [runsPerItem]);

  const runAll = useCallback(async () => {
    if (!queue.length) return;
    setBusy(true);
    try {
      const out: BenchmarkResult[] = [];
      for (const item of queue) {
        const res = await runForItem(item);
        out.push(res);
        setResults((prev) => [...prev, res]);
      }
    } finally {
      setBusy(false);
    }
  }, [queue, runForItem]);

  const createAndRunCustomFile = useCallback(async () => {
    const sizeBytes = toBytes(customSizeValue, customSizeUnit);
    if (!sizeBytes || sizeBytes < 1) return;
    // Cap size to avoid crashing the tab; file is generated in chunks
    const maxBytes = 1024 * 1024 * 1024; // 1GB safety cap
    const finalSize = Math.min(sizeBytes, maxBytes);
    const file = new File(makeRandomBlobParts(finalSize), `custom_${finalSize}.bin`);
    const item: QueueItem = { kind: "file", file };
    setBusy(true);
    try {
      const res = await runForItem(item);
      setResults((prev) => [...prev, res]);
    } finally {
      setBusy(false);
    }
  }, [customSizeValue, customSizeUnit, runForItem]);

  const chartData = useMemo(() => {
    return {
      md5: results.map((r) => ({ x: r.sizeBytes, y: r.md5.timeMs })),
      sha256: results.map((r) => ({ x: r.sizeBytes, y: r.sha256.timeMs })),
    };
  }, [results]);

  const memoryData = useMemo(() => {
    return {
      md5: results
        .filter((r) => typeof r.md5PeakMB === "number")
        .map((r) => ({ x: r.sizeBytes, y: r.md5PeakMB as number })),
      sha256: results
        .filter((r) => typeof r.shaPeakMB === "number")
        .map((r) => ({ x: r.sizeBytes, y: r.shaPeakMB as number })),
    };
  }, [results]);

  const sortedResults = useMemo(() => {
    const copy = [...results];
    copy.sort((a, b) => {
      let av = 0, bv = 0;
      switch (sortKey) {
        case "size": av = a.sizeBytes; bv = b.sizeBytes; break;
        case "md5": av = a.md5.timeMs; bv = b.md5.timeMs; break;
        case "sha": av = a.sha256.timeMs; bv = b.sha256.timeMs; break;
        case "throughput": av = a.md5ThroughputMBps ?? 0; bv = b.shaThroughputMBps ?? 0; break;
      }
      return sortDir === "asc" ? av - bv : bv - av;
    });
    return copy;
  }, [results, sortKey, sortDir]);

  const onToggleSort = useCallback((next: "size" | "md5" | "sha" | "throughput") => {
    setSortKey((prevKey) => {
      if (prevKey === next) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
        return prevKey;
      }
      setSortDir("asc");
      return next;
    });
  }, []);

  return (
    <div className="flex w-full flex-col gap-6">
      <section className="rounded-2xl border border-zinc-200 bg-white/70 p-5 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/60">
        <h2 className="mb-3 text-lg font-semibold">Inputs</h2>
        <div className="grid grid-cols-1 gap-4">
          <FileDrop onFiles={onFiles} />
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <input
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                placeholder="Enter custom text"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
              />
              <button
                className="rounded-xl bg-black px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                onClick={addCustomText}
              >
                Add
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={customSizeValue}
                  onChange={(e) => setCustomSizeValue(Number(e.target.value) || 1)}
                  className="w-28 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
                <select
                  value={customSizeUnit}
                  onChange={(e) => setCustomSizeUnit(e.target.value as any)}
                  className="rounded-xl border border-zinc-300 bg-white px-2 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  <option value="B">B</option>
                  <option value="KB">KB</option>
                  <option value="MB">MB</option>
                  <option value="GB">GB</option>
                </select>
              </div>
              <button
                className="rounded-full bg-black px-3 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                onClick={createAndRunCustomFile}
                disabled={busy}
              >
                Create file & run
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                className="rounded-full border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
                onClick={() => generateSamples()}
              >
                Generate sample files
              </button>
              <button
                className="rounded-full border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
                onClick={clearQueue}
              >
                Clear inputs
              </button>
            </div>
            <div className="flex items-center gap-3">
              <label className="text-sm text-zinc-600 dark:text-zinc-400">Runs per input:</label>
              <input
                type="number"
                min={1}
                max={10}
                value={runsPerItem}
                onChange={(e) => setRunsPerItem(Number(e.target.value) || 1)}
                className="w-20 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
          {queue.length ? `${queue.length} input(s) queued` : "No inputs yet"}
        </div>

        <div className="mt-4 flex gap-2">
          <button
            disabled={busy || !queue.length}
            onClick={runAll}
            className="rounded-xl bg-black px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-black"
          >
            {busy ? "Running..." : "Run benchmark"}
          </button>
          <button
            onClick={clearResults}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            Clear results
          </button>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Performance</h2>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-full border border-zinc-300 p-1 text-xs dark:border-zinc-700">
              <button
                onClick={() => setActiveTab("time")}
                className={(activeTab === "time" ? "bg-black text-white dark:bg-white dark:text-black " : "") + "rounded-full px-3 py-1"}
              >
                Time
              </button>
              <button
                onClick={() => setActiveTab("memory")}
                className={(activeTab === "memory" ? "bg-black text-white dark:bg-white dark:text-black " : "") + "rounded-full px-3 py-1"}
              >
                Memory
              </button>
              <button
                onClick={() => setActiveTab("bar-time")}
                className={(activeTab === "bar-time" ? "bg-black text-white dark:bg-white dark:text-black " : "") + "rounded-full px-3 py-1"}
              >
                Bar (Time)
              </button>
              <button
                onClick={() => setActiveTab("bar-throughput")}
                className={(activeTab === "bar-throughput" ? "bg-black text-white dark:bg-white dark:text-black " : "") + "rounded-full px-3 py-1"}
              >
                Bar (MB/s)
              </button>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-300 px-2 py-1 text-xs dark:border-zinc-700">
              <span>Scale</span>
              <select
                value={scaleType}
                onChange={(e) => setScaleType(e.target.value as any)}
                className="rounded-md bg-transparent px-1 outline-none"
              >
                <option value="linear">Linear</option>
                <option value="log">Log</option>
              </select>
            </div>
          </div>
        </div>

        {activeTab === "time" && (
          <ResultsChart data={chartData} scaleType={scaleType} yTitle="Time (ms)" />
        )}
        {activeTab === "memory" && (
          <ResultsMemoryChart data={memoryData} scaleType={scaleType} />
        )}
        {activeTab === "bar-time" && (
          <ResultsBarChart
            labels={results.map((r) => r.label)}
            md5Values={results.map((r) => r.md5.timeMs)}
            shaValues={results.map((r) => r.sha256.timeMs)}
            yTitle="Time (ms)"
          />
        )}
        {activeTab === "bar-throughput" && (
          <ResultsBarChart
            labels={results.map((r) => r.label)}
            md5Values={results.map((r) => r.md5ThroughputMBps ?? 0)}
            shaValues={results.map((r) => r.shaThroughputMBps ?? 0)}
            yTitle="Throughput (MB/s)"
          />
        )}

        <div className="flex items-center justify-between">
          <h3 className="text-base font-medium">Runs</h3>
          <div className="flex gap-2">
            <button
              onClick={() => exportJSON(results)}
              className="rounded-full border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              Export JSON
            </button>
            <button
              onClick={() => exportCSV(results)}
              className="rounded-full border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              Export CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-left dark:border-zinc-800">
                <th className="py-2 pr-4 font-medium cursor-pointer" onClick={() => onToggleSort("size")}>Input</th>
                <th className="py-2 pr-4 font-medium cursor-pointer" onClick={() => onToggleSort("size")}>Size</th>
                <th className="py-2 pr-4 font-medium cursor-pointer" onClick={() => onToggleSort("md5")}>MD5 (ms)</th>
                <th className="py-2 pr-4 font-medium cursor-pointer" onClick={() => onToggleSort("sha")}>SHA-256 (ms)</th>
                <th className="py-2 pr-4 font-medium">MD5 Hash Len</th>
                <th className="py-2 pr-4 font-medium">SHA-256 Hash Len</th>
                <th className="py-2 pr-4 font-medium">Δ Time %</th>
                <th className="py-2 pr-4 font-medium">MD5 Peak (MB)</th>
                <th className="py-2 pr-4 font-medium">SHA Peak (MB)</th>
                <th className="py-2 pr-4 font-medium cursor-pointer" onClick={() => onToggleSort("throughput")}>MD5 MB/s</th>
                <th className="py-2 pr-4 font-medium">SHA MB/s</th>
              </tr>
            </thead>
            <tbody>
              {sortedResults.map((r) => (
                <tr key={r.id} className="border-b border-zinc-100 dark:border-zinc-900/50">
                  <td className="py-2 pr-4">{r.label}</td>
                  <td className="py-2 pr-4">{formatBytes(r.sizeBytes)}</td>
                  <td className="py-2 pr-4">{r.md5.timeMs.toFixed(2)}</td>
                  <td className="py-2 pr-4">{r.sha256.timeMs.toFixed(2)}</td>
                  <td className="py-2 pr-4">{r.md5.hashLen ?? "—"}</td>
                  <td className="py-2 pr-4">{r.sha256.hashLen ?? "—"}</td>
                  <td className="py-2 pr-4">
                    {typeof r.diffPercent === "number" ? (
                      <div className="flex items-center gap-2">
                        <div className="relative h-2 w-24 rounded-full bg-zinc-200 dark:bg-zinc-800" aria-label="Difference bar">
                          <div
                            className="absolute left-0 top-0 h-2 rounded-full"
                            style={{
                              width: `${Math.min(100, Math.abs(r.diffPercent)).toFixed(0)}%`,
                              backgroundColor: r.diffPercent >= 0 ? "#E74C3C" : "#2ECC71",
                            }}
                          />
                        </div>
                        <span className={"text-xs " + (r.diffPercent >= 0 ? "text-[#E74C3C]" : "text-[#2ECC71]")}>{r.diffPercent.toFixed(1)}%</span>
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="py-2 pr-4">{formatMaybe(r.md5PeakMB)}</td>
                  <td className="py-2 pr-4">{formatMaybe(r.shaPeakMB)}</td>
                  <td className="py-2 pr-4">{formatMaybe(r.md5ThroughputMBps)}</td>
                  <td className="py-2 pr-4">{formatMaybe(r.shaThroughputMBps)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

async function runMultiple<T>(n: number, fn: () => Promise<T>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < n; i++) out.push(await fn());
  return out;
}

function average(nums: number[]): number {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function averageNullable(nums: Array<number | undefined>): number | undefined {
  const filtered = nums.filter((n): n is number => typeof n === "number");
  if (!filtered.length) return undefined;
  return average(filtered);
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

function formatMaybe(n?: number): string {
  return typeof n === "number" && isFinite(n) ? n.toFixed(2) : "—";
}

function toBytes(value: number, unit: "B" | "KB" | "MB" | "GB"): number {
  const k = 1024;
  switch (unit) {
    case "B":
      return Math.floor(value);
    case "KB":
      return Math.floor(value * k);
    case "MB":
      return Math.floor(value * k * k);
    case "GB":
      return Math.floor(value * k * k * k);
    default:
      return value;
  }
}

function makeRandomBytes(length: number): Uint8Array {
  const buffer = new ArrayBuffer(length);
  const out = new Uint8Array(buffer);
  const max = 65536; // Web Crypto limit per call
  for (let offset = 0; offset < out.length; offset += max) {
    const end = Math.min(offset + max, out.length);
    crypto.getRandomValues(out.subarray(offset, end));
  }
  return out;
}

function makeRandomBlobParts(total: number, chunkSize = 4 * 1024 * 1024): BlobPart[] {
  const parts: BlobPart[] = [];
  for (let offset = 0; offset < total; offset += chunkSize) {
    const size = Math.min(chunkSize, total - offset);
    const bytes = makeRandomBytes(size);
    // Ensure we always push an ArrayBuffer, not SharedArrayBuffer, as BlobPart
    parts.push(new Uint8Array(bytes).buffer);
  }
  return parts;
}

function exportJSON(rows: any[]) {
  const blob = new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "hash-benchmark.json";
  a.click();
  URL.revokeObjectURL(url);
}

function exportCSV(rows: BenchmarkResult[]) {
  const header = [
    "label",
    "sizeBytes",
    "md5_timeMs",
    "sha256_timeMs",
    "md5_memoryMB",
    "sha256_memoryMB",
  ].join(",");
  const body = rows
    .map((r) => [
      escapeCsv(r.label),
      r.sizeBytes,
      r.md5.timeMs.toFixed(3),
      r.sha256.timeMs.toFixed(3),
      r.md5.memoryMB ?? "",
      r.sha256.memoryMB ?? "",
    ].join(","))
    .join("\n");
  const csv = header + "\n" + body;
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "hash-benchmark.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function escapeCsv(s: string): string {
  if (s.includes(",") || s.includes("\"")) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}