"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import TiltCard3D from "@/components/ui/TiltCard3D";
import { API_URL } from "@/lib/config";

const COLORS = ["#059669", "#0f172a", "#0284c7", "#d97706", "#7c3aed", "#e11d48"];

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/admin/analytics`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => setData(p?.data || null))
      .finally(() => setLoading(false));
  }, []);

  const stageData = (data?.byLifecycleStage || []).map((item) => ({
    name: item._id || "Unspecified",
    startups: item.count,
    raisedM: Number(((item.raised || 0) / 1000000).toFixed(2)),
  }));

  const originData = (data?.byOrigin || []).map((item) => ({
    name: item._id === "recoz" ? "Recoz Innovations" : "External Startups",
    value: item.count,
  }));

  const industryData = (data?.byIndustry || []).map((item) => ({
    name: item._id || "Other",
    startups: item.count,
  }));

  return (
    <div>
      <header className="border-b border-slate-200 bg-white px-5 py-5 md:px-8">
        <h1 className="text-xl font-semibold text-slate-950">Ecosystem Analytics</h1>
        <p className="text-xs text-slate-500">Live distribution across lifecycle stages, Recoz vs External ventures, and sectors</p>
      </header>
      <section className="space-y-6 p-5 md:p-8">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center text-sm text-slate-500">
            Loading live analytics...
          </div>
        ) : !data ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center text-sm text-slate-500">
            Sign in as Admin to view live platform analytics.
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <TiltCard3D intensity={4} lift={-3} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-950">Startups by Lifecycle Stage</h2>
              <p className="text-xs text-slate-500">MVP vs In-Market vs Multi-Round Funded</p>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stageData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="startups" fill="#059669" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </TiltCard3D>

            <TiltCard3D intensity={4} lift={-3} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-950">Recoz Innovations vs External Startups</h2>
              <p className="text-xs text-slate-500">Portfolio mix across the platform</p>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={originData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={95} label>
                      {originData.map((_, index) => (
                        <Cell key={index} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </TiltCard3D>

            <TiltCard3D intensity={3} lift={-2} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
              <h2 className="text-base font-semibold text-slate-950">Startups by Industry</h2>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={industryData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="startups" fill="#0f172a" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </TiltCard3D>
          </div>
        )}
      </section>
    </div>
  );
}
