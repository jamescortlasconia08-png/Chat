export function FullPageLoader({ label = 'Loading workspace...' }) {
  return (
    <div
      className="flex h-screen w-full flex-col items-center justify-center bg-slate-50 px-6"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-4">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600" />
        <p className="text-sm font-medium text-slate-600">{label}</p>
      </div>
    </div>
  );
}

export function UserListSkeleton({ rows = 6 }) {
  return (
    <div className="space-y-1 px-2 py-2" aria-label="Loading conversations">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-3 rounded-lg px-3 py-3">
          <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-slate-200/80" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center justify-between gap-4">
              <div className="h-3.5 w-28 animate-pulse rounded bg-slate-200/80" />
              <div className="h-2.5 w-10 animate-pulse rounded bg-slate-200/70" />
            </div>
            <div className="h-3 w-44 max-w-full animate-pulse rounded bg-slate-200/60" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MessageListSkeleton() {
  return (
    <div className="space-y-5 px-6 py-6" aria-label="Loading messages">
      <div className="flex justify-start">
        <div className="h-14 w-64 max-w-[70%] animate-pulse rounded-2xl rounded-bl-sm bg-slate-200/80" />
      </div>
      <div className="flex justify-end">
        <div className="h-12 w-52 max-w-[70%] animate-pulse rounded-2xl rounded-br-sm bg-indigo-100" />
      </div>
      <div className="flex justify-start">
        <div className="h-16 w-72 max-w-[75%] animate-pulse rounded-2xl rounded-bl-sm bg-slate-200/80" />
      </div>
      <div className="flex justify-end">
        <div className="h-12 w-60 max-w-[65%] animate-pulse rounded-2xl rounded-br-sm bg-indigo-100" />
      </div>
      <div className="flex justify-start">
        <div className="h-11 w-44 max-w-[60%] animate-pulse rounded-2xl rounded-bl-sm bg-slate-200/80" />
      </div>
    </div>
  );
}

export function DirectoryTableSkeleton({ rows = 5 }) {
  return (
    <div className="divide-y divide-slate-100" aria-label="Loading users">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="grid grid-cols-12 items-center gap-4 px-5 py-3.5">
          <div className="col-span-5 flex items-center gap-3">
            <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-slate-200/80" />
            <div className="space-y-1.5">
              <div className="h-3.5 w-32 animate-pulse rounded bg-slate-200/80" />
              <div className="h-2.5 w-40 animate-pulse rounded bg-slate-200/60" />
            </div>
          </div>
          <div className="col-span-3 h-3 w-24 animate-pulse rounded bg-slate-200/70" />
          <div className="col-span-2 h-3 w-20 animate-pulse rounded bg-slate-200/70" />
          <div className="col-span-2 flex justify-end">
            <div className="h-8 w-20 animate-pulse rounded-lg bg-slate-200/80" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default FullPageLoader;
