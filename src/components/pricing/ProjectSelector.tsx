"use client";

import { useState, useMemo } from "react";
import { ChevronDown, Plus, Folder, Search, X } from "@/lib/icons";
import { cn } from "@/lib/pricing/utils";

interface Project {
  id: number;
  name: string;
  responsiblePerson?: string | null;
  parentProjectId?: number | null;
  revisionNumber?: number | null;
}

interface Props {
  projects: Project[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onCreateNew: (name: string) => Promise<void>;
}

export function ProjectSelector({
  projects,
  selectedId,
  onSelect,
  onCreateNew,
}: Props) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  const selected = projects.find((p) => p.id === selectedId);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => p.name.toLowerCase().includes(q));
  }, [projects, search]);

  // A revision badge ("v2", "v3"…) is only meaningful when more than
  // one row exists in the lineage. Compute that once so render stays cheap.
  const lineageSize = useMemo(() => {
    const counts = new Map<number, number>();
    for (const p of projects) {
      const root = p.parentProjectId ?? p.id;
      counts.set(root, (counts.get(root) ?? 0) + 1);
    }
    return counts;
  }, [projects]);

  const showRevision = (p: Project) => {
    const root = p.parentProjectId ?? p.id;
    return (lineageSize.get(root) ?? 0) > 1 && (p.revisionNumber ?? 1) >= 1;
  };

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setLoading(true);
    try {
      await onCreateNew(newName.trim());
      setNewName("");
      setCreating(false);
      setOpen(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-xl border border-black/[0.08] bg-white/90 px-3.5 py-2.5 text-left text-sm font-semibold",
          "transition-colors hover:border-black/[0.14] hover:bg-white",
          "focus:outline-none focus:ring-4 focus:ring-black/[0.04]",
          open && "border-black/20 bg-white"
        )}
      >
        <Folder className="h-4 w-4 shrink-0 text-magic-red" />
        <span className="min-w-0 flex-1 truncate text-magic-charcoal">
          {selected
            ? <>
                {selected.name}
                {showRevision(selected) && (
                  <span className="ml-1.5 rounded-full bg-black/[0.06] px-1.5 py-0.5 text-[10px] font-semibold text-magic-charcoal">
                    v{selected.revisionNumber ?? 1}
                  </span>
                )}
                {selected.responsiblePerson && (
                  <span className="ml-1.5 text-xs font-normal text-magic-graphite">— {selected.responsiblePerson}</span>
                )}
              </>
            : "Select Project…"}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-magic-graphite transition-transform",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 w-full min-w-[280px] overflow-hidden rounded-2xl border border-black/[0.06] bg-white shadow-mt-lift">
          {/* Create new project option */}
          <div className="border-b border-black/[0.06] p-1.5">
            {creating ? (
              <div className="flex items-center gap-2 p-2">
                <input
                  autoFocus
                  type="text"
                  placeholder="Project name…"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleCreate();
                    if (e.key === "Escape") {
                      setCreating(false);
                      setNewName("");
                    }
                  }}
                  className="flex-1 rounded-xl border border-black/[0.08] bg-white px-3 py-2 text-sm text-magic-charcoal placeholder:text-magic-graphite/60 focus:border-black/20 focus:outline-none focus:ring-4 focus:ring-black/[0.04]"
                />
                <button
                  onClick={handleCreate}
                  disabled={!newName.trim() || loading}
                  className="rounded-full bg-magic-charcoal px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-magic-red disabled:opacity-50"
                >
                  {loading ? "…" : "Add"}
                </button>
              </div>
            ) : (
              <button
                onClick={() => setCreating(true)}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-magic-red transition-colors hover:bg-magic-red/[0.06]"
              >
                <Plus className="h-3.5 w-3.5" />
                New Project…
              </button>
            )}
          </div>

          {/* Local search */}
          {projects.length > 3 && (
            <div className="border-b border-black/[0.06] p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-magic-graphite/70" />
                <input
                  type="text"
                  placeholder="Search projects…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-xl border border-black/[0.08] bg-black/[0.02] py-2 pl-8 pr-7 text-xs text-magic-charcoal placeholder:text-magic-graphite/60 focus:border-black/20 focus:bg-white focus:outline-none"
                />
                {search && (
                  <button
                    onClick={() => setSearch("")}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-magic-graphite hover:bg-black/[0.06] hover:text-magic-charcoal"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Existing projects */}
          <div className="max-h-56 overflow-y-auto p-1.5">
            {projects.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-magic-graphite">
                No projects yet
              </p>
            ) : filteredProjects.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-magic-graphite">
                No matches for &ldquo;{search}&rdquo;
              </p>
            ) : (
              filteredProjects.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    onSelect(p.id);
                    setOpen(false);
                    setSearch("");
                  }}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition-colors",
                    p.id === selectedId
                      ? "bg-magic-charcoal text-white"
                      : "text-magic-charcoal hover:bg-black/[0.04]"
                  )}
                >
                  <Folder
                    className={cn(
                      "h-3.5 w-3.5 flex-shrink-0",
                      p.id === selectedId ? "text-magic-red" : "text-magic-graphite/70"
                    )}
                  />
                  <span className="truncate">
                    {p.name}
                    {showRevision(p) && (
                      <span className={cn("ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold", p.id === selectedId ? "bg-white/15 text-white" : "bg-black/[0.06] text-magic-charcoal")}>
                        v{p.revisionNumber ?? 1}
                      </span>
                    )}
                    {p.responsiblePerson && (
                      <span className={cn("ml-1.5 text-xs", p.id === selectedId ? "text-white/60" : "text-magic-graphite")}>— {p.responsiblePerson}</span>
                    )}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* Click outside */}
      {open && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => {
            setOpen(false);
            setCreating(false);
            setNewName("");
            setSearch("");
          }}
        />
      )}
    </div>
  );
}
