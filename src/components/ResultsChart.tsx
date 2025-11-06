"use client";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Line } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

type SeriesPoint = { x: number; y: number };

type Props = {
  data: {
    md5: SeriesPoint[];
    sha256: SeriesPoint[];
  };
  yTitle?: string;
  scaleType?: "linear" | "log";
};

export default function ResultsChart({ data, yTitle = "Time (ms)", scaleType = "linear" }: Props) {
  const chartData = {
    datasets: [
      {
        label: "MD5 time (ms)",
        data: data.md5,
        borderColor: "#E74C3C",
        backgroundColor: "#E74C3C",
        tension: 0.25,
      },
      {
        label: "SHA-256 time (ms)",
        data: data.sha256,
        borderColor: "#2ECC71",
        backgroundColor: "#2ECC71",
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
        title: { display: true, text: yTitle },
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


