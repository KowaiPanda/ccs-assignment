"use client";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  LogarithmicScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Line } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, LogarithmicScale, PointElement, LineElement, Tooltip, Legend);

type SeriesPoint = { x: number; y: number };

type Props = {
  data: {
    md5: SeriesPoint[];
    sha256: SeriesPoint[];
  };
  scaleType?: "linear" | "log";
};

export default function ResultsMemoryChart({ data, scaleType = "linear" }: Props) {
  const chartData = {
    datasets: [
      {
        label: "MD5 memory (MB)",
        data: data.md5,
        borderColor: "#f59e0b",
        backgroundColor: "#f59e0b",
        tension: 0.25,
      },
      {
        label: "SHA-256 memory (MB)",
        data: data.sha256,
        borderColor: "#ef4444",
        backgroundColor: "#ef4444",
        tension: 0.25,
      },
    ],
  };

  const options = {
    responsive: true,
    plugins: {
      legend: { position: "bottom" as const },
      tooltip: { mode: "nearest" as const, intersect: false },
    },
    scales: {
      x: {
        type: "linear" as const,
        ticks: {
          callback: (value: any) => formatBytes(Number(value)),
        },
        title: { display: true, text: "Input size" },
      },
      y: {
        type: scaleType as any,
        title: { display: true, text: "Memory (MB)" },
      },
    },
  };

  return (
    <div className="w-full rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
      <Line options={options} data={chartData} />
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"]; 
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}


