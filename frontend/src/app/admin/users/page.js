"use client";

import { useEffect, useState } from "react";
import { API_URL } from "@/lib/config";

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/admin/users`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => setUsers(p?.data?.users || []))
      .finally(() => setLoading(false));
  }, []);

  async function toggleStatus(id, currentStatus) {
    const nextStatus = currentStatus === "active" ? "suspended" : "active";
    const r = await fetch(`${API_URL}/admin/users/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status: nextStatus }),
    });
    if (r.ok) {
      setUsers((prev) => prev.map((u) => (u._id === id ? { ...u, status: nextStatus } : u)));
    }
  }

  return (
    <div>
      <header className="border-b border-slate-200 bg-white px-5 py-5 md:px-8">
        <h1 className="text-xl font-semibold text-slate-950">Registered Users</h1>
        <p className="text-xs text-slate-500">Manage founders, global investors, co-founders, and admin accounts</p>
      </header>
      <section className="p-5 md:p-8">
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="5" className="px-5 py-12 text-center text-slate-500">Loading...</td></tr>
              ) : users.length ? (
                users.map((u) => (
                  <tr key={u._id} className="border-t border-slate-100">
                    <td className="px-5 py-4 font-semibold text-slate-950">{u.name}</td>
                    <td className="px-5 py-4 text-slate-600">{u.email}</td>
                    <td className="px-5 py-4 capitalize">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        {u.role}
                      </span>
                    </td>
                    <td className="px-5 py-4 capitalize">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        u.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                      }`}>
                        {u.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      {u.role !== "admin" && (
                        <button
                          onClick={() => toggleStatus(u._id, u.status)}
                          className="text-xs font-semibold text-slate-700 hover:text-emerald-700"
                        >
                          {u.status === "active" ? "Suspend" : "Activate"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan="5" className="px-5 py-12 text-center text-slate-500">No users found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
