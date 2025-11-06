export type Algorithm = "MD5" | "SHA-256";

export type BenchmarkResult = {
  id: string;
  label: string;
  sizeBytes: number;
  md5: { timeMs: number; memoryMB?: number; hashLen?: number };
  sha256: { timeMs: number; memoryMB?: number; hashLen?: number };
  diffPercent?: number;
  md5ThroughputMBps?: number;
  shaThroughputMBps?: number;
  md5PeakMB?: number;
  shaPeakMB?: number;
};


