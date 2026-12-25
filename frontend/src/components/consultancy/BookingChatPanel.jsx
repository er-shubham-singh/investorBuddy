"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar, ExternalLink, MessageCircle, Send, Video } from "lucide-react";
import { ButtonLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

export default function BookingChatPanel({ bookingId, title = "Consultation Chat", subtitle = "" }) {
  const [messages, setMessages] = useState([]);
  const [bookingInfo, setBookingInfo] = useState(null);
  const [myRole, setMyRole] = useState("client");
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  async function loadMessages(silent = false) {
    if (!bookingId) return;
    if (!silent) setLoading(true);
    try {
      const r = await fetch(`${API_URL}/consultancy/bookings/${bookingId}/messages`, {
        credentials: "include",
      });
      if (r.ok) {
        const p = await r.json();
        setMessages(p?.data?.messages || []);
        setBookingInfo(p?.data?.booking || null);
        if (p?.data?.myRole) setMyRole(p.data.myRole);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    if (!bookingId) return;
    loadMessages();
    const interval = setInterval(() => loadMessages(true), 6000);
    return () => clearInterval(interval);
  }, [bookingId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSend(e) {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || !bookingId) return;
    setSending(true);
    try {
      const r = await fetch(`${API_URL}/consultancy/bookings/${bookingId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ text: clean }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to send message.");
      if (p.data?.message) {
        setMessages((prev) => [...prev, p.data.message]);
      }
      setText("");
    } catch (err) {
      toast.error(err.message || "Message failed.");
    } finally {
      setSending(false);
    }
  }

  if (!bookingId) {
    return (
      <div className="flex h-full min-h-[380px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <MessageCircle size={28} className="text-slate-300" />
        <p className="mt-3 text-sm font-semibold text-slate-700">Select a paid consultation to chat</p>
        <p className="mt-1 text-xs text-slate-500">
          Direct 1-on-1 chat unlocks automatically after booking payment is confirmed.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-[540px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Chat Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#f5f7f1] px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-slate-950">{title}</p>
          <p className="truncate text-[11px] text-slate-500">
            {subtitle ||
              (bookingInfo?.slotDate
                ? `${bookingInfo.slotDate} · ${bookingInfo.slotStart}–${bookingInfo.slotEnd} IST`
                : "Paid consultation thread")}
          </p>
        </div>
        {bookingInfo?.meetingUrl && (
          <a
            href={bookingInfo.meetingUrl}
            target="_blank"
            rel="noreferrer"
            className="vuronix-gradient-btn inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold text-white"
          >
            <Video size={12} />
            Join {bookingInfo.meetingPlatform === "zoom" ? "Zoom" : "Meet"}
            <ExternalLink size={10} />
          </a>
        )}
      </div>

      {/* Messages List */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[#faf8f4]/70 p-4">
        {loading ? (
          <p className="py-12 text-center text-xs text-slate-500">Loading messages...</p>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <Calendar size={24} className="text-slate-300" />
            <p className="mt-2 text-xs font-semibold text-slate-700">No messages yet</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Ask any question, share prep notes, or confirm your meeting agenda here.
            </p>
          </div>
        ) : (
          messages.map((m) => {
            const mine = m.senderRole === myRole;
            return (
              <div key={m._id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs shadow-xs ${
                    mine
                      ? "rounded-br-sm bg-[#0a2e24] text-white"
                      : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  {!mine && (
                    <p className="mb-0.5 text-[10px] font-bold text-[#1d5744]">
                      {m.senderName} ({m.senderRole})
                    </p>
                  )}
                  <p className="whitespace-pre-line leading-relaxed">{m.text}</p>
                  <p className={`mt-1 text-right text-[9px] ${mine ? "text-white/65" : "text-slate-400"}`}>
                    {m.createdAt
                      ? new Date(m.createdAt).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : ""}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-200 bg-white p-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type your message or question..."
          className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs outline-none focus:border-emerald-600 focus:bg-white"
        />
        <button
          disabled={sending || !text.trim()}
          className="vuronix-gradient-btn inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white disabled:opacity-50"
        >
          {sending ? <ButtonLoader label="..." /> : <><Send size={13} /> Send</>}
        </button>
      </form>
    </div>
  );
}
