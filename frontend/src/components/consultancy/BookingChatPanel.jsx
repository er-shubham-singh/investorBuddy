"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Calendar, MessageCircle, Send } from "lucide-react";
import MeetingJoinControl from "@/components/consultancy/MeetingJoinControl";
import { ButtonLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";
import { getSocket } from "@/lib/socket";
import { generateFirstChatMessage } from "@/lib/messageTemplates";
import { useKeyboardViewport } from "@/hooks/useKeyboardViewport";

export default function BookingChatPanel({ bookingId, title = "Consultation Chat", subtitle = "" }) {
  const [messages, setMessages] = useState([]);
  const [bookingInfo, setBookingInfo] = useState(null);
  const [myRole, setMyRole] = useState("client");
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [peerTyping, setPeerTyping] = useState("");
  const [inputFocused, setInputFocused] = useState(false);
  const typingTimerRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const kb = useKeyboardViewport();
  const isDockedMobile = kb.isMobile && (kb.keyboardOpen || inputFocused);

  async function loadMessages(silent = false) {
    if (!bookingId) return;
    if (!silent) setLoading(true);
    try {
      const r = await fetch(`${API_URL}/consultancy/bookings/${bookingId}/messages`, {
        credentials: "include",
      });
      if (r.ok) {
        const p = await r.json();
        const list = p?.data?.messages || [];
        setMessages(list);
        setBookingInfo(p?.data?.booking || null);
        const role = p?.data?.myRole || "client";
        if (p?.data?.myRole) setMyRole(p.data.myRole);
        if (!silent && list.length === 0 && p?.data?.booking) {
          setText((prev) =>
            prev.trim()
              ? prev
              : generateFirstChatMessage({
                  sender: { role, name: role === "consultant" ? p.data.booking.consultantName : p.data.booking.clientName },
                  recipientName: role === "consultant" ? p.data.booking.clientName : p.data.booking.consultantName,
                  recipientType: role === "consultant" ? "user" : "consultant",
                }),
          );
        }
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    if (!bookingId) return;
    loadMessages();

    // Live Socket.IO room subscription for instant chat & meeting updates
    const socket = getSocket();
    if (socket) {
      socket.emit("join_booking", bookingId);

      const handleNewMsg = (msg) => {
        if (!msg || String(msg.booking) !== String(bookingId)) return;
        setMessages((prev) =>
          prev.some((m) => String(m._id) === String(msg._id)) ? prev : [...prev, msg],
        );
      };
      const handleMeetingUpdate = (payload) => {
        if (!payload || String(payload.bookingId) !== String(bookingId)) return;
        setBookingInfo((prev) => (prev ? { ...prev, ...payload } : prev));
        loadMessages(true);
      };
      const handleTyping = (payload) => {
        if (!payload || String(payload.bookingId) !== String(bookingId)) return;
        setPeerTyping(payload.isTyping ? payload.name || "Typing..." : "");
      };

      socket.on("consultancy_message", handleNewMsg);
      socket.on("meeting_ready", handleMeetingUpdate);
      socket.on("meeting_updated", handleMeetingUpdate);
      socket.on("meeting_ended", handleMeetingUpdate);
      socket.on("booking_typing", handleTyping);

      return () => {
        socket.emit("leave_booking", bookingId);
        socket.off("consultancy_message", handleNewMsg);
        socket.off("meeting_ready", handleMeetingUpdate);
        socket.off("meeting_updated", handleMeetingUpdate);
        socket.off("meeting_ended", handleMeetingUpdate);
        socket.off("booking_typing", handleTyping);
      };
    }

    const interval = setInterval(() => loadMessages(true), 8000);
    return () => clearInterval(interval);
  }, [bookingId]);

  function handleTypingChange(value) {
    setText(value);
    const socket = getSocket();
    if (!socket || !bookingId) return;
    socket.emit("typing_booking", { bookingId, isTyping: Boolean(value.trim()) });
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socket.emit("typing_booking", { bookingId, isTyping: false });
    }, 1800);
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isDockedMobile, kb.keyboardOpen]);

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
        setMessages((prev) =>
          prev.some((m) => String(m._id) === String(p.data.message._id))
            ? prev
            : [...prev, p.data.message],
        );
      }
      const socket = getSocket();
      if (socket) socket.emit("typing_booking", { bookingId, isTyping: false });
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
    <div
      style={
        isDockedMobile
          ? { top: kb.offsetTop, height: kb.height || "100dvh" }
          : undefined
      }
      className={`flex min-w-0 flex-col overflow-hidden bg-white ${
        isDockedMobile
          ? "fixed inset-x-0 z-50 rounded-none border-0 shadow-none"
          : "h-[calc(100dvh-9rem)] max-h-[640px] min-h-[420px] rounded-2xl border border-slate-200 shadow-sm md:h-[540px]"
      }`}
    >
      {/* Chat Header with 5-Min Locked / Live Meeting Control for Both Sides */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#f5f7f1] px-3.5 py-2.5 sm:px-4 sm:py-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {isDockedMobile && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setInputFocused(false);
                inputRef.current?.blur();
              }}
              aria-label="Close keyboard view"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700"
            >
              <ArrowLeft size={15} />
            </button>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-950">{title}</p>
            <p className="truncate text-[11px] text-slate-500">
              {subtitle ||
                (bookingInfo?.slotDate
                  ? `${bookingInfo.slotDate} · ${bookingInfo.slotStart}–${bookingInfo.slotEnd} IST`
                  : "Paid consultation thread")}
            </p>
          </div>
        </div>
        {bookingInfo && (
          <MeetingJoinControl
            booking={bookingInfo}
            consultantId={bookingInfo.consultantId}
            compact
            onUnlockDue={() => loadMessages(true)}
          />
        )}
      </div>

      {/* Messages List */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden bg-[#faf8f4]/70 p-3.5 sm:p-4">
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
                  className={`max-w-[85%] min-w-0 break-words [overflow-wrap:anywhere] rounded-2xl px-3.5 py-2.5 text-[13px] shadow-xs sm:max-w-[80%] sm:text-xs ${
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
        {peerTyping && (
          <p className="text-[11px] font-medium italic text-[#3f6354]">{peerTyping} is typing...</p>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="flex w-full min-w-0 shrink-0 items-center gap-2 border-t border-slate-200 bg-white px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:p-3"
      >
        <input
          ref={inputRef}
          value={text}
          onFocus={() => {
            setInputFocused(true);
            setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 220);
          }}
          onBlur={() => {
            setTimeout(() => setInputFocused(false), 120);
          }}
          onChange={(e) => handleTypingChange(e.target.value)}
          placeholder="Type your message or question..."
          className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-[16px] outline-none focus:border-emerald-600 focus:bg-white sm:h-10 sm:text-xs"
        />
        <button
          onMouseDown={(e) => e.preventDefault()}
          disabled={sending || !text.trim()}
          className="vuronix-gradient-btn inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white disabled:opacity-50 sm:h-10"
        >
          {sending ? <ButtonLoader label="..." /> : <><Send size={13} /> Send</>}
        </button>
      </form>
    </div>
  );
}
