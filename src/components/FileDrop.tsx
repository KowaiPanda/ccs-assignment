"use client";

import { useCallback, useRef, useState } from "react";

type Props = {
  onFiles: (files: File[]) => void;
};

export default function FileDrop({ onFiles }: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isOver, setIsOver] = useState(false);

  const onSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!e.target.files) return;
      onFiles(Array.from(e.target.files));
    },
    [onFiles]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsOver(false);
      const files = Array.from(e.dataTransfer.files || []);
      if (files.length) onFiles(files);
    },
    [onFiles]
  );

  return (
    <div className="w-full">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsOver(true);
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={onDrop}
        className={
          "flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed p-8 text-center transition-colors " +
          (isOver ? "border-zinc-900 bg-zinc-50 dark:bg-zinc-900/40" : "border-zinc-300 dark:border-zinc-700")
        }
      >
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Drag & drop files here</p>
        <button
          type="button"
          className="mt-1 rounded-full bg-black px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
          onClick={() => inputRef.current?.click()}
        >
          Browse Files
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={onSelect}
        />
      </div>
    </div>
  );
}


