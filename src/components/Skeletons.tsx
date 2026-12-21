/** Server-safe loading skeletons (no client JS). */

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="space-y-2">
        <div className="skeleton h-3 w-20" />
        <div className="skeleton h-8 w-48" />
        <div className="skeleton h-4 w-80 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className={`glass space-y-3 p-5 ${i === 4 ? "col-span-2 lg:col-span-1" : ""}`}>
            <div className="skeleton h-3 w-24" />
            <div className="skeleton h-7 w-16" />
            <div className="skeleton h-3 w-28" />
          </div>
        ))}
      </div>
      <div className="glass overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 p-4 dark:border-white/6">
          <div className="flex gap-2">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="skeleton h-7 w-16 rounded-lg" />
            ))}
          </div>
          <div className="skeleton h-9 w-56 rounded-xl" />
        </div>
        <RowsSkeleton />
      </div>
    </div>
  );
}

export function RowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="divide-y divide-slate-100 dark:divide-white/4">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-4">
          <div className="skeleton h-4 w-4" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5 w-2/5" />
            <div className="skeleton h-2.5 w-1/4" />
          </div>
          <div className="skeleton hidden h-3.5 w-20 md:block" />
          <div className="skeleton hidden h-3.5 w-24 md:block" />
          <div className="skeleton h-5 w-16 rounded-full" />
          <div className="skeleton h-5 w-9 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading form">
      <div className="mb-6 space-y-2">
        <div className="skeleton h-4 w-32" />
        <div className="skeleton h-8 w-56" />
        <div className="skeleton h-4 w-72 max-w-full" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          {[3, 3, 1].map((n, i) => (
            <div key={i} className="glass space-y-4 p-6">
              <div className="skeleton h-4 w-28" />
              {Array.from({ length: n }, (_, j) => (
                <div key={j} className="skeleton h-10 w-full rounded-xl" />
              ))}
            </div>
          ))}
        </div>
        <div className="glass h-72 space-y-4 p-6">
          <div className="skeleton h-4 w-24" />
          <div className="skeleton h-6 w-48" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-3/4" />
        </div>
      </div>
    </div>
  );
}

export function CardGridSkeleton({ cards = 6, label = "Loading" }: { cards?: number; label?: string }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label={label}>
      <div className="space-y-2">
        <div className="skeleton h-3 w-20" />
        <div className="skeleton h-8 w-48" />
        <div className="skeleton h-4 w-80 max-w-full" />
      </div>
      <div className="flex gap-2">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="skeleton h-8 w-20 rounded-lg" />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="glass space-y-4 p-5">
            <div className="flex justify-between">
              <div className="skeleton h-3 w-20" />
              <div className="skeleton h-5 w-16 rounded-full" />
            </div>
            <div className="skeleton h-5 w-3/4" />
            <div className="skeleton h-3 w-full" />
            <div className="skeleton h-2 w-full rounded-full" />
            <div className="skeleton h-6 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}
