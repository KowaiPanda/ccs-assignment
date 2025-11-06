"use client";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

type Props = {
  labels: string[];
  md5Values: number[];
  shaValues: number[];
  yTitle?: string;
};

export default function ResultsBarChart({ labels, md5Values, shaValues, yTitle = "Value" }: Props) {
  const data = {
    labels,
    datasets: [
      { label: "MD5", data: md5Values, backgroundColor: "#E74C3C" },
      { label: "SHA-256", data: shaValues, backgroundColor: "#2ECC71" },
    ],
  };

  const options = {
    responsive: true,
    plugins: { legend: { position: "bottom" as const } },
    scales: {
      x: { title: { display: true, text: "Input" } },
      y: { title: { display: true, text: yTitle } },
    },
  };

  return (
    <div className="w-full rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
      <Bar data={data} options={options} />
    </div>
  );
}


