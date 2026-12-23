import { CardSkeletonGrid } from "@/components/ui/Loader";

export default function StartupsLoading() {
  return (
    <main className="mx-auto max-w-7xl px-5 py-12 md:px-8">
      <div className="mb-8 animate-pulse space-y-3">
        <div className="h-4 w-40 rounded bg-emerald-100" />
        <div className="h-9 w-80 rounded-xl bg-slate-200" />
        <div className="h-4 w-96 max-w-full rounded bg-slate-100" />
      </div>
      <CardSkeletonGrid count={6} />
    </main>
  );
}
