export default function DashboardLoading() {
  return (
    <div
      className="w-full space-y-6 animate-pulse"
      aria-busy="true"
      aria-label="Cargando sección del panel"
    >
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-4 w-28 rounded-full bg-muted" />
          <div className="h-7 w-64 rounded-xl bg-muted" />
          <div className="h-4 w-80 max-w-full rounded-lg bg-muted/70" />
        </div>
        <div className="h-10 w-36 rounded-xl bg-muted shrink-0" />
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-2xl border border-border bg-card p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-24 rounded bg-muted" />
              <div className="size-8 rounded-xl bg-muted" />
            </div>
            <div className="h-7 w-16 rounded-lg bg-muted" />
            <div className="h-3 w-32 rounded bg-muted/70" />
          </div>
        ))}
      </div>

      {/* Tabla / Tarjetas */}
      <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="h-5 w-44 rounded-lg bg-muted" />
          <div className="h-9 w-52 rounded-xl bg-muted" />
        </div>
        <div className="space-y-3 pt-2">
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="h-14 w-full rounded-xl bg-muted/60"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
