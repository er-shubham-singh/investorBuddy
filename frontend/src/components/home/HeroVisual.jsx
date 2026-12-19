"use client";

import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { ArrowUpRight, BadgeCheck, Building2, CircleDollarSign, Sparkles, Users } from "lucide-react";
import TiltIcon from "@/components/ui/TiltIcon";

const profiles = [
  { className: "profile-one", initials: "AK", name: "A. Kapoor", role: "Founder", color: "from-amber-300 to-orange-400" },
  { className: "profile-two", initials: "JM", name: "J. Morgan", role: "Angel investor", color: "from-sky-300 to-indigo-400" },
];

export default function HeroVisual() {
  const shouldReduceMotion = useReducedMotion();
  const rotateX = useSpring(useMotionValue(0), { stiffness: 120, damping: 18 });
  const rotateY = useSpring(useMotionValue(0), { stiffness: 120, damping: 18 });

  function handleSceneMove(event) {
    if (shouldReduceMotion || event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    rotateY.set(((event.clientX - rect.left) / rect.width - 0.5) * 14);
    rotateX.set((0.5 - (event.clientY - rect.top) / rect.height) * 14);
  }

  function handleSceneLeave() {
    rotateX.set(0);
    rotateY.set(0);
  }

  return (
    <motion.div
      onPointerMove={handleSceneMove}
      onPointerLeave={handleSceneLeave}
      style={{ rotateX, rotateY, transformPerspective: 1200, transformStyle: "preserve-3d" }}
      className="hero-scene relative mx-auto aspect-[.94] w-full max-w-[540px] sm:aspect-[1.14]"
    >
      <div className="hero-scene-glow" />
      <div className="hero-video-frame absolute inset-[5%_3%_7%_5%] overflow-hidden rounded-[2rem] border border-white/15 bg-slate-950 shadow-2xl shadow-emerald-950/30">
        <video
          className="hero-video absolute inset-0 h-full w-full object-cover opacity-35"
          autoPlay
          muted
          loop
          playsInline
          poster="https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=85"
          aria-hidden="true"
        >
          <source src="https://videos.pexels.com/video-files/3195394/3195394-hd_1920_1080_25fps.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-0 bg-[linear-gradient(145deg,rgba(2,6,23,.68),rgba(4,47,46,.6)_55%,rgba(2,6,23,.86))]" />
        <div className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(255,255,255,.1)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.1)_1px,transparent_1px)] [background-size:46px_46px]" />

        <div className="absolute left-5 top-5 flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/40 px-3 py-2 text-[10px] font-semibold uppercase tracking-[.16em] text-emerald-100 backdrop-blur-md sm:left-7 sm:top-7">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> Opportunity in motion
        </div>

        <motion.div
          className="orbit orbit-one"
          animate={{ rotate: 360 }}
          transition={{ duration: 42, repeat: Infinity, ease: "linear" }}
        />
        <motion.div
          className="orbit orbit-two"
          animate={{ rotate: -360 }}
          transition={{ duration: 54, repeat: Infinity, ease: "linear" }}
        />

        <motion.div
          className="network-core absolute left-1/2 top-1/2 z-10 flex h-28 w-28 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[2rem] border border-emerald-100/30 bg-gradient-to-br from-emerald-300/25 to-cyan-300/10 shadow-[0_0_80px_rgba(52,211,153,.28)] backdrop-blur-xl sm:h-32 sm:w-32"
          animate={{ y: [0, -8, 0], rotateX: [0, 7, 0], rotateY: [-8, 8, -8] }}
          transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
        >
          <TiltIcon icon={Building2} size={34} strokeWidth={1.7} className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-200 to-teal-500 text-slate-950 shadow-lg shadow-emerald-950/40 sm:h-[4.5rem] sm:w-[4.5rem]" />
          <TiltIcon icon={Sparkles} size={16} className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-xl border border-white/30 bg-white text-emerald-700 shadow-xl" />
        </motion.div>

        <TiltIcon icon={Users} size={20} className="absolute left-[8%] top-[29%] z-10 flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-emerald-200 shadow-xl backdrop-blur-md sm:h-12 sm:w-12" />
        <TiltIcon icon={CircleDollarSign} size={21} className="absolute right-[9%] top-[38%] z-10 flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-cyan-200 shadow-xl backdrop-blur-md sm:h-12 sm:w-12" />

        <motion.div
          className="clock-float absolute right-[8%] top-[13%] z-20 flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full border border-white/20 bg-slate-900/65 shadow-[0_12px_42px_rgba(0,0,0,.4)] backdrop-blur-xl sm:right-[13%] sm:top-[14%] sm:h-20 sm:w-20"
          animate={{ y: [0, -7, 0], rotateY: [0, 12, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          aria-label="Animated opportunity clock"
        >
          <div className="clock-face relative h-12 w-12 rounded-full border border-emerald-100/45 bg-emerald-100/5 sm:h-14 sm:w-14">
            <span className="clock-mark clock-mark-top" /><span className="clock-mark clock-mark-right" />
            <span className="clock-mark clock-mark-bottom" /><span className="clock-mark clock-mark-left" />
            <span className="clock-hand clock-hand-hour" /><span className="clock-hand clock-hand-minute" />
            <span className="clock-hand clock-hand-second" /><span className="clock-pin" />
          </div>
        </motion.div>

        {profiles.map((profile, index) => (
          <motion.div
            key={profile.name}
            className={`profile-float ${profile.className} absolute z-20 flex items-center gap-2 rounded-2xl border border-white/20 bg-slate-950/65 p-2 pr-3 text-white shadow-2xl backdrop-blur-xl sm:gap-3 sm:p-3 sm:pr-4`}
            animate={{ y: index === 0 ? [0, -8, 0] : [0, 7, 0], rotateZ: index === 0 ? [-2, 0, -2] : [2, 0, 2] }}
            transition={{ duration: 5 + index, repeat: Infinity, ease: "easeInOut" }}
          >
            <div className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${profile.color} text-xs font-bold text-slate-950 sm:h-11 sm:w-11`}>{profile.initials}</div>
            <div><p className="flex items-center gap-1 text-[11px] font-semibold sm:text-xs">{profile.name}<TiltIcon icon={BadgeCheck} size={12} className="text-emerald-300" /></p><p className="mt-0.5 text-[9px] text-slate-300 sm:text-[10px]">{profile.role}</p></div>
          </motion.div>
        ))}

        <motion.div
          className="deal-float absolute bottom-[12%] left-[7%] z-20 rounded-2xl border border-white/15 bg-white/10 p-3 text-white shadow-2xl backdrop-blur-xl sm:bottom-[13%] sm:left-[10%] sm:p-4"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.3 }}
        >
          <p className="text-[9px] font-medium uppercase tracking-[.16em] text-emerald-100/70">Warm introduction</p>
          <div className="mt-2 flex items-center gap-2"><span className="text-sm font-semibold">Founders</span><TiltIcon icon={ArrowUpRight} size={14} className="text-emerald-300" /><span className="text-sm font-semibold">Capital</span></div>
        </motion.div>

        <div className="absolute bottom-5 right-5 z-20 flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/45 px-3 py-2 text-[9px] font-medium text-slate-200 backdrop-blur-md sm:bottom-7 sm:right-7 sm:text-[10px]">
          <span className="flex -space-x-1.5"><i className="h-4 w-4 rounded-full border border-slate-950 bg-emerald-300" /><i className="h-4 w-4 rounded-full border border-slate-950 bg-sky-300" /><i className="h-4 w-4 rounded-full border border-slate-950 bg-amber-300" /></span>
          A network built to move you forward
        </div>
      </div>
    </motion.div>
  );
}
