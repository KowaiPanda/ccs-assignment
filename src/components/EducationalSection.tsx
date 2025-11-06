export default function EducationalSection() {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white/70 p-5 text-sm shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/60">
      <h2 className="mb-3 text-lg font-semibold">About MD5 and SHA-256</h2>
      <div className="space-y-3 text-zinc-700 dark:text-zinc-300">
        <p>
          MD5 produces a 128-bit hash and is considered cryptographically broken due to collision vulnerabilities.
          It remains useful for non-adversarial integrity checks.
        </p>
        <p>
          SHA-256 is part of the SHA-2 family and produces a 256-bit hash. It is widely used in security-sensitive contexts,
          including TLS, digital signatures, and blockchain systems.
        </p>
        <p className="text-xs text-zinc-500">
          Notes: This tool measures hashing time in the browser. Memory readings are best-effort and only available in some browsers.
        </p>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
        <a className="underline" href="https://www.rfc-editor.org/rfc/rfc1321" target="_blank" rel="noreferrer">MD5 RFC</a>
        <a className="underline" href="https://www.rfc-editor.org/rfc/rfc4634" target="_blank" rel="noreferrer">SHA-256 RFC</a>
        <a className="underline" href="https://github.com/" target="_blank" rel="noreferrer">GitHub</a>
      </div>
    </section>
  );
}


