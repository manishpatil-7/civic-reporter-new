/**
 * Reusable component-level skeleton loaders matching exact component dimensions
 * and structure to prevent cumulative layout shift (CLS).
 */

export const SkeletonBlock = ({ className = '', style }) => (
  <div
    className={`shimmer rounded-md ${className}`}
    style={style}
    aria-hidden="true"
  />
);

/* ── 1. Dashboard / Admin KPI Stats Skeleton ───────────────────────────────── */
export const StatsGridSkeleton = ({
  count = 4,
  colsClass,
  columns,
  className = '',
}) => {
  const resolvedCols = colsClass || columns || 'grid-cols-2 sm:grid-cols-4';
  return (
    <div
      className={`grid ${resolvedCols} gap-3 ${className}`.trim()}
      aria-busy="true"
      aria-label="Loading statistics"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border p-4 flex flex-col min-[390px]:flex-row items-start min-[390px]:items-center gap-2 min-[390px]:gap-3 bg-white"
          style={{ borderColor: 'var(--color-border)', boxShadow: 'var(--shadow-xs)' }}
        >
          <SkeletonBlock className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            <SkeletonBlock className="h-5 w-10" />
            <SkeletonBlock className="h-3 w-20" />
          </div>
        </div>
      ))}
    </div>
  );
};

/* ── 2. Complaint Card Skeleton (exact match to ComplaintCard.jsx) ─────────── */
export const ComplaintCardSkeleton = () => (
  <div
    className="rounded-xl border overflow-hidden flex flex-col bg-white h-full"
    style={{ borderColor: 'var(--color-border)', boxShadow: 'var(--shadow-xs)' }}
    aria-hidden="true"
  >
    {/* Aspect-matched 16:10 image slot */}
    <div className="relative aspect-[16/10] w-full shimmer rounded-none">
      <div className="absolute top-3 right-3 h-5 w-16 rounded-full bg-white/75" />
    </div>

    <div className="p-3.5 sm:p-4 flex flex-col flex-1 gap-2.5">
      <div className="flex items-start justify-between gap-2.5">
        <SkeletonBlock className="h-4 w-3/5" />
        <SkeletonBlock className="h-5 w-14 rounded-full shrink-0" />
      </div>

      {/* Compact 3-dot progress skeleton */}
      <div className="flex items-center gap-1 py-0.5">
        <SkeletonBlock className="w-2.5 h-2.5 rounded-full" />
        <SkeletonBlock className="w-4 h-0.5" />
        <SkeletonBlock className="w-2.5 h-2.5 rounded-full" />
        <SkeletonBlock className="w-4 h-0.5" />
        <SkeletonBlock className="w-2.5 h-2.5 rounded-full" />
      </div>

      <div className="mt-auto pt-2.5 flex items-center justify-between border-t" style={{ borderColor: 'var(--color-border)' }}>
        <div className="flex items-center gap-2.5 flex-1">
          <SkeletonBlock className="h-3 w-24" />
          <SkeletonBlock className="h-3 w-16" />
        </div>
        <SkeletonBlock className="h-6 w-11 rounded-md shrink-0" />
      </div>
    </div>
  </div>
);

/* ── 3. Complaint List / Department Section Skeleton ───────────────────────── */
export const ComplaintListSkeleton = ({
  count = 6,
  showSectionHeader = false,
  gridClass,
  columns,
}) => {
  const resolvedGrid = gridClass || columns || 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3';
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading complaints">
      {showSectionHeader && (
        <div className="flex items-center gap-3 pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
          <SkeletonBlock className="w-8 h-8 rounded-lg shrink-0" />
          <SkeletonBlock className="h-4 w-44" />
          <SkeletonBlock className="ml-auto h-5 w-16 rounded-full" />
        </div>
      )}
      <div className={`grid ${resolvedGrid} gap-4`}>
        {Array.from({ length: count }).map((_, i) => (
          <ComplaintCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
};

/* ── 4. Map Panel Skeleton ─────────────────────────────────────────────────── */
export const MapPanelSkeleton = ({ heightClass = 'h-72', showLegendList = true }) => (
  <div
    className="rounded-xl border overflow-hidden bg-white"
    style={{ borderColor: 'var(--color-border)', boxShadow: 'var(--shadow-sm)' }}
    aria-busy="true"
    aria-label="Loading map"
  >
    <div className="p-4 flex items-center justify-between border-b" style={{ borderColor: 'var(--color-border)' }}>
      <div className="flex items-center gap-2">
        <SkeletonBlock className="w-4 h-4 rounded" />
        <SkeletonBlock className="h-4 w-28" />
      </div>
      <div className="flex gap-2">
        <SkeletonBlock className="h-3 w-12" />
        <SkeletonBlock className="h-3 w-12" />
      </div>
    </div>
    <div className={`${heightClass} w-full shimmer rounded-none`} />
    {showLegendList && (
      <div className="p-3 space-y-2 border-t" style={{ borderColor: 'var(--color-border)' }}>
        <SkeletonBlock className="h-2.5 w-24 mb-2" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center justify-between px-2 py-1.5">
            <div className="flex items-center gap-2">
              <SkeletonBlock className="w-3.5 h-3.5 rounded" />
              <SkeletonBlock className="h-3 w-32" />
            </div>
            <SkeletonBlock className="h-3 w-5" />
          </div>
        ))}
      </div>
    )}
  </div>
);

/* ── 5. Analytics Charts Skeleton (Admin) ──────────────────────────────────── */
export const ChartCardSkeleton = ({ variant = 'donut' }) => (
  <div
    className="p-5 rounded-xl border flex flex-col bg-white h-[300px]"
    style={{ borderColor: 'var(--color-border)', boxShadow: 'var(--shadow-xs)' }}
    aria-busy="true"
    aria-label="Loading chart"
  >
    <div className="space-y-1.5 mb-4">
      <SkeletonBlock className="h-4 w-36" />
      <SkeletonBlock className="h-3 w-48" />
    </div>
    <div className="flex-1 flex flex-col items-center justify-center">
      {variant === 'donut' ? (
        <div className="relative w-36 h-36 rounded-full shimmer flex items-center justify-center">
          <div className="w-20 h-20 rounded-full bg-white" />
        </div>
      ) : (
        <div className="w-full h-40 flex items-end justify-around gap-4 px-6">
          <SkeletonBlock className="w-10 h-32 rounded-t-md" />
          <SkeletonBlock className="w-10 h-20 rounded-t-md" />
          <SkeletonBlock className="w-10 h-12 rounded-t-md" />
        </div>
      )}
    </div>
    <div className="flex justify-center gap-4 pt-3">
      <SkeletonBlock className="h-3 w-16" />
      <SkeletonBlock className="h-3 w-16" />
      <SkeletonBlock className="h-3 w-16" />
    </div>
  </div>
);

/* ── 6. Admin Table & Flagged Queue Skeleton ───────────────────────────────── */
export const AdminTableSkeleton = ({ rows = 5 }) => (
  <div
    className="rounded-2xl border bg-white overflow-hidden"
    style={{ borderColor: 'var(--color-border)', boxShadow: 'var(--shadow-xs)' }}
    aria-busy="true"
    aria-label="Loading moderation table"
  >
    <div className="p-4 border-b flex flex-col sm:flex-row gap-3 justify-between" style={{ borderColor: 'var(--color-border)' }}>
      <SkeletonBlock className="h-9 w-full sm:w-64 rounded-lg" />
      <div className="flex gap-2">
        <SkeletonBlock className="h-8 w-16 rounded-full" />
        <SkeletonBlock className="h-8 w-20 rounded-full" />
        <SkeletonBlock className="h-8 w-20 rounded-full" />
      </div>
    </div>
    <div className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <SkeletonBlock className="w-12 h-12 rounded-lg shrink-0" />
            <div className="space-y-2 flex-1 min-w-0">
              <SkeletonBlock className="h-4 w-36 max-w-full" />
              <SkeletonBlock className="h-3 w-48 max-w-full" />
            </div>
          </div>
          <SkeletonBlock className="hidden md:block h-6 w-20 rounded-full" />
          <SkeletonBlock className="hidden sm:block h-7 w-24 rounded-full" />
          <div className="flex gap-2 shrink-0">
            <SkeletonBlock className="w-8 h-8 rounded-lg" />
            <SkeletonBlock className="w-8 h-8 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

/* ── 7. User Access / Profile Skeleton ─────────────────────────────────────── */
export const UserProfileSkeleton = ({ rows = 4 }) => (
  <div
    className="rounded-2xl border bg-white overflow-hidden"
    style={{ borderColor: 'var(--color-border)', boxShadow: 'var(--shadow-xs)' }}
    aria-busy="true"
    aria-label="Loading user profiles"
  >
    <div className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <SkeletonBlock className="w-9 h-9 rounded-full shrink-0" />
            <div className="space-y-1.5">
              <SkeletonBlock className="h-4 w-32" />
              <SkeletonBlock className="h-3 w-44" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <SkeletonBlock className="h-6 w-16 rounded-md" />
            <SkeletonBlock className="h-8 w-24 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

/* ── 8. Notification Dropdown Skeleton ─────────────────────────────────────── */
export const NotificationListSkeleton = ({ count = 3 }) => (
  <div className="divide-y divide-gray-100" aria-busy="true" aria-label="Loading notifications">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="p-3.5 flex gap-3">
        <SkeletonBlock className="w-2 h-2 mt-1.5 rounded-full shrink-0" />
        <div className="flex-1 space-y-2">
          <SkeletonBlock className="h-3.5 w-full" />
          <SkeletonBlock className="h-3 w-3/4" />
          <SkeletonBlock className="h-2.5 w-24" />
        </div>
      </div>
    ))}
  </div>
);

/* ── 9. Complaint Details Dossier Skeleton (exact match to Details.jsx) ─────── */
export const ComplaintDetailsSkeleton = () => (
  <div
    className="min-h-screen pt-20 pb-20 px-4 sm:px-6 lg:px-8"
    style={{ background: 'var(--color-canvas)' }}
    aria-busy="true"
    aria-label="Loading complaint details"
  >
    <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8 pt-2">
      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SkeletonBlock className="h-9 w-36 rounded-xl" />
          <SkeletonBlock className="hidden md:block h-4 w-56" />
        </div>
        <div className="flex items-center gap-2">
          <SkeletonBlock className="h-7 w-24 rounded-full" />
          <SkeletonBlock className="h-7 w-20 rounded-full" />
          <SkeletonBlock className="h-8 w-24 rounded-lg" />
          <SkeletonBlock className="h-8 w-24 rounded-lg" />
        </div>
      </div>

      {/* Hero Dossier + 4 quick facts */}
      <div className="rounded-2xl border p-5 sm:p-8 bg-white" style={{ borderColor: 'var(--color-border)' }}>
        <div className="pb-6 border-b flex flex-col md:flex-row md:items-center justify-between gap-4" style={{ borderColor: 'var(--color-border)' }}>
          <div className="space-y-3">
            <SkeletonBlock className="h-5 w-44 rounded" />
            <SkeletonBlock className="h-8 w-64 sm:w-80 rounded" />
          </div>
          <SkeletonBlock className="h-9 w-28 rounded-xl" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-start gap-3">
              <SkeletonBlock className="w-10 h-10 rounded-xl shrink-0" />
              <div className="space-y-2 flex-1">
                <SkeletonBlock className="h-3 w-24" />
                <SkeletonBlock className="h-4 w-36" />
                <SkeletonBlock className="h-3 w-20" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Stepper */}
      <div className="rounded-2xl border p-6 bg-white" style={{ borderColor: 'var(--color-border)' }}>
        <div className="flex justify-between items-center pb-4 mb-6 border-b" style={{ borderColor: 'var(--color-border)' }}>
          <div className="space-y-1.5">
            <SkeletonBlock className="h-4 w-56" />
            <SkeletonBlock className="h-3 w-44" />
          </div>
          <SkeletonBlock className="h-6 w-24 rounded-full" />
        </div>
        <div className="max-w-3xl mx-auto flex items-center justify-between py-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center flex-1 last:flex-none">
              <div className="flex flex-col items-center gap-2">
                <SkeletonBlock className="w-10 h-10 rounded-full" />
                <SkeletonBlock className="h-3 w-16" />
              </div>
              {i < 3 && <SkeletonBlock className="flex-1 h-0.5 mx-3" />}
            </div>
          ))}
        </div>
      </div>

      {/* 50/50 Photo & Map */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
        {[1, 2].map((i) => (
          <div key={i} className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: 'var(--color-border)' }}>
            <div className="p-4 px-6 border-b flex justify-between" style={{ borderColor: 'var(--color-border)' }}>
              <SkeletonBlock className="h-4 w-40" />
              <SkeletonBlock className="h-4 w-20" />
            </div>
            <div className="h-64 sm:h-[340px] w-full shimmer rounded-none" />
            <div className="p-4 px-6 space-y-2 border-t" style={{ borderColor: 'var(--color-border)' }}>
              <SkeletonBlock className="h-3.5 w-3/4" />
              <SkeletonBlock className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>

      {/* Formal Grievance Petition Skeleton */}
      <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: 'var(--color-border)' }}>
        <div className="p-5 px-6 border-b flex justify-between items-center" style={{ borderColor: 'var(--color-border)' }}>
          <SkeletonBlock className="h-5 w-52" />
          <SkeletonBlock className="h-8 w-36 rounded-lg" />
        </div>
        <div className="p-6 sm:p-10 max-w-4xl mx-auto space-y-4">
          <SkeletonBlock className="h-4 w-1/3" />
          <SkeletonBlock className="h-4 w-full" />
          <SkeletonBlock className="h-4 w-11/12" />
          <SkeletonBlock className="h-4 w-4/5" />
          <SkeletonBlock className="h-4 w-full" />
          <SkeletonBlock className="h-4 w-2/3" />
        </div>
      </div>
    </div>
  </div>
);

/* ── 10. Submit Step 2 Analysis Form Skeleton ───────────────────────────────── */
export const SubmitAnalysisSkeleton = () => (
  <div
    className="max-w-4xl mx-auto bg-white rounded-2xl border p-6 sm:p-8 space-y-6"
    style={{ borderColor: 'var(--color-border)', boxShadow: 'var(--shadow-sm)' }}
    aria-hidden="true"
  >
    <div className="flex flex-col sm:flex-row gap-5 pb-5 border-b" style={{ borderColor: 'var(--color-border)' }}>
      <SkeletonBlock className="w-full sm:w-44 h-32 rounded-xl shrink-0" />
      <div className="flex-1 space-y-3 py-1">
        <SkeletonBlock className="h-6 w-56" />
        <SkeletonBlock className="h-4 w-72 max-w-full" />
        <SkeletonBlock className="h-2.5 w-full rounded-full mt-4" />
      </div>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="space-y-4">
        <SkeletonBlock className="h-64 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-3">
          <SkeletonBlock className="h-11 w-full rounded-xl" />
          <SkeletonBlock className="h-11 w-full rounded-xl" />
        </div>
      </div>
      <div className="space-y-4">
        <SkeletonBlock className="h-52 w-full rounded-xl" />
        <SkeletonBlock className="h-11 w-full rounded-xl" />
        <SkeletonBlock className="h-12 w-full rounded-xl" />
      </div>
    </div>
  </div>
);
