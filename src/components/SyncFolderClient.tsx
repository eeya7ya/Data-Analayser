"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FolderSync,
  FolderOpen,
  RefreshCw,
  AlertTriangle,
  Play,
  Unplug,
  Folder,
  Upload,
  FileSpreadsheet,
  Coins,
  ShieldCheck,
  Globe,
  type LucideIcon,
} from "@/lib/icons";
import { IconTile } from "@/components/dashboard/kit";
import { GLASS } from "@/components/dashboard/glass";
import {
  isSyncSupported,
  loadDirHandle,
  pickDirectory,
  ensurePermission,
  clearDirHandle,
  runSync,
  type SyncReport,
} from "@/lib/fsSync";

const AUTO_INTERVAL_MS = 45_000;
const AUTO_PREF_KEY = "mt-sync-auto";

type Perm = "unknown" | "granted" | "prompt" | "denied";

export default function SyncFolderClient() {
  // Decided after mount: the server can't know the browser, and rendering the
  // "not available" card there made every Chrome load fail hydration.
  const [supported, setSupported] = useState<boolean | null>(null);
  useEffect(() => setSupported(isSyncSupported()), []);
  const [handle, setHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [folderName, setFolderName] = useState<string | null>(null);
  const [perm, setPerm] = useState<Perm>("unknown");
  const [syncing, setSyncing] = useState(false);
  const [report, setReport] = useState<SyncReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [autoOn, setAutoOn] = useState(false);
  const [progress, setProgress] = useState("");
  // A pass that ran out of PDF time leaves the rest for the next pass, which
  // starts on its own (while the tab is visible) until they're all made.
  const [pdfsLeft, setPdfsLeft] = useState(false);

  // Guards a sync pass so the interval never overlaps a still-running one.
  const runningRef = useRef(false);
  const handleRef = useRef<FileSystemDirectoryHandle | null>(null);
  handleRef.current = handle;

  const doSync = useCallback(async (opts?: { request?: boolean }) => {
    const h = handleRef.current;
    if (!h || runningRef.current) return;
    const ok = await ensurePermission(h, opts?.request ?? false);
    setPerm(ok ? "granted" : "prompt");
    if (!ok) return;
    runningRef.current = true;
    setSyncing(true);
    setError(null);
    setPdfsLeft(false);
    try {
      const r = await runSync(h, { onProgress: setProgress });
      setReport(r);
      // Carry on only while passes make progress (a pass that made none —
      // e.g. a full disk — would otherwise retry the same PDFs forever).
      setPdfsLeft(r.pdfsPending > 0 && r.pdfs > 0);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      runningRef.current = false;
      setSyncing(false);
      setProgress("");
    }
  }, []);

  // Restore a previously-picked folder on mount (permission must be re-granted
  // by a gesture, so we only *query* it here — never prompt).
  useEffect(() => {
    if (!supported) return;
    let alive = true;
    (async () => {
      const saved = await loadDirHandle();
      if (!alive || !saved) return;
      setHandle(saved);
      setFolderName(saved.name);
      const granted = await ensurePermission(saved, false);
      setPerm(granted ? "granted" : "prompt");
    })();
    try {
      setAutoOn(localStorage.getItem(AUTO_PREF_KEY) === "1");
    } catch {
      /* ignore */
    }
    return () => {
      alive = false;
    };
  }, [supported]);

  // Auto-sync loop: only while enabled, permission granted, and the tab is
  // visible. Runs once immediately, then on the interval.
  useEffect(() => {
    if (!autoOn || perm !== "granted" || !handle) return;
    void doSync();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void doSync();
    }, AUTO_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [autoOn, perm, handle, doSync]);

  useEffect(() => {
    if (!pdfsLeft || perm !== "granted" || !handle) return;
    let timer = 0;
    const go = () => {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", go);
      timer = window.setTimeout(() => void doSync(), 1000);
    };
    document.addEventListener("visibilitychange", go);
    go();
    return () => {
      document.removeEventListener("visibilitychange", go);
      window.clearTimeout(timer);
    };
  }, [pdfsLeft, perm, handle, doSync]);

  const onChoose = useCallback(async () => {
    setError(null);
    try {
      const picked = await pickDirectory();
      if (!picked) return;
      setHandle(picked);
      setFolderName(picked.name);
      setPerm("granted");
      // handleRef updates on the next render; sync on a microtask so it's set.
      handleRef.current = picked;
      void doSync();
    } catch (e) {
      // AbortError = user dismissed the picker; not an error worth showing.
      if ((e as Error).name !== "AbortError") setError((e as Error).message);
    }
  }, [doSync]);

  const onDisconnect = useCallback(async () => {
    await clearDirHandle();
    setHandle(null);
    setFolderName(null);
    setPerm("unknown");
    setReport(null);
    setPdfsLeft(false);
    setAutoOn(false);
    try {
      localStorage.removeItem(AUTO_PREF_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const toggleAuto = useCallback(() => {
    setAutoOn((v) => {
      const next = !v;
      try {
        localStorage.setItem(AUTO_PREF_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  if (supported === null) return null;
  if (!supported) {
    return (
      <section className={`${GLASS} p-5 sm:p-6`}>
        <div className="flex items-start gap-3">
          <IconTile icon={AlertTriangle} tone="dark" size="sm" />
          <div>
            <h2 className="text-[15px] font-semibold text-magic-charcoal">
              Not available in this browser
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-magic-graphite">
              Folder sync works in <b className="font-semibold text-magic-charcoal">Google Chrome</b> and{" "}
              <b className="font-semibold text-magic-charcoal">Microsoft Edge</b> on a computer. Open the
              app there to use it.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const connected = !!folderName && perm === "granted";
  const status = !folderName
    ? { label: "Not connected", dot: "bg-magic-silver", text: "text-magic-graphite" }
    : connected
      ? syncing
        ? { label: "Syncing", dot: "bg-magic-red animate-pulse", text: "text-magic-red" }
        : { label: "Connected", dot: "bg-emerald-500", text: "text-emerald-700" }
      : { label: "Needs access", dot: "bg-amber-500", text: "text-amber-700" };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      {/* ── status + actions ── */}
      <section className={`${GLASS} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center gap-3">
          <IconTile icon={FolderSync} tone={connected ? "red" : "dark"} />
          <div className="min-w-[10rem] flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-magic-graphite">
              Your PC folder
            </p>
            <h2 className="mt-0.5 truncate text-[17px] font-semibold leading-tight text-magic-charcoal">
              {folderName ?? "No folder chosen yet"}
            </h2>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold ring-1 ring-black/[0.06] ${status.text}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
            {status.label}
          </span>
        </div>

        <p className="mt-4 text-sm text-magic-graphite">
          {!folderName
            ? "Pick a folder on your PC. Your project files will be mirrored into it."
            : connected
              ? "Files mirror both ways while this tab is open."
              : "Reconnect to give the browser folder access for this session."}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {!folderName && (
            <Btn onClick={onChoose} primary>
              <FolderOpen className="h-4 w-4" />
              Choose sync folder
            </Btn>
          )}
          {folderName && !connected && (
            <Btn onClick={() => void doSync({ request: true })} primary>
              <Play className="h-4 w-4" />
              Reconnect &amp; sync
            </Btn>
          )}
          {connected && (
            <Btn onClick={() => void doSync()} disabled={syncing} primary>
              <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Syncing…" : "Sync now"}
            </Btn>
          )}
          {folderName && (
            <Btn onClick={onChoose}>
              <FolderOpen className="h-4 w-4" />
              Change
            </Btn>
          )}
          {folderName && (
            <Btn onClick={onDisconnect}>
              <Unplug className="h-4 w-4" />
              Disconnect
            </Btn>
          )}
        </div>

        {connected && (
          <div className="mt-5 flex items-center gap-3 rounded-2xl bg-white/75 px-4 py-3 ring-1 ring-black/[0.04]">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-magic-charcoal">Auto-sync</p>
              <p className="text-xs text-magic-graphite">Every 45 seconds while this tab is open</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoOn}
              aria-label="Auto-sync every 45 seconds"
              onClick={toggleAuto}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-magic-red/40 ${
                autoOn ? "bg-magic-red" : "bg-black/15"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  autoOn ? "translate-x-[22px]" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>
        )}

        {syncing && (
          <div className="mt-4">
            <div className="h-1 overflow-hidden rounded-full bg-black/[0.06]">
              <div className="h-full w-1/3 animate-[mtSyncBar_1.2s_ease-in-out_infinite] rounded-full bg-magic-red" />
            </div>
            {progress && <p className="mt-2 text-xs text-magic-graphite">{progress}</p>}
            <style>{"@keyframes mtSyncBar{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}"}</style>
          </div>
        )}

        {error && (
          <p className="mt-4 flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        {report && (
          <div className="mt-5 border-t border-black/[0.06] pt-5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-semibold text-magic-charcoal">Last sync</p>
              <p className="text-xs tabular-nums text-magic-graphite">
                {new Date(report.ranAt).toLocaleTimeString()}
              </p>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
              <Stat label="Downloaded" value={report.downloaded} />
              <Stat label="Uploaded" value={report.uploaded} />
              <Stat label="Quotations" value={report.quotations} />
              <Stat label="PDFs" value={report.pdfs} />
              <Stat label="Pricing" value={report.pricing} />
              <Stat label="In sync" value={report.skipped} />
            </div>
            {report.pdfsPending > 0 && (
              <p className="mt-3 text-xs text-magic-graphite">
                {report.pdfsPending} more PDF{report.pdfsPending === 1 ? "" : "s"} to make. The sync
                carries on with them while this tab is open.
              </p>
            )}
            {report.errors.length > 0 && (
              <div className="mt-3 rounded-2xl bg-red-50 px-4 py-3 ring-1 ring-red-200">
                <p className="text-xs font-semibold text-red-700">
                  {report.errors.length} problem{report.errors.length === 1 ? "" : "s"}
                </p>
                <ul className="mt-1 max-h-32 list-disc space-y-0.5 overflow-y-auto pl-5 text-xs text-red-600">
                  {report.errors.slice(0, 20).map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {report && report.legacyFolders.length > 0 && (
          <div className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {report.legacyFolders.length} folder
              {report.legacyFolders.length === 1 ? " uses" : "s use"} the old layout
            </div>
            <p className="mt-1 text-xs text-amber-900/80">
              Files now live in <b>Companies</b>, <b>Individual clients</b> and{" "}
              <b>Unclassified clients</b>, as in the app. The folders below are no longer updated.
              Nothing was deleted; remove them yourself once you have checked the new ones.
            </p>
            <p className="mt-1 max-h-20 overflow-y-auto text-xs text-amber-900/70">
              {report.legacyFolders.join(" · ")}
            </p>
          </div>
        )}
      </section>

      {/* ── how it works ── */}
      <section className={`${GLASS} p-5 sm:p-6`}>
        <p className="text-[15px] font-semibold text-magic-charcoal">How it works</p>
        <ol className="mt-4 space-y-4">
          <Step n={1} icon={Folder} title="Same folders as the app">
            <span className="mt-1.5 flex flex-wrap gap-1.5">
              <Chip>Companies › Company › Person › Project</Chip>
              <Chip>Individual clients › Client › Project</Chip>
              <Chip>Unclassified clients › Client › Project</Chip>
            </span>
          </Step>
          <Step n={2} icon={Upload} title="Drop a file to upload it">
            Inside a project, a file put in{" "}
            <Chip>BOQs</Chip> <Chip>Quotation files</Chip> <Chip>PO files</Chip> or{" "}
            <Chip>Other files</Chip> uploads to that project on the next sync.
          </Step>
          <Step n={3} icon={FileSpreadsheet} title="Quotations come down ready">
            Each project&rsquo;s <Chip>Quotations</Chip> folder gets an editable Excel, a read-only
            Excel and the PDF Full. They update when you edit in the app.
          </Step>
          <Step n={4} icon={Coins} title="Pricing exports">
            Priced projects go to <Chip>_Pricing</Chip>, one folder per manufacturer.
          </Step>
          <Step n={5} icon={ShieldCheck} title="Nothing is deleted">
            Edits to an uploaded file are not sent again; save it under a new name for a new
            version.
          </Step>
          <Step n={6} icon={Globe} title="Chrome or Edge, tab open">
            Sync runs only while this tab is open. The browser asks for folder access once per
            session.
          </Step>
        </ol>
      </section>
    </div>
  );
}

function Step({
  n,
  icon: Icon,
  title,
  children,
}: {
  n: number;
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex gap-3">
      <span className="relative mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white text-magic-red shadow-mt-card ring-1 ring-black/[0.05]">
        <Icon className="h-4 w-4" />
        <span className="absolute -right-1.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-magic-charcoal px-1 text-[9px] font-bold text-white">
          {n}
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-magic-charcoal">{title}</p>
        <div className="mt-0.5 text-[13px] leading-relaxed text-magic-graphite">{children}</div>
      </div>
    </li>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-md bg-black/[0.045] px-1.5 py-0.5 text-[12px] font-medium leading-tight text-magic-charcoal">
      {children}
    </span>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-white/75 px-3 py-2.5 ring-1 ring-black/[0.04]">
      <p className="text-[18px] font-bold leading-none tabular-nums text-magic-charcoal">{value}</p>
      <p className="mt-1.5 text-[11px] text-magic-graphite">{label}</p>
    </div>
  );
}

function Btn({
  children,
  onClick,
  primary,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:pointer-events-none disabled:opacity-60 ${
        primary
          ? "bg-gradient-to-br from-magic-red to-magic-crimson text-white shadow-mt-red hover:-translate-y-0.5"
          : "bg-white text-magic-charcoal shadow-mt-card ring-1 ring-black/[0.08] hover:text-magic-red"
      }`}
    >
      {children}
    </button>
  );
}
