export default function DashboardLoading() {
  return (
    <div className="animate-pulse space-y-8" aria-busy="true" aria-label="Loading dashboard">
      <div className="space-y-3">
        <div className="h-3 w-20 rounded bg-line" />
        <div className="h-8 w-64 rounded bg-line" />
        <div className="h-4 w-full max-w-xl rounded bg-line" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-[104px] rounded-card border border-line bg-surface" />
        ))}
      </div>
      <div className="space-y-4">
        <div className="h-5 w-36 rounded bg-line" />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="h-40 rounded-card border border-line bg-surface" />
          <div className="h-40 rounded-card border border-line bg-surface" />
        </div>
      </div>
    </div>
  );
}
