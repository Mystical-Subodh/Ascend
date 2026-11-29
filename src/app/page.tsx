const metrics = [
  { label: "Core Sync", value: "98.2%", color: "text-cyan" },
  { label: "Neural Load", value: "64%", color: "text-violet" },
  { label: "Integrity", value: "STABLE", color: "text-emerald" },
  { label: "Alert Level", value: "LOW", color: "text-amber" },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-obsidian px-6 py-12 text-slate-100">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="hud-panel p-8">
          <p className="hud-label">System HUD</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-cyan">
            ASCEND
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-slate-300">
            Greenfield command interface initialized. Core modules online and
            awaiting mission directives.
          </p>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="hud-panel p-5">
              <p className="hud-label">{metric.label}</p>
              <p className={`mt-3 text-2xl font-semibold ${metric.color}`}>
                {metric.value}
              </p>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
