export function InboxSkeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-hidden>
      <div className="h-10 rounded-lg border border-app bg-app-surface" />
      <div className="flex gap-2">
        <div className="h-10 w-10 shrink-0 rounded-md border border-app bg-app-surface" />
        <div className="h-10 min-w-0 flex-1 rounded-md border border-app bg-app-surface" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="entity-tile flex flex-col rounded-lg border border-app bg-app-surface"
          >
            <div className="entity-tile-inner">
              <div className="entity-tile-header">
                <div className="flex min-w-0 items-center gap-1.5">
                  <div className="h-5 w-5 shrink-0 rounded-full bg-app-border" />
                  <div className="h-3 w-20 rounded bg-app-border" />
                </div>
                <div className="h-3 w-16 rounded bg-app-border" />
              </div>
              <div className="entity-tile-body">
                <div className="entity-tile-stripe bg-app-border" />
                <div className="entity-tile-body-main">
                  <div className="h-5 w-3/5 rounded bg-app-border" />
                  <div className="mt-2 flex items-center gap-1.5">
                    <div className="h-4 w-28 rounded bg-app-border" />
                    <div className="h-4 w-16 rounded-full bg-app-border" />
                    <div className="h-4 w-8 rounded-full bg-app-border" />
                  </div>
                  <div className="mt-1.5 h-4 w-4/5 rounded bg-app-border" />
                  <div className="mt-2 flex items-center gap-1">
                    <div className="h-5 w-14 rounded-full bg-app-border" />
                    <div className="h-5 w-10 rounded-full bg-app-border" />
                  </div>
                </div>
              </div>
              <div className="entity-tile-footer">
                <span />
                <div className="h-3 w-24 rounded bg-app-border" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
