import BenchmarkRunner from "@/components/BenchmarkRunner";
import HashPlayground from "@/components/HashPlayground";
import EducationalSection from "@/components/EducationalSection";

export default function Home() {
  return (
    <div className="relative flex min-h-screen w-full justify-center bg-gradient-to-b from-zinc-50 to-white px-6 py-10 font-sans dark:from-black dark:to-zinc-950 md:px-10">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,rgba(0,0,0,0.06),transparent_60%)] dark:bg-[radial-gradient(60%_50%_at_50%_0%,rgba(255,255,255,0.06),transparent_60%)]" />
      <main className="w-full max-w-7xl">
        <nav className="mb-8 flex items-center justify-between rounded-2xl border border-zinc-200 bg-white/70 px-4 py-3 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="flex items-center gap-3">
            <div className="h-16 w-6 rounded-md bg-[#007BFF]" />
            <div>
              <div className="text-2xl font-semibold">MD5 vs SHA-256 Performance</div>
            </div>
          </div>
          <div className="hidden gap-3 text-xs text-zinc-600 md:flex">
            <a className="underline" href="https://www.rfc-editor.org/rfc/rfc1321" target="_blank" rel="noreferrer">MD5 RFC</a>
            <a className="underline" href="https://www.rfc-editor.org/rfc/rfc4634" target="_blank" rel="noreferrer">SHA-256 RFC</a>
          </div>
        </nav>

        <section className="mb-6">
          <HashPlayground />
        </section>

        <section className="mb-8">
          <BenchmarkRunner />
        </section>

        <div className="mt-8">
          <EducationalSection />
        </div>
      </main>
    </div>
  );
}
