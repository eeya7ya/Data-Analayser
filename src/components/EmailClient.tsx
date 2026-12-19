"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Mail, RefreshCw, Pencil, Send, X, Check, Inbox, CornerUpLeft } from "@/lib/icons";
import { IconTile } from "@/components/dashboard/kit";
import { GLASS, PRIMARY_BTN, GHOST_BTN } from "@/components/dashboard/glass";
import PageHeader from "@/components/PageHeader";

interface MessageSummary {
  uid: number;
  subject: string;
  from: string;
  date: string | null;
  seen: boolean;
}

interface MessageDetail extends MessageSummary {
  to: string;
  text: string;
  html: string | null;
}

function fmtDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString();
}

/** Short list date: the time for today, "18 Dec" for this year, else the full date. */
function fmtShort(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  if (d.toDateString() === now.toDateString())
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (d.getFullYear() === now.getFullYear())
    return d.toLocaleDateString([], { day: "numeric", month: "short" });
  return d.toLocaleDateString();
}

/** `"Sara Qasem" <sara@x.com>` → { name: "Sara Qasem", email: "sara@x.com" }. */
function parseAddr(raw: string): { name: string; email: string } {
  const v = (raw || "").trim();
  const m = v.match(/^(.*?)\s*<([^>]+)>\s*$/);
  if (m) {
    const name = m[1].replace(/^["']|["']$/g, "").trim();
    return { name: name || m[2], email: m[2] };
  }
  return { name: v || "(unknown sender)", email: v.includes("@") ? v : "" };
}

function initials(name: string): string {
  const parts = name.replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return ((parts[0][0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function Avatar({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  // Two calm brand tones, picked from the name so a sender keeps one colour.
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const tone =
    h % 2 === 0
      ? "bg-gradient-to-b from-[#3C3C3C] to-[#1E1E1E] text-white"
      : "bg-gradient-to-b from-[#F2483F] to-[#B8140D] text-white";
  const dims = size === "lg" ? "h-11 w-11 text-sm" : "h-9 w-9 text-xs";
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${dims} ${tone}`}>
      {initials(name)}
    </span>
  );
}

export default function EmailClient() {
  const [messages, setMessages] = useState<MessageSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notConfigured, setNotConfigured] = useState(false);

  const [selected, setSelected] = useState<MessageDetail | null>(null);
  const [loadingMsg, setLoadingMsg] = useState(false);

  const [composeOpen, setComposeOpen] = useState(false);
  const [composeInit, setComposeInit] = useState<{
    to: string;
    subject: string;
  }>({ to: "", subject: "" });

  const loadInbox = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch("/api/email/messages?limit=40", {
        cache: "no-store",
      });
      const d = await r.json();
      if (r.status === 409 && d.notConfigured) {
        setNotConfigured(true);
        return;
      }
      if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
      setNotConfigured(false);
      setMessages(Array.isArray(d.messages) ? d.messages : []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  async function openMessage(uid: number) {
    setLoadingMsg(true);
    setSelected(null);
    setError(null);
    try {
      const r = await fetch(`/api/email/messages/${uid}`, { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
      setSelected(d.message as MessageDetail);
      setMessages((prev) =>
        prev.map((m) => (m.uid === uid ? { ...m, seen: true } : m)),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoadingMsg(false);
    }
  }

  function compose(to = "", subject = "") {
    setComposeInit({ to, subject });
    setComposeOpen(true);
  }

  const unread = messages.filter((m) => !m.seen).length;

  const header = (
    <PageHeader
      eyebrow="Mailbox"
      title="Email"
      subtitle="Read and send from your assigned mailbox."
      actions={
        notConfigured ? undefined : (
          <>
            <button
              onClick={() => void loadInbox()}
              disabled={loading}
              className={`${GHOST_BTN} ring-1 ring-black/[0.06] disabled:opacity-60`}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              {loading ? "Loading…" : "Refresh"}
            </button>
            <button onClick={() => compose()} className={PRIMARY_BTN}>
              <Pencil className="h-4 w-4" />
              Compose
            </button>
          </>
        )
      }
    />
  );

  if (notConfigured) {
    return (
      <div className="space-y-6">
        {header}
        <section className={`${GLASS} flex flex-col items-center px-6 py-14 text-center`}>
          <IconTile icon={Mail} tone="dark" />
          <p className="mt-4 text-[17px] font-semibold text-magic-charcoal">No mailbox yet</p>
          <p className="mt-1 max-w-sm text-sm text-magic-graphite">
            No mailbox is assigned to your account. Ask an admin to set one up in{" "}
            <b className="font-semibold text-magic-charcoal">Admin → Email</b>.
          </p>
        </section>
      </div>
    );
  }

  const sel = selected ? parseAddr(selected.from) : null;

  return (
    <div className="space-y-6">
      {header}

      {error && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">{error}</p>
      )}

      <section
        className={`${GLASS} grid overflow-hidden lg:h-[calc(100vh-15rem)] lg:min-h-[560px] lg:grid-cols-[minmax(0,23rem)_1fr]`}
      >
        {/* ── inbox list ── */}
        <div className="flex min-h-0 flex-col border-b border-black/[0.06] lg:border-b-0 lg:border-r">
          <div className="flex items-center gap-2 px-5 py-4">
            <Inbox className="h-4 w-4 text-magic-red" />
            <p className="text-[15px] font-semibold text-magic-charcoal">Inbox</p>
            {unread > 0 && (
              <span className="rounded-full bg-magic-red px-2 py-0.5 text-[11px] font-bold tabular-nums text-white">
                {unread}
              </span>
            )}
            <span className="ml-auto text-xs tabular-nums text-magic-graphite">
              {messages.length} message{messages.length === 1 ? "" : "s"}
            </span>
          </div>
          <ul className="max-h-[60vh] min-h-0 flex-1 overflow-y-auto px-2 pb-2 lg:max-h-none">
            {loading && messages.length === 0 ? (
              Array.from({ length: 6 }, (_, i) => (
                <li key={i} className="flex items-center gap-3 rounded-2xl px-3 py-3">
                  <span className="h-9 w-9 animate-pulse rounded-full bg-black/[0.06]" />
                  <span className="flex-1 space-y-1.5">
                    <span className="block h-3 w-1/2 animate-pulse rounded bg-black/[0.06]" />
                    <span className="block h-2.5 w-4/5 animate-pulse rounded bg-black/[0.05]" />
                  </span>
                </li>
              ))
            ) : messages.length === 0 ? (
              <li className="px-4 py-10 text-center text-sm text-magic-graphite">Your inbox is empty.</li>
            ) : (
              messages.map((m) => {
                const a = parseAddr(m.from);
                const on = selected?.uid === m.uid;
                return (
                  <li key={m.uid}>
                    <button
                      onClick={() => void openMessage(m.uid)}
                      className={`relative flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left transition-colors ${
                        on ? "bg-white shadow-mt-card ring-1 ring-black/[0.05]" : "hover:bg-white/70"
                      }`}
                    >
                      {on && <span className="absolute inset-y-3 left-0 w-[3px] rounded-full bg-magic-red" />}
                      <Avatar name={a.name} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                          <span
                            className={`min-w-0 flex-1 truncate text-sm ${
                              m.seen ? "font-medium text-magic-charcoal/80" : "font-semibold text-magic-charcoal"
                            }`}
                          >
                            {a.name}
                          </span>
                          <span
                            className={`shrink-0 text-[11px] tabular-nums ${
                              m.seen ? "text-magic-graphite/70" : "font-semibold text-magic-red"
                            }`}
                          >
                            {fmtShort(m.date)}
                          </span>
                        </span>
                        <span className="mt-0.5 flex items-center gap-2">
                          <span
                            className={`min-w-0 flex-1 truncate text-[13px] ${
                              m.seen ? "text-magic-graphite" : "text-magic-charcoal"
                            }`}
                          >
                            {m.subject || "(no subject)"}
                          </span>
                          {!m.seen && <span className="h-2 w-2 shrink-0 rounded-full bg-magic-red" />}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>

        {/* ── reader ── */}
        <div className="flex min-h-[420px] min-w-0 flex-col bg-white/55">
          {loadingMsg ? (
            <div className="space-y-3 p-8">
              <span className="block h-5 w-2/3 animate-pulse rounded bg-black/[0.06]" />
              <span className="block h-3 w-1/3 animate-pulse rounded bg-black/[0.05]" />
              <span className="mt-6 block h-3 w-full animate-pulse rounded bg-black/[0.04]" />
              <span className="block h-3 w-5/6 animate-pulse rounded bg-black/[0.04]" />
            </div>
          ) : !selected || !sel ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
              <IconTile icon={Mail} tone="dark" />
              <p className="mt-4 text-[15px] font-semibold text-magic-charcoal">Select a message</p>
              <p className="mt-1 text-sm text-magic-graphite">Pick an email from the inbox to read it here.</p>
            </div>
          ) : (
            <>
              <div className="border-b border-black/[0.06] px-6 py-5">
                <div className="flex flex-wrap items-start gap-3">
                  <h2 className="min-w-0 flex-1 text-[20px] font-bold leading-snug tracking-tight text-magic-charcoal">
                    {selected.subject || "(no subject)"}
                  </h2>
                  <button
                    onClick={() =>
                      compose(
                        selected.from,
                        /^re:/i.test(selected.subject.trim()) ? selected.subject : `Re: ${selected.subject}`,
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-magic-red shadow-mt-card ring-1 ring-black/[0.06] transition-colors hover:bg-magic-red hover:text-white"
                  >
                    <CornerUpLeft className="h-4 w-4" />
                    Reply
                  </button>
                </div>
                <div className="mt-4 flex items-center gap-3">
                  <Avatar name={sel.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-magic-charcoal">
                      {sel.name}
                      {sel.email && sel.email !== sel.name && (
                        <span className="ml-1.5 font-normal text-magic-graphite">&lt;{sel.email}&gt;</span>
                      )}
                    </p>
                    {selected.to && (
                      <p className="truncate text-xs text-magic-graphite">To {selected.to}</p>
                    )}
                  </div>
                  <p className="shrink-0 text-xs tabular-nums text-magic-graphite">{fmtDate(selected.date)}</p>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-auto p-6">
                {selected.html ? (
                  // Email HTML is untrusted — render it in a fully sandboxed
                  // iframe (no scripts, no same-origin) so it can never run code.
                  <iframe
                    title="Message body"
                    sandbox=""
                    srcDoc={selected.html}
                    className="h-full min-h-[50vh] w-full rounded-2xl border-0 bg-white"
                  />
                ) : (
                  <pre className="whitespace-pre-wrap break-words font-sans text-[14px] leading-relaxed text-magic-charcoal">
                    {selected.text || "(no content)"}
                  </pre>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Portalled to <body> so no parent spacing or stacking can shift the
          full-screen dim layer. */}
      {composeOpen &&
        createPortal(
          <Composer
            initialTo={composeInit.to}
            initialSubject={composeInit.subject}
            onClose={() => setComposeOpen(false)}
            onSent={() => setComposeOpen(false)}
          />,
          document.body,
        )}
    </div>
  );
}

function Composer({
  initialTo,
  initialSubject,
  onClose,
  onSent,
}: {
  initialTo: string;
  initialSubject: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const [to, setTo] = useState(initialTo);
  const [subject, setSubject] = useState(initialSubject);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function send() {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/email/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to: to.trim(), subject: subject.trim(), text }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
      setDone(true);
      setTimeout(onSent, 700);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const field =
    "w-full border-0 bg-transparent px-0 py-2.5 text-sm text-magic-charcoal placeholder:text-magic-graphite/60 focus:outline-none focus:ring-0";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="compose-title"
        className="w-full max-w-2xl overflow-hidden rounded-[24px] bg-white shadow-mt-lift ring-1 ring-black/[0.04]"
      >
        <div className="flex items-center gap-3 border-b border-black/[0.06] px-5 py-4">
          <IconTile icon={Send} tone="red" size="sm" />
          <h3 id="compose-title" className="flex-1 text-[15px] font-semibold text-magic-charcoal">
            New message
          </h3>
          <button
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-magic-graphite transition-colors hover:bg-black/[0.05] hover:text-magic-red disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5">
          <label className="flex items-center gap-3 border-b border-black/[0.06]">
            <span className="w-[4.75rem] shrink-0 text-xs font-semibold uppercase tracking-[0.12em] text-magic-graphite">To</span>
            <input
              className={field}
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="name@company.com, separate several with commas"
              autoFocus={!initialTo}
            />
          </label>
          <label className="flex items-center gap-3 border-b border-black/[0.06]">
            <span className="w-[4.75rem] shrink-0 text-xs font-semibold uppercase tracking-[0.12em] text-magic-graphite">Subject</span>
            <input
              className={field}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
            />
          </label>
          <textarea
            rows={11}
            className="mt-1 w-full resize-y border-0 bg-transparent px-0 py-3 text-sm leading-relaxed text-magic-charcoal placeholder:text-magic-graphite/60 focus:outline-none focus:ring-0"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write your message…"
            autoFocus={!!initialTo}
          />
        </div>

        {err && (
          <p className="mx-5 mb-3 rounded-2xl bg-red-50 px-4 py-2.5 text-sm text-red-700 ring-1 ring-red-200">{err}</p>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-black/[0.06] bg-[#FAFAFA] px-5 py-3.5">
          {done && (
            <span className="mr-auto inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
              <Check className="h-4 w-4" /> Sent
            </span>
          )}
          <button
            onClick={onClose}
            disabled={busy}
            className={`${GHOST_BTN} py-2 ring-1 ring-black/[0.06] disabled:opacity-60`}
          >
            Cancel
          </button>
          <button
            onClick={() => void send()}
            disabled={busy || !to.trim()}
            className={`${PRIMARY_BTN} py-2 disabled:pointer-events-none disabled:opacity-60`}
          >
            <Send className="h-4 w-4" />
            {busy ? "Sending…" : "Send"}
          </button>
        </div>
      </div>
    </div>
  );
}
