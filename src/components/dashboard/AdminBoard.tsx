"use client";

/**
 * Admin dashboard in the glass style: people and roles at a glance, the
 * company's quotation trend, who is leading this year, and departments.
 */

import Link from "next/link";
import {
  Activity,
  Building2,
  KeyRound,
  ShieldCheck,
  Trophy,
  Users,
} from "@/lib/icons";
import MessagesPanel from "@/components/MessagesPanel";
import { BRAND } from "@/components/dashboard/kit";
import {
  CardHead,
  EmptyLine,
  GHOST_BTN,
  Glass,
  GlassHeader,
  PRIMARY_BTN,
  RateCard,
  StatStrip,
  TrendCard,
} from "@/components/dashboard/glass";
import { CardLink } from "@/components/dashboard/RoleDashboard";
import type { AdminDashboardData } from "@/components/dashboard/types";

const RANK_TONE = [
  "bg-gradient-to-b from-[#F2483F] to-[#B8140D] text-white shadow-[0_8px_18px_-8px_rgba(226,35,26,0.75)]",
  "bg-gradient-to-b from-[#3C3C3C] to-[#181818] text-white",
  "bg-white text-magic-charcoal ring-1 ring-black/10",
];

export default function AdminBoard({ data, name }: { data: AdminDashboardData; name: string }) {
  const { kpis, departments, leaders } = data;
  const year = new Date().getFullYear();
  const maxLead = Math.max(1, ...leaders.map((l) => l.thisYear));
  const maxDept = Math.max(1, ...departments.map((d) => d.quotations));
  const noRole = Math.max(0, kpis.users - kpis.withRole);

  return (
    <div className="space-y-5">
      <GlassHeader
        title={`Welcome back, ${name}`}
        subtitle="Your company at a glance: people, roles and output."
        actions={
          <>
            <Link href="/admin" className={GHOST_BTN}>
              <Users className="h-4 w-4" /> Users &amp; roles
            </Link>
            <Link href="/admin?tab=achievements" className={PRIMARY_BTN}>
              <Trophy className="h-4 w-4" /> Team report
            </Link>
          </>
        }
      />

      <StatStrip
        cells={[
          { label: "Users", value: kpis.users, icon: Users, red: true },
          { label: "Admins", value: kpis.admins, icon: ShieldCheck },
          { label: "With a role", value: kpis.withRole, icon: KeyRound },
          { label: "Departments", value: kpis.departments, icon: Building2 },
        ]}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <TrendCard className="lg:col-span-8" set={data.trend} title="Quotations created" noun="quotations" icon={Activity} />
        <RateCard
          className="lg:col-span-4"
          icon={KeyRound}
          title="Role coverage"
          sub={kpis.users ? `${kpis.withRole} of ${kpis.users} people have a role` : "No users yet"}
          pct={kpis.users ? Math.round((kpis.withRole / kpis.users) * 100) : null}
          caption="Covered"
          tiles={[
            { label: "With a role", value: kpis.withRole, color: BRAND.red },
            { label: "No role", value: noRole, color: BRAND.charcoal },
            { label: "Admins", value: kpis.admins, color: BRAND.silver },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Glass className="p-6">
          <CardHead
            icon={Trophy}
            tone="red"
            title={`Leading in ${year}`}
            sub="Quotations created this year"
            right={<CardLink href="/admin?tab=achievements">Full report</CardLink>}
          />
          <div className="mt-4">
            {leaders.length === 0 ? (
              <EmptyLine text="No quotations yet this year. The leaders will show here." />
            ) : (
              <ul className="space-y-1">
                {leaders.map((l, i) => (
                  <li key={l.id} className="flex items-center gap-3 rounded-2xl px-3 py-2.5">
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                        RANK_TONE[i] ?? "bg-black/[0.05] text-magic-graphite"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-magic-charcoal">{l.name}</p>
                        <p className="shrink-0 text-sm font-bold tabular-nums text-magic-charcoal">
                          {l.thisYear}
                          <span className="ml-1.5 text-[11px] font-medium text-magic-graphite">/ {l.allTime} all time</span>
                        </p>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/[0.06]">
                        <div className="mt-bar-in h-full rounded-full bg-magic-red" style={{ width: `${(l.thisYear / maxLead) * 100}%` }} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Glass>
        <div className="flex min-h-[320px] flex-col">
          <MessagesPanel />
        </div>
      </div>

      <Glass className="p-6">
        <CardHead icon={Building2} title="Departments" sub="People and quotations by department" />
        <div className="mt-4">
          {departments.length === 0 ? (
            <EmptyLine text="No users yet." />
          ) : (
            <div className="grid grid-cols-1 gap-x-8 gap-y-1 md:grid-cols-2">
              {departments.map((d) => (
                <div key={d.code} className="flex items-center gap-3 rounded-2xl px-3 py-2.5">
                  <span className="w-28 shrink-0 truncate rounded-lg bg-white/80 px-2 py-1 font-mono text-xs font-semibold text-magic-charcoal ring-1 ring-black/[0.05]">
                    {d.code}
                  </span>
                  <span className="w-20 shrink-0 text-xs text-magic-graphite">
                    <b className="font-semibold text-magic-charcoal">{d.users}</b> {d.users === 1 ? "person" : "people"}
                  </span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/[0.06]">
                    <div className="mt-bar-in h-full rounded-full bg-magic-charcoal" style={{ width: `${(d.quotations / maxDept) * 100}%` }} />
                  </div>
                  <span className="w-10 shrink-0 text-right text-sm font-bold tabular-nums text-magic-charcoal">{d.quotations}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Glass>
    </div>
  );
}
