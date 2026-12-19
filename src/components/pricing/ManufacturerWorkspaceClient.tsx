"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, Factory, Pencil, Check, X } from "@/lib/icons";
import { PricingSheet } from "@/components/pricing/PricingSheet";
import { GlobalProjectSearch } from "@/components/pricing/GlobalProjectSearch";
import { ManufacturerBackup } from "@/components/pricing/ManufacturerBackup";
import { BrandTick, IconTile } from "@/components/dashboard/kit";

interface Manufacturer {
  id: number;
  name: string;
}

/**
 * Client shell for a single pricing manufacturer's workspace —
 * editable header, global search bar, backup tools, and the embedded
 * PricingSheet. Mounted from the server page at
 * /pricing/manufacturer/[id]/page.tsx which handles auth and the host
 * TopBar.
 */
export default function ManufacturerWorkspaceClient() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = parseInt(params.id as string);

  const [manufacturer, setManufacturer] = useState<Manufacturer | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");

  const initialProjectParam = searchParams.get("project");
  const [requestedProjectId, setRequestedProjectId] = useState<number | null>(
    initialProjectParam ? parseInt(initialProjectParam, 10) : null,
  );

  const ownerParam = searchParams.get("owner");
  const ownerUserId = ownerParam ? parseInt(ownerParam, 10) : null;

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/pricing/manufacturers/${id}`);
        if (!res.ok) {
          router.push("/pricing");
          return;
        }
        const data = await res.json();
        setManufacturer(data);
        setEditName(data.name);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, router]);

  const handleSaveName = async () => {
    if (!editName.trim() || !manufacturer) return;
    const res = await fetch(`/api/pricing/manufacturers/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editName.trim() }),
    });
    if (res.ok) {
      const updated = await res.json();
      setManufacturer(updated);
    }
    setEditing(false);
  };

  if (!loading && !manufacturer) return null;

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 px-4 pb-14 pt-7 sm:px-6 lg:px-10">
      {/* Page heading — dashboard style: red double-tick eyebrow back to the
          pricing dashboard, big charcoal manufacturer name, tools on the right. */}
      <header className="flex flex-wrap items-end justify-between gap-4 pb-1">
        <div className="min-w-0">
          <Link
            href="/pricing"
            className="group flex h-4 items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-magic-graphite transition-colors hover:text-magic-red"
          >
            <BrandTick />
            <ChevronLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
            Pricing dashboard
          </Link>

          <div className="mt-3 flex items-center gap-3">
            <IconTile icon={Factory} tone="dark" />
            {loading ? (
              <div className="h-8 w-48 animate-pulse rounded-lg bg-black/[0.06]" />
            ) : editing ? (
              <div className="flex items-center gap-2">
                <input
                  autoFocus
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveName();
                    if (e.key === "Escape") {
                      setEditing(false);
                      setEditName(manufacturer!.name);
                    }
                  }}
                  className="rounded-xl border border-black/[0.1] bg-white px-3 py-1.5 text-xl font-bold text-magic-charcoal focus:border-black/20 focus:outline-none focus:ring-4 focus:ring-black/[0.04]"
                />
                <button
                  onClick={handleSaveName}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-magic-charcoal text-white hover:bg-black"
                >
                  <Check className="h-4 w-4" />
                </button>
                <button
                  onClick={() => {
                    setEditing(false);
                    setEditName(manufacturer!.name);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.08] bg-white text-magic-graphite hover:text-magic-charcoal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex min-w-0 items-center gap-2">
                <h1 className="truncate text-[26px] font-bold tracking-tight text-magic-charcoal sm:text-[30px]">
                  {manufacturer!.name}
                </h1>
                <button
                  onClick={() => setEditing(true)}
                  title="Rename"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-magic-graphite/60 transition-colors hover:bg-white hover:text-magic-charcoal"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {!loading && manufacturer && (
          <div className="flex flex-wrap items-center gap-2">
            <GlobalProjectSearch
              currentManufacturerId={id}
              currentOwnerUserId={ownerUserId}
              onLocalSelect={(projectId) => {
                if (typeof window !== "undefined") {
                  const sp = new URLSearchParams(window.location.search);
                  sp.set("project", String(projectId));
                  window.history.replaceState(
                    null,
                    "",
                    `${window.location.pathname}?${sp.toString()}`,
                  );
                }
                setRequestedProjectId(projectId);
              }}
            />
            <ManufacturerBackup
              manufacturerId={id}
              manufacturerName={manufacturer.name}
              ownerUserId={ownerUserId}
              onRestored={() => setReloadKey((k) => k + 1)}
            />
          </div>
        )}
      </header>

      <PricingSheet
        manufacturerId={id}
        manufacturerName={manufacturer?.name ?? ""}
        initialProjectId={requestedProjectId}
        reloadKey={reloadKey}
        ownerUserId={ownerUserId}
      />
    </div>
  );
}
