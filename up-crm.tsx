"use client";

import { useEffect, useState } from "react";

// Same-origin rule as page.tsx: tunnel routes /api/v1/* to the gateway.
const GATEWAY_URL =
  typeof window !== "undefined" && window.location.hostname === "localhost" ? "http://localhost:4101" : "";

const STAGES = ["LEAD", "PITCH", "LIVE"] as const;
type Stage = (typeof STAGES)[number];

interface Lead {
  id: string;
  name: string;
  contact: string | null;
  venture: string | null;
  stage: Stage;
  notes: string | null;
  updatedAt: string;
}

const VENTURES = ["DGT.LZ", "Sema", "KIRI", "Aethers", "SIC"];
const ROTATION = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const STAGE_TONE: Record<Stage, string> = {
  LEAD: "text-haze-haze",
  PITCH: "text-amber-300",
  LIVE: "text-emerald-300",
};

export function CrmTab({ token }: { token: string }) {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<Stage | "ALL">("ALL");
  const [form, setForm] = useState({ name: "", contact: "", venture: VENTURES[0] });

  async function call(path: string, method = "GET", body?: unknown) {
    const res = await fetch(`${GATEWAY_URL}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(json?.error?.message ?? `HTTP ${res.status}`);
    return json;
  }

  async function reload() {
    try {
      const json = await call("/api/v1/operator/crm/leads");
      setLeads(json.data);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function mutate(fn: () => Promise<unknown>, okMsg: string) {
    try {
      await fn();
      setNotice(okMsg);
      setTimeout(() => setNotice(null), 3000);
      await reload();
    } catch (e) {
      setNotice(`ERROR: ${(e as Error).message}`);
      setTimeout(() => setNotice(null), 5000);
    }
  }

  const visible = (leads ?? []).filter((l) => filter === "ALL" || l.stage === filter);
  const counts = STAGES.map((s) => ({ stage: s, n: (leads ?? []).filter((l) => l.stage === s).length }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="font-display text-sm font-bold text-haze-white">Client pipeline</div>
          <div className="mt-0.5 font-mono text-[10px] text-haze-haze">
            Keputusan: klien mana yang digerakkan minggu ini.
          </div>
        </div>
        {notice && (
          <div
            className={`rounded-md px-3 py-1.5 font-mono text-[11px] ${
              notice.startsWith("ERROR") ? "bg-red-500/15 text-red-300" : "bg-emerald-500/15 text-emerald-300"
            }`}
          >
            {notice}
          </div>
        )}
      </div>

      {error && <div className="text-[13px] text-amber-300">Failed to load: {error}</div>}

      <div className="grid grid-cols-3 gap-3">
        {counts.map((c) => (
          <div key={c.stage} className="card p-3">
            <div className="stat-label">{c.stage}</div>
            <div className={`font-display text-xl font-bold ${STAGE_TONE[c.stage]}`}>{c.n}</div>
          </div>
        ))}
      </div>

      <div className="card p-4">
        <div className="stat-label mb-2">Tambah lead</div>
        <div className="flex flex-wrap gap-2">
          <input
            className="min-w-40 flex-1 rounded-md border border-obsidian-600/50 bg-obsidian-900 px-2 py-1.5 font-mono text-[12px] text-haze-bright outline-none focus:border-glint"
            placeholder="Nama klinik / klien"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            className="min-w-36 flex-1 rounded-md border border-obsidian-600/50 bg-obsidian-900 px-2 py-1.5 font-mono text-[12px] text-haze-bright outline-none focus:border-glint"
            placeholder="Kontak (WA/IG)"
            value={form.contact}
            onChange={(e) => setForm({ ...form, contact: e.target.value })}
          />
          <select
            className="rounded-md border border-obsidian-600/50 bg-obsidian-900 px-2 py-1.5 font-mono text-[12px] text-haze-bright outline-none"
            value={form.venture}
            onChange={(e) => setForm({ ...form, venture: e.target.value })}
          >
            {VENTURES.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <button
            className="rounded-md bg-glint px-3 py-1.5 font-mono text-[11px] font-bold text-obsidian-950 disabled:opacity-40"
            disabled={!form.name.trim()}
            onClick={() =>
              mutate(async () => {
                await call("/api/v1/operator/crm/leads", "POST", {
                  name: form.name,
                  contact: form.contact || undefined,
                  venture: form.venture,
                });
                setForm({ name: "", contact: "", venture: form.venture });
              }, "Lead ditambahkan")
            }
          >
            + Lead
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1">
        {(["ALL", ...STAGES] as const).map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`tab ${filter === s ? "tab-on" : ""}`}>
            {s}
          </button>
        ))}
        <div className="flex-1" />
        <a href="https://markas-omega.vercel.app" target="_blank" rel="noreferrer" className="font-mono text-[11px] text-glint">
          BUKA MARKAS &rarr;
        </a>
      </div>

      <div className="card divide-y divide-obsidian-600/40">
        {visible.length === 0 && (
          <div className="px-4 py-6 text-center font-mono text-[11px] text-haze-haze">
            {leads === null ? "memuat..." : "Belum ada lead di tahap ini."}
          </div>
        )}
        {visible.map((l) => (
          <div key={l.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
            <div className="min-w-40 flex-1">
              <div className="text-[13px] text-haze-bright">{l.name}</div>
              <div className="font-mono text-[10px] text-haze-haze">
                {[l.venture, l.contact].filter(Boolean).join(" ┬╖ ") || "ΓÇö"}
              </div>
            </div>
            <select
              className="rounded-md border border-obsidian-600/50 bg-obsidian-900 px-2 py-1 font-mono text-[11px] text-haze-bright outline-none"
              value={l.stage}
              onChange={(e) =>
                mutate(
                  () => call(`/api/v1/operator/crm/leads/${l.id}`, "PATCH", { stage: e.target.value }),
                  `${l.name} ΓåÆ ${e.target.value}`,
                )
              }
            >
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              className="font-mono text-[11px] text-haze-haze hover:text-red-300"
              onClick={() => mutate(() => call(`/api/v1/operator/crm/leads/${l.id}`, "DELETE"), "Lead dihapus")}
            >
              hapus
            </button>
          </div>
        ))}
      </div>

      <div className="card p-4">
        <div className="stat-label mb-2">Venture rotation</div>
        <div className="grid grid-cols-5 gap-2">
          {ROTATION.map((d, i) => (
            <div key={d} className="rounded-md bg-obsidian-900 px-2 py-1.5 text-center">
              <div className="font-mono text-[10px] uppercase tracking-widest text-haze-haze">{d}</div>
              <div className="text-[12px] text-haze-bright">{VENTURES[i]}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
