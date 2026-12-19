"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";
import { API_URL } from "@/lib/config";
import { formatCurrency, formatFullCurrency } from "@/lib/format";

export default function AdminDashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    fetch(`${API_URL}/admin/dashboard`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => setData(p?.data || null))
      .catch(() => {});
  }, []);

  const s = data?.statistics || {};
  const cards = [
    ["Total Startups", s.totalProjects ?? 0, "FolderKanban", `${s.publishedProjects ?? 0} published · ${s.pendingApproval ?? 0} pending`],
    ["Recoz Innovations", s.recozProjects ?? 0, "Sparkles", `${s.externalProjects ?? 0} external startups`],
    ["Global Investors", s.investors ?? 0, "ShieldCheck", `${s.verifiedInvestors ?? 0} verified partners`],
    ["Capital Tracked", formatCurrency(s.totalFundingRaised ?? 0), "TrendingUp", `${s.totalInterests ?? 0} investor interests`],
  ];

  const stages = [
    ["MVP Stage", s.mvpProjects ?? 0, "Rocket", "orb"],
    ["In-Market", s.inMarketProjects ?? 0, "Globe2", "emerald"],
    ["Multi-Round Funded", s.multiRoundProjects ?? 0, "Award", "glass"],
    ["Live Watch & Users", s.users ?? 0, "Clock", "glass"],
  ];

  return (
    <div>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-5 md:px-8">
        <div>
          <h1 className="text-xl font-semibold text-slate-950">Ecosystem Command Center</h1>
          <p className="text-xs text-slate-500">Recoz Innovations portfolio, external startups, and global investor activity</p>
        </div>
        <Link
          href="/admin/projects/create"
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <TiltIcon iconName="Plus" size={14} /> Add Startup
        </Link>
      </header>

      <section className="space-y-6 p-5 md:p-8">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map(([label, value, iconName, sub]) => (
            <TiltCard3D key={label} intensity={7} lift={-4} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="card-3d-depth flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">{label}</p>
                <TiltIcon iconName={iconName} variant="orb" float size={18} className="h-10 w-10" />
              </div>
              <p className="card-3d-depth mt-3 text-3xl font-semibold text-slate-950">{value}</p>
              <p className="card-3d-depth-sm mt-1 text-xs text-slate-500">{sub}</p>
            </TiltCard3D>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stages.map(([label, value, iconName, variant]) => (
            <TiltCard3D key={label} intensity={6} lift={-3} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="card-3d-depth flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">{label}</p>
                  <p className="mt-1 text-2xl font-semibold text-slate-950">{value}</p>
                </div>
                <TiltIcon iconName={iconName} variant={variant} float size={18} className="h-10 w-10" />
              </div>
            </TiltCard3D>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <span className="font-semibold text-slate-950">Recent Startup Registrations</span>
              <Link href="/admin/projects" className="text-xs font-semibold text-emerald-700">Manage all →</Link>
            </div>
            {data?.recentProjects?.length ? (
              <div className="divide-y divide-slate-100">
                {data.recentProjects.map((p) => (
                  <div key={p._id} className="flex items-center justify-between px-5 py-3.5 text-sm">
                    <div>
                      <span className="font-medium text-slate-950">{p.name}</span>
                      <p className="text-xs text-slate-500">
                        {p.originType === "recoz" ? "Recoz Innovations" : "External"} · {p.lifecycleStage || p.stage}
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize text-slate-700">
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="px-5 py-10 text-center text-sm text-slate-500">No startup activity yet</p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4 font-semibold text-slate-950">
              Latest Global Investor Interests
            </div>
            {data?.recentInterests?.length ? (
              <div className="divide-y divide-slate-100">
                {data.recentInterests.map((item) => (
                  <div key={item._id} className="flex items-center justify-between px-5 py-3.5 text-sm">
                    <div>
                      <p className="font-medium text-slate-950">{item.investorName}</p>
                      <p className="text-xs text-slate-500">
                        {item.project?.name || "Startup"} · {item.investorType}
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                      {formatFullCurrency(item.ticketAmount)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="px-5 py-10 text-center text-sm text-slate-500">No investor inquiries yet</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
