export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 px-6 py-16">
      <h1 className="text-4xl font-semibold tracking-tight">LabelWise</h1>
      <p className="text-lg text-zinc-600 dark:text-zinc-400">
        Explainable 1–100 health scores for packaged foods.
      </p>
      <p className="text-sm text-zinc-500">
        Phase 0 scaffold. Scanning and scoring are coming soon.
      </p>
    </main>
  );
}
