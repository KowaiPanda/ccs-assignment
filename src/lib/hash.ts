"use client";

import SparkMD5 from "spark-md5";

export type Algorithm = "MD5" | "SHA-256";

export type HashStats = {
  algorithm: Algorithm;
  bytesProcessed: number;
  durationMs: number;
  hashHex: string;
  memoryUsedMB?: number;
  memoryPeakMB?: number;
};

// Memory tracking utilities
interface MemorySnapshot {
  used: number;
  timestamp: number;
}

class MemoryTracker {
  private baseline: number;
  private peak: number;
  private supported: boolean;
  private samples: number[];

  constructor() {
    this.supported = this.isMemoryAPIAvailable();
    this.baseline = this.supported ? this.getCurrentUsage() : 0;
    this.peak = this.baseline;
    this.samples = [];
  }

  private isMemoryAPIAvailable(): boolean {
    return typeof performance !== 'undefined' && 
           'memory' in performance && 
           'usedJSHeapSize' in (performance as any).memory;
  }

  private getCurrentUsage(): number {
    if (!this.supported) return 0;
    return (performance as any).memory.usedJSHeapSize;
  }

  track(): void {
    if (!this.supported) return;
    const current = this.getCurrentUsage();
    this.samples.push(current);
    if (current > this.peak) {
      this.peak = current;
    }
  }

  getStats(): { usedMB?: number; peakMB?: number } {
    if (!this.supported) {
      return { usedMB: undefined, peakMB: undefined };
    }
    
    // Force one final measurement
    this.track();
    
    // Calculate peak from all samples
    const maxSample = this.samples.length > 0 ? Math.max(...this.samples) : this.peak;
    const final = this.getCurrentUsage();
    
    // Use the highest value we've seen
    const actualPeak = Math.max(this.peak, maxSample, final);
    
    // Calculate deltas from baseline
    const peakDelta = actualPeak - this.baseline;
    const finalDelta = final - this.baseline;
    
    return {
      usedMB: finalDelta / (1024 * 1024),
      peakMB: Math.max(peakDelta, 0) / (1024 * 1024) // Ensure non-negative
    };
  }
}

export async function hashArrayBufferSHA256(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  const bytes = new Uint8Array(digest);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hashArrayBufferMD5(buffer: ArrayBuffer): Promise<string> {
  const spark = new SparkMD5.ArrayBuffer();
  spark.append(buffer);
  return spark.end();
}

export async function hashFile(
  file: File,
  algorithm: Algorithm,
  chunkSize = 2 * 1024 * 1024 // 2MB chunks for better performance
): Promise<HashStats> {
  const memTracker = new MemoryTracker();
  const startTime = performance.now();

  let bytesProcessed = 0;
  let hashHex = "";

  try {
    if (algorithm === "MD5") {
      // MD5 with true streaming - only one chunk in memory at a time
      const spark = new SparkMD5.ArrayBuffer();
      
      for (let offset = 0; offset < file.size; offset += chunkSize) {
        const chunk = file.slice(offset, offset + chunkSize);
        const buf = await chunk.arrayBuffer();
        spark.append(buf);
        bytesProcessed += buf.byteLength;
        memTracker.track();
        
        // Allow garbage collection between chunks
        if (offset % (chunkSize * 10) === 0) {
          await new Promise(resolve => setTimeout(resolve, 0));
        }
      }
      
      hashHex = spark.end();
      memTracker.track();
      
    } else {
      // SHA-256 with optimized chunked processing
      // Web Crypto API requires full buffer, but we optimize memory usage
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      
      // Read all chunks
      for (let offset = 0; offset < file.size; offset += chunkSize) {
        const chunk = file.slice(offset, offset + chunkSize);
        const buf = await chunk.arrayBuffer();
        chunks.push(new Uint8Array(buf));
        totalBytes += buf.byteLength;
        bytesProcessed += buf.byteLength;
        memTracker.track();
      }
      
      // Concatenate efficiently
      const combined = new Uint8Array(totalBytes);
      let position = 0;
      
      for (const chunk of chunks) {
        combined.set(chunk, position);
        position += chunk.length;
        memTracker.track();
      }
      
      // Clear chunks array to help GC
      chunks.length = 0;
      memTracker.track();
      
      // Compute hash
      hashHex = await hashArrayBufferSHA256(combined.buffer);
      memTracker.track();
    }
    
  } catch (error) {
    throw new Error(
      `Failed to hash file with ${algorithm}: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }

  const durationMs = performance.now() - startTime;
  const { usedMB, peakMB } = memTracker.getStats();

  return {
    algorithm,
    bytesProcessed,
    durationMs,
    hashHex,
    memoryUsedMB: usedMB,
    memoryPeakMB: peakMB
  };
}

export async function hashText(
  text: string,
  algorithm: Algorithm
): Promise<HashStats> {
  const memTracker = new MemoryTracker();
  const startTime = performance.now();

  try {
    // Encode text to buffer
    const encoder = new TextEncoder();
    const buffer = encoder.encode(text).buffer;
    const bytesProcessed = buffer.byteLength;
    memTracker.track();

    // Compute hash
    let hashHex: string;
    if (algorithm === "MD5") {
      hashHex = await hashArrayBufferMD5(buffer);
    } else {
      hashHex = await hashArrayBufferSHA256(buffer);
    }
    memTracker.track();

    const durationMs = performance.now() - startTime;
    const { usedMB, peakMB } = memTracker.getStats();

    return {
      algorithm,
      bytesProcessed,
      durationMs,
      hashHex,
      memoryUsedMB: usedMB,
      memoryPeakMB: peakMB
    };
    
  } catch (error) {
    throw new Error(
      `Failed to hash text with ${algorithm}: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}