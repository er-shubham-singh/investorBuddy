"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  Lock,
  Mail,
  MessageCircle,
  Search,
  Send,
  Sparkles,
  Users,
  X,
  Zap,
} from "lucide-react";
import PanelShell from "@/components/layout/PanelShell";
import CreditsModal from "@/components/credits/CreditsModal";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";
import { signOutFirebase } from "@/lib/firebase";
import { disconnectSocket, getSocket } from "@/lib/socket";
import {
  generateFirstChatMessage,
  generateFirstEmailTemplate,
} from "@/lib/messageTemplates";
import { useKeyboardViewport } from "@/hooks/useKeyboardViewport";

const CHAT_COST = 5;
const EMAIL_COST = 10;

function ChatWorkspaceInner() {
  const searchParams = useSearchParams();
  const qType = searchParams.get("type") || "";
  const qId = searchParams.get("id") || "";
  const qName = searchParams.get("name") || "";
  const qHasEmail = searchParams.get("hasEmail") === "1";
  const qThread = searchParams.get("thread") || "";
  const qComposeMail = searchParams.get("compose") === "mail";

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [wallet, setWallet] = useState({ creditBalance: 0, projectCredits: 0, roleGroup: "startup" });
  const [threads, setThreads] = useState([]);
  const [threadSearch, setThreadSearch] = useState("");
  const [threadFilter, setThreadFilter] = useState("all"); // all | both | chat
  const [activeTarget, setActiveTarget] = useState(null); // { threadKey, recipientType, recipientId, name, hasEmail }
  const [targetUnlock, setTargetUnlock] = useState({
    chatUnlocked: false,
    emailUnlocked: false,
    canChat: true,
    tierLabel: "Entry Tier",
    creditCost: 2,
  });
  const [messages, setMessages] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  // Mobile toggle: show list vs active conversation
  const [showMobileChat, setShowMobileChat] = useState(false);
  const showMobileChatRef = useRef(false);
  useEffect(() => {
    showMobileChatRef.current = showMobileChat;
  }, [showMobileChat]);

  function formatThreadTime(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
    return isToday
      ? d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
      : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  }

  // Credits modal & Email modal
  const [creditsModalOpen, setCreditsModalOpen] = useState(false);
  const [lockReason, setLockReason] = useState("");
  const [lockRequired, setLockRequired] = useState(0);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailTo, setEmailTo] = useState("");
  const [emailToName, setEmailToName] = useState("");
  const [emailSubject, setEmailSubject] = useState("Connecting via Investor Ally");
  const [emailBody, setEmailBody] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);

  const bottomRef = useRef(null);
  const kb = useKeyboardViewport();

  async function loadMessages(threadKey, targetOverride = null, userOverride = null) {
    if (!threadKey) {
      setMessages([]);
      const target = targetOverride || activeTarget;
      const sender = userOverride || user;
      if (target && sender) {
        setText(
          generateFirstChatMessage({
            sender,
            recipientName: target.name,
            recipientType: target.recipientType,
          }),
        );
      }
      return;
    }
    setLoadingMsgs(true);
    try {
      const r = await fetch(`${API_URL}/credits/messages/${encodeURIComponent(threadKey)}`, {
        credentials: "include",
      });
      if (r.ok) {
        const list = (await r.json())?.data?.messages || [];
        setMessages(list);
        if (list.length === 0) {
          const target = targetOverride || activeTarget;
          const sender = userOverride || user;
          if (target && sender) {
            setText(
              generateFirstChatMessage({
                sender,
                recipientName: target.name,
                recipientType: target.recipientType,
              }),
            );
          }
        }
      }
    } finally {
      setLoadingMsgs(false);
    }
  }

  async function loadAll() {
    setLoading(true);
    try {
      const meRes = await fetch(`${API_URL}/auth/me`, { credentials: "include" });
      if (!meRes.ok) {
        setUser(null);
        return;
      }
      const activeUser = (await meRes.json())?.data?.user;
      setUser(activeUser);

      const [walletRes, threadsRes] = await Promise.all([
        fetch(`${API_URL}/credits/me`, { credentials: "include" }),
        fetch(`${API_URL}/credits/threads`, { credentials: "include" }),
      ]);

      if (walletRes.ok) {
        setWallet((await walletRes.json())?.data || { creditBalance: 0, projectCredits: 0, roleGroup: "startup" });
      }
      const loadedThreads = threadsRes.ok ? (await threadsRes.json())?.data?.threads || [] : [];
      setThreads(loadedThreads);

      // Priority 1: URL specifies a target contact (?type=...&id=...&name=...)
      if (qType && qId) {
        const existing = loadedThreads.find(
          (t) => t.otherType === qType && String(t.otherRefId) === String(qId),
        );
        const target = existing
          ? {
              threadKey: existing.threadKey,
              recipientType: existing.otherType,
              recipientId: existing.otherRefId,
              name: existing.otherName || qName || "Contact",
              hasEmail: Boolean(existing.hasEmail || qHasEmail),
            }
          : {
              threadKey: "",
              recipientType: qType,
              recipientId: qId,
              name: qName || "Contact",
              hasEmail: qHasEmail,
            };
        setActiveTarget(target);
        setShowMobileChat(true);
        await loadMessages(target.threadKey, target, activeUser);
      } else if (qThread) {
        const existing = loadedThreads.find((t) => t.threadKey === qThread);
        if (existing) {
          setActiveTarget({
            threadKey: existing.threadKey,
            recipientType: existing.otherType,
            recipientId: existing.otherRefId,
            name: existing.otherName,
            hasEmail: Boolean(existing.hasEmail),
          });
          setShowMobileChat(true);
          await loadMessages(existing.threadKey);
        }
      } else if (loadedThreads[0]) {
        const first = loadedThreads[0];
        setActiveTarget({
          threadKey: first.threadKey,
          recipientType: first.otherType,
          recipientId: first.otherRefId,
          name: first.otherName,
          hasEmail: Boolean(first.hasEmail),
        });
        await loadMessages(first.threadKey);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    if (qComposeMail) setEmailModalOpen(true);
  }, [qType, qId, qThread, qComposeMail]);

  // Pre-fill role-aware email template when opening standalone mail composer via Mail icon
  useEffect(() => {
    if (!emailModalOpen || !user) return;
    if (emailBody.trim()) return;
    const tpl = generateFirstEmailTemplate({
      sender: user,
      recipientName: activeTarget?.name || emailToName || "there",
      recipientType: activeTarget?.recipientType || "investor",
    });
    setEmailSubject(tpl.subject);
    setEmailBody(tpl.body);
  }, [emailModalOpen, user, activeTarget?.name, activeTarget?.recipientType]);

  // Live Socket.IO updates for direct messages & credit balance
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onCredits = (data) => {
      setWallet((prev) => ({ ...prev, ...data }));
    };

    const onDirectMsg = (msg) => {
      if (!msg) return;
      const fromMe = user?._id && String(msg.sender) === String(user._id);
      const isDesktop = typeof window !== "undefined" && window.innerWidth >= 768;
      const isCurrentlyOpen =
        activeTarget?.threadKey &&
        msg.threadKey === activeTarget.threadKey &&
        (isDesktop || showMobileChatRef.current);

      setThreads((prev) => {
        const rest = prev.filter((t) => t.threadKey !== msg.threadKey);
        const existing = prev.find((t) => t.threadKey === msg.threadKey);
        const prevUnread = Number(existing?.unreadCount || 0);
        const nextUnread = fromMe || isCurrentlyOpen ? 0 : prevUnread + 1;
        return [
          {
            threadKey: msg.threadKey,
            lastMessage: msg.text,
            lastAt: msg.createdAt,
            lastFromMe: Boolean(fromMe),
            otherName: existing?.otherName || msg.senderName || "Member",
            otherType: existing?.otherType || (fromMe ? msg.recipientType : "user"),
            otherRoleLabel: existing?.otherRoleLabel || (fromMe ? msg.recipientType : msg.senderRole || "member"),
            otherRefId: existing?.otherRefId || String(fromMe ? msg.recipientRefId : msg.sender),
            hasEmail: Boolean(existing?.hasEmail || msg.senderEmail),
            unreadCount: nextUnread,
            chatUnlocked: existing?.chatUnlocked ?? true,
          },
          ...rest,
        ];
      });
      if (activeTarget?.threadKey && msg.threadKey === activeTarget.threadKey) {
        setMessages((prev) => (prev.some((m) => String(m._id) === String(msg._id)) ? prev : [...prev, msg]));
        if (!fromMe && isCurrentlyOpen) {
          fetch(`${API_URL}/credits/messages/${encodeURIComponent(msg.threadKey)}/read`, {
            method: "POST",
            credentials: "include",
          }).catch(() => {});
        }
      }
    };

    socket.on("credits_updated", onCredits);
    socket.on("direct_message", onDirectMsg);

    // Lightweight live fallback sync (only when Socket.IO isn't actively connected)
    const syncTimer = setInterval(async () => {
      if (!user?._id || socket.connected) return;
      try {
        const tRes = await fetch(`${API_URL}/credits/threads`, { credentials: "include" });
        if (tRes.ok) {
          const nextThreads = (await tRes.json())?.data?.threads || [];
          setThreads(nextThreads);
        }
        if (activeTarget?.threadKey) {
          const mRes = await fetch(
            `${API_URL}/credits/messages/${encodeURIComponent(activeTarget.threadKey)}`,
            { credentials: "include" },
          );
          if (mRes.ok) {
            const list = (await mRes.json())?.data?.messages || [];
            setMessages((prev) => (list.length !== prev.length ? list : prev));
          }
        }
      } catch {
        // ignore transient errors
      }
    }, 4000);

    return () => {
      clearInterval(syncTimer);
      socket.off("credits_updated", onCredits);
      socket.off("direct_message", onDirectMsg);
    };
  }, [activeTarget?.threadKey, user?._id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, kb.keyboardOpen, showMobileChat]);

  async function selectThread(t) {
    setActiveTarget({
      threadKey: t.threadKey,
      recipientType: t.otherType,
      recipientId: t.otherRefId,
      name: t.otherName,
      hasEmail: Boolean(t.hasEmail),
    });
    setThreads((prev) =>
      prev.map((row) =>
        row.threadKey === t.threadKey ? { ...row, unreadCount: 0 } : row,
      ),
    );
    setShowMobileChat(true);
    await loadMessages(t.threadKey);
  }

  async function handleLogout() {
    disconnectSocket();
    await signOutFirebase();
    await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
    window.location.href = "/";
  }

  useEffect(() => {
    if (!user || !activeTarget?.recipientType || !activeTarget?.recipientId) {
      setTargetUnlock({ chatUnlocked: false, emailUnlocked: false });
      return;
    }
    if (user.role === "admin") {
      setTargetUnlock({ chatUnlocked: true, emailUnlocked: true });
      return;
    }
    let active = true;
    fetch(
      `${API_URL}/credits/unlock-status?recipientType=${encodeURIComponent(activeTarget.recipientType)}&recipientId=${encodeURIComponent(activeTarget.recipientId)}`,
      { credentials: "include" },
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.data) return;
        setTargetUnlock({
          chatUnlocked: Boolean(json.data.chatUnlocked),
          emailUnlocked: Boolean(json.data.emailUnlocked),
          canChat: json.data.canChat !== false,
          tierLabel: json.data.tierLabel || "Entry Tier",
          creditCost: Number(json.data.creditCost || 2),
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, activeTarget?.recipientType, activeTarget?.recipientId]);

  const isAdmin = user?.role === "admin";
  const balance = Number(wallet?.creditBalance || 0);
  const activeCost = Number(targetUnlock.creditCost || 2);
  const isThreadUnlocked = Boolean(activeTarget?.threadKey || targetUnlock.chatUnlocked);
  const chatLocked = !isAdmin && !isThreadUnlocked && balance < activeCost;

  async function handleSend(e) {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || !activeTarget) return;

    if (chatLocked) {
      setLockRequired(activeCost);
      setLockReason(
        `Chat is locked — unlocking ${activeTarget.name} (${targetUnlock.tierLabel}) requires ${activeCost} credits once. Future messages are free. Balance: ${balance}.`,
      );
      setCreditsModalOpen(true);
      return;
    }

    setSending(true);
    try {
      const r = await fetch(`${API_URL}/credits/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          recipientType: activeTarget.recipientType,
          recipientId: activeTarget.recipientId,
          text: clean,
        }),
      });
      const p = await r.json();
      if (r.status === 402 || p.code === "LOW_CREDITS") {
        setWallet((prev) => ({ ...prev, creditBalance: p.balance ?? 0 }));
        setLockRequired(p.required || CHAT_COST);
        setLockReason(p.message || "Add credits to unlock chat.");
        setCreditsModalOpen(true);
        return;
      }
      if (!r.ok) throw new Error(p.message || "Could not send message.");

      const savedMsg = p.data.message;
      const newKey = p.data.threadKey;
      setMessages((prev) => [...prev, savedMsg]);
      setActiveTarget((prev) => (prev ? { ...prev, threadKey: newKey } : prev));
      setTargetUnlock((prev) => ({ ...prev, chatUnlocked: true }));
      setWallet((prev) => ({ ...prev, creditBalance: p.data.creditBalance }));
      setThreads((prev) => [
        {
          threadKey: newKey,
          lastMessage: savedMsg.text,
          lastAt: savedMsg.createdAt,
          lastFromMe: true,
          otherName: activeTarget.name,
          otherType: activeTarget.recipientType,
          otherRefId: activeTarget.recipientId,
          hasEmail: Boolean(activeTarget.hasEmail),
          unreadCount: 0,
          chatUnlocked: true,
        },
        ...prev.filter((t) => t.threadKey !== newKey),
      ]);
      setText("");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  }

  async function handleSendEmail(e) {
    e.preventDefault();
    const useDirectTo = !activeTarget || !activeTarget.hasEmail;
    if (!emailSubject.trim() || !emailBody.trim()) return;
    if (useDirectTo && !emailTo.trim()) {
      toast.error("Please enter a recipient email address.");
      return;
    }
    if (!isAdmin && !targetUnlock.emailUnlocked && balance < EMAIL_COST) {
      setLockRequired(EMAIL_COST);
      setLockReason(`Unlocking email outreach requires ${EMAIL_COST} credits once (Balance: ${balance}).`);
      setCreditsModalOpen(true);
      return;
    }
    setSendingEmail(true);
    try {
      const payloadBody = useDirectTo
        ? {
            toEmail: emailTo.trim(),
            toName: emailToName.trim(),
            subject: emailSubject.trim(),
            message: emailBody.trim(),
          }
        : {
            recipientType: activeTarget.recipientType,
            recipientId: activeTarget.recipientId,
            subject: emailSubject.trim(),
            message: emailBody.trim(),
          };
      const r = await fetch(`${API_URL}/credits/send-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payloadBody),
      });
      const p = await r.json();
      if (r.status === 402 || p.code === "LOW_CREDITS") {
        setWallet((prev) => ({ ...prev, creditBalance: p.balance ?? 0 }));
        setLockRequired(p.required || EMAIL_COST);
        setLockReason(p.message || "Add credits to send email.");
        setCreditsModalOpen(true);
        return;
      }
      if (!r.ok) throw new Error(p.message || "Email failed.");
      setWallet((prev) => ({ ...prev, creditBalance: p.data.creditBalance }));
      if (!useDirectTo) setTargetUnlock((prev) => ({ ...prev, emailUnlocked: true }));
      toast.success(p.message || "Email sent!");
      setEmailBody("");
      setEmailTo("");
      setEmailToName("");
      setEmailModalOpen(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSendingEmail(false);
    }
  }

  const filteredThreads = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    return threads.filter((t) => {
      if (threadFilter === "both" && !t.hasEmail) return false;
      if (threadFilter === "chat" && t.hasEmail) return false;
      if (!q) return true;
      return `${t.otherName || ""} ${t.otherType || ""} ${t.lastMessage || ""}`.toLowerCase().includes(q);
    });
  }, [threads, threadSearch, threadFilter]);

  const totalUnread = useMemo(
    () => threads.reduce((sum, t) => sum + Number(t.unreadCount || 0), 0),
    [threads],
  );
  const otherUnreadCount = useMemo(
    () =>
      threads.reduce(
        (sum, t) =>
          t.threadKey === activeTarget?.threadKey ? sum : sum + Number(t.unreadCount || 0),
        0,
      ),
    [threads, activeTarget?.threadKey],
  );

  if (loading) {
    return <PageLoader title="Opening Messages" subtitle="Loading your conversations & credit balance..." fullScreen />;
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf8f4] px-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg">
          <MessageCircle size={32} className="mx-auto text-[#1d5744]" />
          <h1 className="mt-4 text-2xl font-bold text-slate-950">Investor Ally Chat</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Sign in to chat directly with Investors, AI Angels, YC Founders, and Consultants using your outreach credits.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-2.5">
            <Link href="/login?next=/chat" className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-xl text-xs font-semibold text-white">
              Log in →
            </Link>
            <Link href="/register?next=/chat" className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800">
              Create Account
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const navItems = [
    { id: "chat", label: "Messages / Chat", icon: MessageCircle, badge: totalUnread > 0 ? totalUnread : threads.length },
    { id: "credits", label: "Credits & Pricing", icon: Zap, href: "/credits" },
    { divider: true },
    { id: "investors", label: "Investors (2,480+)", icon: Briefcase, href: "/investors" },
    { id: "angels", label: "AI Angels", icon: Sparkles, href: "/investors?type=Angel+Investor" },
    { id: "founders", label: "YC Founders", icon: Users, href: "/founders" },
    { id: "consultants", label: "Consultants", icon: Sparkles, href: "/consultancy" },
  ];

  return (
    <>
      <PanelShell
        user={{ ...user, creditBalance: balance }}
        roleLabel="Chat"
        brandSub="Investor Ally"
        navItems={navItems}
        activeId="chat"
        headerTitle="Messages"
        contentClassName="flex w-full min-w-0 flex-1 flex-col p-0 md:mx-auto md:max-w-[1380px] md:px-6 md:py-5"
        headerActions={
          <button
            type="button"
            onClick={() => {
              setLockRequired(0);
              setLockReason("");
              setCreditsModalOpen(true);
            }}
            className="vuronix-gradient-btn inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-white sm:px-3"
          >
            <Zap size={12} />
            <span className="hidden sm:inline">Add Credits</span>
            <span className="sm:hidden">Top up</span>
          </button>
        }
        onLogout={handleLogout}
      >
        <div className="flex h-[calc(100dvh-3.25rem)] w-full min-w-0 flex-1 flex-col overflow-hidden bg-white md:grid md:h-[calc(100dvh-7.5rem)] md:min-h-[520px] md:grid-cols-[300px_1fr] md:rounded-2xl md:border md:border-slate-200 md:shadow-sm">
          {/* Left: Conversation List */}
          <div
            className={`min-h-0 w-full min-w-0 flex-1 flex-col bg-white md:border-r md:border-slate-200 ${
              showMobileChat ? "hidden md:flex" : "flex"
            }`}
          >
            <div className="w-full min-w-0 border-b border-slate-100 px-4 py-3">
              <div className="flex min-w-0 items-center justify-between gap-2 pb-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <p className="truncate text-sm font-bold text-slate-950">Chats ({threads.length})</p>
                  {totalUnread > 0 && (
                    <span className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white">
                      {totalUnread > 99 ? "99+" : totalUnread}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLockRequired(0);
                    setLockReason("");
                    setCreditsModalOpen(true);
                  }}
                  className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 text-[10px] font-bold text-[#124034] hover:bg-emerald-100"
                >
                  <Zap size={10} /> {balance} cr
                </button>
              </div>
              <div className="ia-console-search flex h-9 w-full min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5">
                <Search size={13} className="shrink-0 text-slate-400" />
                <input
                  value={threadSearch}
                  onChange={(e) => setThreadSearch(e.target.value)}
                  placeholder="Search conversations..."
                  className="min-w-0 flex-1 bg-transparent text-xs outline-none"
                />
              </div>
              <div className="mt-2.5 grid w-full grid-cols-3 gap-1.5">
                {[
                  ["all", "All"],
                  ["both", "Mail & Chat"],
                  ["chat", "Chat Only"],
                ].map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setThreadFilter(val)}
                    className={`h-7 truncate rounded-full border px-2 text-[10px] font-semibold transition ${
                      threadFilter === val
                        ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:border-[#1d5744]"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="min-h-0 w-full min-w-0 flex-1 divide-y divide-slate-100 overflow-y-auto overflow-x-hidden">
              {/* Show unsaved URL-selected contact at top */}
              {activeTarget && !activeTarget.threadKey && (
                <div className="w-full min-w-0 bg-[#eef1e8] px-4 py-3">
                  <p className="truncate text-xs font-bold text-[#0a2e24]">{activeTarget.name}</p>
                  <p className="truncate text-[11px] capitalize text-[#3f6354]">
                    {activeTarget.recipientType} · New conversation
                  </p>
                </div>
              )}

              {filteredThreads.length === 0 && !activeTarget ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No chats yet. Pick an investor, AI angel, or founder to start messaging.
                </div>
              ) : (
                filteredThreads.map((t) => {
                  const selected = activeTarget?.threadKey === t.threadKey;
                  const unread = Number(t.unreadCount || 0);
                  return (
                    <button
                      key={t.threadKey}
                      type="button"
                      onClick={() => selectThread(t)}
                      className={`flex w-full min-w-0 items-center gap-3 px-4 py-3 text-left transition ${
                        selected ? "bg-[#eef1e8]" : unread > 0 ? "bg-emerald-50/40 hover:bg-emerald-50/70" : "hover:bg-slate-50"
                      }`}
                    >
                      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0a2e24] text-xs font-bold text-white">
                        {t.otherName?.charAt(0)?.toUpperCase() || "C"}
                      </span>
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="flex min-w-0 items-center justify-between gap-2">
                          <p className="truncate text-[13px] font-bold text-slate-950">{t.otherName}</p>
                          <span
                            className={`shrink-0 text-[10px] tabular-nums ${
                              unread > 0 ? "font-bold text-emerald-700" : "text-slate-400"
                            }`}
                          >
                            {formatThreadTime(t.lastAt)}
                          </span>
                        </div>
                        <div className="mt-0.5 flex min-w-0 items-center justify-between gap-2">
                          <p
                            className={`min-w-0 flex-1 truncate text-xs ${
                              unread > 0 ? "font-semibold text-slate-900" : "text-slate-500"
                            }`}
                          >
                            {t.lastFromMe ? "You: " : ""}
                            {t.lastMessage}
                          </p>
                          {unread > 0 ? (
                            <span className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white tabular-nums">
                              {unread > 99 ? "99+" : unread}
                            </span>
                          ) : (
                            <span className="shrink-0 text-[9px] font-medium capitalize text-slate-400">
                              {t.otherRoleLabel || t.otherType}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Active Chat Thread — WhatsApp-style full-screen pinned above mobile keyboard */}
          <div
            style={
              kb.isMobile && showMobileChat
                ? { top: kb.offsetTop, height: kb.height || "100dvh" }
                : undefined
            }
            className={`min-h-0 w-full min-w-0 flex-1 flex-col bg-[#faf8f4] ${
              showMobileChat
                ? "fixed inset-x-0 z-50 flex md:static md:z-auto md:inset-auto"
                : "hidden md:flex"
            }`}
          >
            {!activeTarget ? (
              <div className="flex h-full flex-col items-center justify-center p-8 text-center">
                <MessageCircle size={32} className="text-slate-300" />
                <h2 className="mt-3 text-base font-bold text-slate-900">Select a conversation</h2>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  Start messaging Investors, AI Angels, or YC Founders directly. Each message uses {CHAT_COST} credits and emails use {EMAIL_COST} credits.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Link href="/investors" className="ia-console-outline-btn rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800">
                    Browse Investors →
                  </Link>
                  <Link href="/founders" className="ia-console-outline-btn rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800">
                    Browse Founders →
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {/* Thread Header */}
                <div className="flex w-full min-w-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-2.5 sm:px-4 sm:py-3">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowMobileChat(false)}
                      className="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2 text-slate-700 md:hidden"
                      aria-label="Back to chats"
                    >
                      <ArrowLeft size={16} />
                      {otherUnreadCount > 0 && (
                        <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-600 px-1 text-[9px] font-bold text-white tabular-nums">
                          {otherUnreadCount > 99 ? "99+" : otherUnreadCount}
                        </span>
                      )}
                    </button>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0a2e24] text-xs font-bold text-white">
                      {activeTarget.name?.charAt(0)?.toUpperCase() || "C"}
                    </span>
                    <div className="min-w-0 flex-1 overflow-hidden">
                      <p className="truncate text-sm font-bold text-slate-950">{activeTarget.name}</p>
                      <p className="truncate text-[11px] capitalize text-slate-500">
                        {activeTarget.recipientType} ·{" "}
                        {isAdmin
                          ? "Admin (Free)"
                          : isThreadUnlocked
                            ? "Unlocked · Free chat"
                            : `${targetUnlock.tierLabel} · ${activeCost} cr`}
                      </p>
                    </div>
                  </div>

                  {activeTarget.hasEmail && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isAdmin && !targetUnlock.emailUnlocked && balance < activeCost) {
                          setLockRequired(activeCost);
                          setLockReason(
                            `Unlocking email for ${activeTarget.name} (${targetUnlock.tierLabel}) requires ${activeCost} credits once (Balance: ${balance}).`,
                          );
                          setCreditsModalOpen(true);
                          return;
                        }
                        const tpl = generateFirstEmailTemplate({
                          sender: user,
                          recipientName: activeTarget.name,
                          recipientType: activeTarget.recipientType,
                        });
                        setEmailSubject(tpl.subject);
                        setEmailBody((prev) => prev || tpl.body);
                        setEmailModalOpen(true);
                      }}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-[#124034] hover:bg-emerald-100 sm:px-3"
                    >
                      <Mail size={13} />
                      <span className="hidden sm:inline">
                        {isAdmin || targetUnlock.emailUnlocked ? "Email (Free)" : `Email (${activeCost} cr once)`}
                      </span>
                    </button>
                  )}
                </div>

                {/* Messages */}
                <div className="min-h-0 w-full min-w-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden px-3.5 py-4 sm:p-4">
                  {loadingMsgs ? (
                    <p className="py-12 text-center text-xs text-slate-500">Loading messages...</p>
                  ) : messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                      <p className="text-xs font-semibold text-slate-700">
                        Say hello to {activeTarget.name}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Messages are delivered live on Investor Ally (or forwarded via verified email for directory VCs &amp; founders).
                      </p>
                    </div>
                  ) : (
                    messages.map((m) => {
                      const mine = String(m.sender) === String(user._id);
                      return (
                        <div key={m._id} className={`flex w-full min-w-0 ${mine ? "justify-end" : "justify-start"}`}>
                          <div
                            className={`max-w-[85%] min-w-0 break-words [overflow-wrap:anywhere] rounded-2xl px-3.5 py-2.5 text-[13px] shadow-xs sm:max-w-[78%] sm:text-xs ${
                              mine
                                ? "rounded-br-sm bg-[#0a2e24] text-white"
                                : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"
                            }`}
                          >
                            {!mine && (
                              <p className="mb-0.5 text-[10px] font-bold text-[#1d5744]">{m.senderName}</p>
                            )}
                            <p className="whitespace-pre-line leading-relaxed">{m.text}</p>
                            <p className={`mt-1 text-right text-[10px] ${mine ? "text-white/70" : "text-slate-400"}`}>
                              {m.createdAt
                                ? new Date(m.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
                                : ""}
                              {mine && m.creditsUsed > 0 ? ` · -${m.creditsUsed} cr` : ""}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                {/* Unverified / Seeded Profile Notice OR Locked Low-Credit Composer OR Live Composer */}
                {!isAdmin && targetUnlock.canChat === false ? (
                  <div className="border-t border-slate-200 bg-slate-50 p-4 text-center">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <Lock size={13} /> Chat unavailable for unverified / seeded profile
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Chat unlocks only after {activeTarget.name} creates an account and verifies their email.
                      {activeTarget.hasEmail ? " You can reach them via Email below." : ""}
                    </p>
                    {activeTarget.hasEmail && (
                      <button
                        type="button"
                        onClick={() => {
                          const tpl = generateFirstEmailTemplate({
                            sender: user,
                            recipientName: activeTarget.name,
                            recipientType: activeTarget.recipientType,
                          });
                          setEmailSubject(tpl.subject);
                          setEmailBody((prev) => prev || tpl.body);
                          setEmailModalOpen(true);
                        }}
                        className="vuronix-gradient-btn mt-2.5 inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white"
                      >
                        <Mail size={13} /> Send Email Instead
                      </button>
                    )}
                  </div>
                ) : chatLocked ? (
                  <div className="border-t border-amber-200 bg-amber-50 p-4 text-center">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900">
                      <Lock size={13} /> Chat Locked — Low Credits ({balance} left)
                    </p>
                    <p className="mt-0.5 text-[11px] text-amber-800">
                      Add credits to unlock messaging with {activeTarget.name}.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setLockRequired(CHAT_COST);
                        setLockReason(`Chat is locked. Sending a message requires ${CHAT_COST} credits.`);
                        setCreditsModalOpen(true);
                      }}
                      className="vuronix-gradient-btn mt-2.5 inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white"
                    >
                      <Zap size={13} /> Add Credits Now
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSend}
                    className="flex w-full min-w-0 shrink-0 items-center gap-2 border-t border-slate-200 bg-white px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:p-3"
                  >
                    <input
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      onFocus={() => {
                        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 220);
                      }}
                      placeholder={`Message ${activeTarget.name}...`}
                      className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-[16px] outline-none focus:border-[#1d5744] focus:bg-white sm:h-10 sm:text-xs"
                    />
                    <button
                      disabled={sending || !text.trim()}
                      className="vuronix-gradient-btn inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white disabled:opacity-50 sm:h-10"
                    >
                      {sending ? <ButtonLoader label="..." /> : <><Send size={13} /> <span>Send</span></>}
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      </PanelShell>

      {/* Email Composer Modal */}
      {emailModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSendEmail}
            className="w-full max-w-md space-y-3.5 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-950">
                  {activeTarget?.hasEmail ? `Email ${activeTarget.name}` : "Send Verified Email"}
                </h3>
                <p className="text-xs text-slate-500">
                  {isAdmin ? (
                    "Admin (Free)"
                  ) : activeTarget?.hasEmail && targetUnlock.emailUnlocked ? (
                    <>Already unlocked · <strong className="text-emerald-700">Free unlimited emails</strong></>
                  ) : (
                    <>One-time unlock: <strong>{EMAIL_COST} credits</strong> (free after for this recipient)</>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEmailModalOpen(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            {(!activeTarget || !activeTarget.hasEmail) && (
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  required
                  type="email"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  placeholder="Recipient email *"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                />
                <input
                  value={emailToName}
                  onChange={(e) => setEmailToName(e.target.value)}
                  placeholder="Recipient name (optional)"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                />
              </div>
            )}
            <input
              required
              value={emailSubject}
              onChange={(e) => setEmailSubject(e.target.value)}
              placeholder="Subject *"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
            />
            <textarea
              required
              rows="5"
              value={emailBody}
              onChange={(e) => setEmailBody(e.target.value)}
              placeholder="Write your email message..."
              className="w-full rounded-xl border border-slate-200 p-3 text-xs outline-none focus:border-[#1d5744]"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEmailModalOpen(false)} className="h-9 rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-700">
                Cancel
              </button>
              <button disabled={sendingEmail} className="vuronix-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white">
                {sendingEmail ? (
                  <ButtonLoader label="Sending..." />
                ) : (
                  <>
                    <Mail size={13} />{" "}
                    {isAdmin || (activeTarget?.hasEmail && targetUnlock.emailUnlocked)
                      ? "Send Email (Free)"
                      : `Send Email (-${EMAIL_COST} cr once)`}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      <CreditsModal
        open={creditsModalOpen}
        onClose={() => setCreditsModalOpen(false)}
        reason={lockReason}
        requiredCredits={lockRequired}
        currentBalance={balance}
        roleGroup={wallet?.roleGroup || "startup"}
        onSuccess={(data) => {
          setWallet((prev) => ({
            ...prev,
            creditBalance: data.creditBalance,
            projectCredits: data.projectCredits,
            activePlanName: data.activePlanName,
          }));
        }}
      />
    </>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={<PageLoader title="Opening Messages" subtitle="Loading chat workspace..." fullScreen />}>
      <ChatWorkspaceInner />
    </Suspense>
  );
}
