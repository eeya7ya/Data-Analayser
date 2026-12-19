"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { confirmDelete } from "@/lib/confirmDelete";
import {
  NotebookPen,
  Plus,
  Trash2,
  Download,
  Check,
} from "@/lib/icons";
import Spinner from "@/components/Spinner";
import PageHeader from "@/components/PageHeader";

/**
 * My Notes — a per-user notebook. A sidebar lists the user's notes; the
 * editor pane autosaves the selected note (debounced) and can export it to
 * a branded PDF (MagicTech logo + "My Notes" header) generated client-side
 * with jsPDF. All data is private to the signed-in user.
 */

interface Note {
  id: number;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
}

type SaveState = "idle" | "saving" | "saved";

export default function NotesClient({ authorName }: { authorName: string }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [loading, setLoading] = useState(true);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selected = notes.find((n) => n.id === selectedId) ?? null;

  const loadNotes = useCallback(async (selectFirst = false) => {
    try {
      const res = await fetch("/api/notes", { cache: "no-store" });
      const data = (await res.json()) as { notes?: Note[] };
      const list = data.notes ?? [];
      setNotes(list);
      if (selectFirst && list.length > 0) {
        setSelectedId(list[0].id);
        setTitle(list[0].title);
        setBody(list[0].body);
      }
    } catch {
      setNotes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotes(true);
  }, [loadNotes]);

  function selectNote(n: Note) {
    // Flush any pending save for the note we're leaving.
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    setSelectedId(n.id);
    setTitle(n.title);
    setBody(n.body);
    setSaveState("idle");
  }

  async function createNote() {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Untitled note", body: "" }),
    });
    const data = (await res.json()) as { note?: Note };
    if (data.note) {
      setNotes((prev) => [data.note!, ...prev]);
      setSelectedId(data.note.id);
      setTitle(data.note.title);
      setBody(data.note.body);
      setSaveState("idle");
    }
  }

  // Debounced autosave whenever the editor fields change for a real note.
  const scheduleSave = useCallback(
    (id: number, nextTitle: string, nextBody: string) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      setSaveState("saving");
      saveTimer.current = setTimeout(async () => {
        try {
          const res = await fetch(`/api/notes/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: nextTitle, body: nextBody }),
          });
          const data = (await res.json()) as { note?: Note };
          if (data.note) {
            setNotes((prev) =>
              prev
                .map((n) => (n.id === id ? data.note! : n))
                .sort(
                  (a, b) =>
                    new Date(b.updated_at).getTime() -
                    new Date(a.updated_at).getTime(),
                ),
            );
          }
          setSaveState("saved");
          setTimeout(() => setSaveState("idle"), 1500);
        } catch {
          setSaveState("idle");
        }
      }, 900);
    },
    [],
  );

  function onTitleChange(v: string) {
    setTitle(v);
    if (selectedId) scheduleSave(selectedId, v, body);
  }
  function onBodyChange(v: string) {
    setBody(v);
    if (selectedId) scheduleSave(selectedId, title, v);
  }

  async function deleteNote(id: number) {
    if (!confirmDelete("Permanently delete this note?")) return;
    await fetch(`/api/notes/${id}`, { method: "DELETE" });
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      if (selectedId === id) {
        if (next.length > 0) {
          setSelectedId(next[0].id);
          setTitle(next[0].title);
          setBody(next[0].body);
        } else {
          setSelectedId(null);
          setTitle("");
          setBody("");
        }
      }
      return next;
    });
  }

  async function downloadPdf() {
    if (!selected) return;
    await exportNoteToPdf(
      { title: title || "Untitled note", body, updated_at: selected.updated_at },
      authorName,
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        className="mb-6"
        eyebrow="Workspace"
        title="My Notes"
        subtitle="Your private notebook. Saves as you type and exports to PDF."
      />

      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-[18rem_1fr]">
        {/* Sidebar */}
        <aside className="flex flex-col rounded-[22px] border border-white/80 bg-white/75 shadow-mt-card backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-magic-border/60 px-3 py-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-magic-ink/50">
              {notes.length} note{notes.length === 1 ? "" : "s"}
            </span>
            <button
              onClick={() => void createNote()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-br from-magic-red to-magic-crimson px-3 py-1.5 text-xs font-semibold text-white shadow-mt-red transition-transform hover:-translate-y-0.5"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </button>
          </div>
          <div className="max-h-[60vh] flex-1 overflow-y-auto p-2 lg:max-h-none">
            {loading ? (
              <p className="px-2 py-6 text-center text-xs text-magic-ink/40">
                Loading…
              </p>
            ) : notes.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-magic-ink/40">
                No notes yet. Hit “New” to start one.
              </p>
            ) : (
              <ul className="space-y-1">
                {notes.map((n) => {
                  const active = n.id === selectedId;
                  return (
                    <li key={n.id}>
                      <button
                        onClick={() => selectNote(n)}
                        className={`relative w-full rounded-xl px-3 py-2.5 text-left transition-colors ${
                          active
                            ? "bg-white shadow-mt-card ring-1 ring-black/[0.05]"
                            : "hover:bg-white/70"
                        }`}
                      >
                        {active && (
                          <span className="absolute inset-y-2.5 left-0 w-[3px] rounded-full bg-magic-red" />
                        )}
                        <p
                          className={`truncate text-sm font-semibold ${
                            active ? "text-magic-charcoal" : "text-magic-charcoal/85"
                          }`}
                        >
                          {n.title || "Untitled note"}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-magic-ink/45">
                          {n.body.trim()
                            ? n.body.replace(/\s+/g, " ").slice(0, 48)
                            : "Empty"}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Editor */}
        <section className="flex flex-1 flex-col rounded-[22px] border border-white/80 bg-white/75 shadow-mt-card backdrop-blur-xl">
          {selected ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-magic-border/60 px-4 py-3">
                <div className="flex items-center gap-2 text-xs text-magic-ink/45">
                  {saveState === "saving" ? (
                    <>
                      <Spinner size={12} /> Saving…
                    </>
                  ) : saveState === "saved" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-tone-500" /> Saved
                    </>
                  ) : (
                    <>
                      Edited{" "}
                      {new Date(selected.updated_at).toLocaleDateString()}
                    </>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => void downloadPdf()}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-magic-charcoal shadow-mt-card ring-1 ring-black/[0.06] transition-colors hover:text-magic-red"
                  >
                    <Download className="h-4 w-4" />
                    PDF
                  </button>
                  <button
                    onClick={() => void deleteNote(selected.id)}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-magic-red shadow-mt-card ring-1 ring-black/[0.06] transition-colors hover:bg-magic-red hover:text-white"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </button>
                </div>
              </div>
              <div className="flex flex-1 flex-col px-4 py-3">
                <input
                  value={title}
                  onChange={(e) => onTitleChange(e.target.value)}
                  placeholder="Note title"
                  className="w-full border-0 bg-transparent text-xl font-bold text-magic-ink placeholder:text-magic-ink/30 focus:outline-none focus:ring-0"
                />
                <textarea
                  value={body}
                  onChange={(e) => onBodyChange(e.target.value)}
                  placeholder="Start writing…"
                  className="mt-2 min-h-[40vh] w-full flex-1 resize-none border-0 bg-transparent text-sm leading-relaxed text-magic-ink/85 placeholder:text-magic-ink/30 focus:outline-none focus:ring-0"
                />
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <NotebookPen className="h-10 w-10 text-magic-ink/20" />
              <p className="mt-3 text-sm font-semibold text-magic-ink/60">
                No note selected
              </p>
              <p className="mt-1 text-xs text-magic-ink/40">
                Pick a note on the left, or create a new one.
              </p>
              <button
                onClick={() => void createNote()}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-magic-red to-magic-crimson px-4 py-2.5 text-sm font-semibold text-white shadow-mt-red transition-transform hover:-translate-y-0.5"
              >
                <Plus className="h-4 w-4" />
                New note
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/** Fetch /logo.png as a data URL for embedding in the PDF. */
async function loadLogo(): Promise<{
  dataUrl: string;
  width: number;
  height: number;
} | null> {
  try {
    const res = await fetch("/logo.png");
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const dims = await new Promise<{ width: number; height: number }>(
      (resolve) => {
        const img = new Image();
        img.onload = () => resolve({ width: img.width, height: img.height });
        img.onerror = () => resolve({ width: 1, height: 1 });
        img.src = dataUrl;
      },
    );
    return { dataUrl, ...dims };
  } catch {
    return null;
  }
}

/** "19 December 2026" — a document date, same on every machine's locale. */
function docDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/**
 * Render a single note as a clean A4 company document:
 *   page 1  logo left, "PERSONAL NOTE" + date right, a hairline with the
 *           red brand accent, the title, then a light details strip
 *           (author, last edited, words);
 *   body    paragraphs, "-" / "*" / "•" bullets and "1." numbered lines
 *           with hanging indents, automatic page breaks;
 *   pages   2+ carry a slim running header with the title;
 *   footer  on every page: MagicTech · title on the left, Page x of y on
 *           the right.
 */
async function exportNoteToPdf(
  note: { title: string; body: string; updated_at: string },
  authorName: string,
) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const M = 20; // side margin
  const W = pageW - M * 2;
  const BOTTOM = pageH - 24; // body stops above the footer
  const title = (note.title || "Untitled note").trim();

  const INK: [number, number, number] = [43, 43, 43]; // charcoal
  const GREY: [number, number, number] = [96, 96, 96]; // graphite
  const SOFT: [number, number, number] = [150, 150, 154];
  const RED: [number, number, number] = [226, 35, 26];
  const RULE: [number, number, number] = [226, 226, 230];

  /** Right-aligned letter-spaced caps (jsPDF's align ignores charSpace). */
  const capsRight = (txt: string, y: number, cs: number) => {
    const w = doc.getTextWidth(txt) + cs * (txt.length - 1);
    doc.text(txt, pageW - M - w, y, { charSpace: cs });
  };

  const rule = (y: number, accent: number) => {
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.3);
    doc.line(M, y, pageW - M, y);
    if (accent > 0) {
      doc.setDrawColor(...RED);
      doc.setLineWidth(0.9);
      doc.line(M, y, M + accent, y);
    }
  };

  // ── page 1 header ───────────────────────────────────────────────
  const logo = await loadLogo();
  let y = M;
  if (logo) {
    const lw = 44;
    const lh = (logo.height / logo.width) * lw;
    doc.addImage(logo.dataUrl, "PNG", M, M - 2, lw, lh);
    y = Math.max(y, M - 2 + lh);
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...GREY);
  capsRight("PERSONAL NOTE", M + 2.5, 0.6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  doc.text(docDate(note.updated_at), pageW - M, M + 8, { align: "right" });

  y = Math.max(y, M + 10) + 7;
  rule(y, 18);
  y += 13;

  // ── title ───────────────────────────────────────────────────────
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...INK);
  const titleLines = doc.splitTextToSize(title, W) as string[];
  doc.text(titleLines, M, y);
  y += (titleLines.length - 1) * 8.2 + 7;

  // ── details strip ───────────────────────────────────────────────
  const words = (note.body.match(/\S+/g) || []).length;
  const edited = new Date(note.updated_at);
  const editedTxt = Number.isNaN(edited.getTime())
    ? ""
    : `${docDate(note.updated_at)}, ${edited.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
  const cells: [string, string][] = [
    ["AUTHOR", authorName],
    ["LAST EDITED", editedTxt],
    ["WORDS", String(words)],
  ];
  const stripH = 15;
  doc.setFillColor(246, 246, 247);
  doc.roundedRect(M, y, W, stripH, 2, 2, "F");
  const colW = W / cells.length;
  cells.forEach(([label, value], i) => {
    const x = M + 5 + i * colW;
    if (i > 0) {
      doc.setDrawColor(...RULE);
      doc.setLineWidth(0.3);
      doc.line(M + i * colW, y + 3.5, M + i * colW, y + stripH - 3.5);
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.8);
    doc.setTextColor(...SOFT);
    doc.text(label, x, y + 5.6, { charSpace: 0.5 });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...INK);
    const v = doc.splitTextToSize(value || "—", colW - 8) as string[];
    doc.text(v[0], x, y + 10.8);
  });
  y += stripH + 11;

  // ── body ────────────────────────────────────────────────────────
  const LH = 5.6; // line height at 10.5pt
  const newPage = () => {
    doc.addPage();
    // slim running header on continuation pages
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...GREY);
    const t = doc.splitTextToSize(title, W - 40) as string[];
    doc.text(t[0] + (t.length > 1 ? "…" : ""), M, M - 2);
    doc.setFont("helvetica", "normal");
    capsRight("PERSONAL NOTE", M - 2, 0.5);
    rule(M + 1.5, 10);
    y = M + 10;
    // back to body type, so a paragraph split across pages keeps its size
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(...INK);
  };
  const ensure = (h: number) => {
    if (y + h > BOTTOM) newPage();
  };

  doc.setFontSize(10.5);
  let gap = false;
  for (const raw of (note.body || "").replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim()) {
      gap = true;
      continue;
    }
    if (gap) {
      y += 2.6;
      gap = false;
    }
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    const num = line.match(/^\s*(\d{1,3})[.)]\s+(.*)$/);
    const lead = !bullet && !num && /:$/.test(line.trim()) && line.trim().length <= 60;
    let indent = 0;
    let text = line.trim();
    if (bullet) {
      indent = 6;
      text = bullet[1];
    } else if (num) {
      indent = 7;
      text = num[2];
    }
    if (lead) y += 1.2;
    doc.setFont("helvetica", lead ? "bold" : "normal");
    doc.setFontSize(10.5);
    const wrapped = doc.splitTextToSize(text, W - indent) as string[];
    wrapped.forEach((part, i) => {
      ensure(LH);
      if (i === 0 && bullet) {
        doc.setFillColor(...RED);
        doc.circle(M + 1.6, y - 1.25, 0.75, "F");
      } else if (i === 0 && num) {
        doc.setFont("helvetica", "bold");
        doc.setTextColor(...RED);
        doc.text(`${num[1]}.`, M, y);
        doc.setFont("helvetica", "normal");
      }
      if (lead) doc.setFont("helvetica", "bold");
      doc.setTextColor(...INK);
      doc.text(part, M + indent, y);
      y += LH;
    });
    if (lead) doc.setFont("helvetica", "normal");
    if (bullet || num) y += 0.8;
  }
  if (!note.body.trim()) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(10.5);
    doc.setTextColor(...SOFT);
    doc.text("This note is empty.", M, y);
  }

  // ── footer on every page ────────────────────────────────────────
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    const fy = pageH - 14;
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.3);
    doc.line(M, fy - 4.5, pageW - M, fy - 4.5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...RED);
    doc.text("MagicTech", M, fy);
    const mtW = doc.getTextWidth("MagicTech");
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...GREY);
    const ft = doc.splitTextToSize(`· ${title}`, W - mtW - 30) as string[];
    doc.text(ft[0] + (ft.length > 1 ? "…" : ""), M + mtW + 2, fy);
    doc.text(`Page ${i} of ${total}`, pageW - M, fy, { align: "right" });
  }

  const safe = (note.title || "note")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 50) || "note";
  doc.save(`MyNotes-${safe}.pdf`);
}
