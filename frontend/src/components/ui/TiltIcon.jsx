"use client";

import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import {
  ArrowRight, ArrowUpRight, Award, BadgeCheck, BarChart3, Bell, Briefcase, Building2,
  Check, CheckCircle2, CircleDollarSign, Clock, ExternalLink, FileText, Filter,
  FolderKanban, Globe2, Handshake, Layers, LayoutDashboard, Lock, LogOut, MapPin,
  Menu, MessageSquare, Plus, Rocket, Search, Settings, ShieldCheck, Sparkles, Target, Ticket, Trash2,
  TrendingUp, UserPlus, Users, X, Zap,
} from "lucide-react";

const icons = {
  ArrowRight, ArrowUpRight, Award, BadgeCheck, BarChart3, Bell, Briefcase, Building2,
  Check, CheckCircle2, CircleDollarSign, Clock, ExternalLink, FileText, Filter,
  FolderKanban, Globe2, Handshake, Layers, LayoutDashboard, Lock, LogOut, MapPin,
  Menu, MessageSquare, Plus, Rocket, Search, Settings, ShieldCheck, Sparkles, Target, Ticket, Trash2,
  TrendingUp, UserPlus, Users, X, Zap,
};

function resolveIconName(iconName, Icon) {
  if (iconName) return iconName;
  if (!Icon) return null;
  for (const [name, comp] of Object.entries(icons)) {
    if (comp === Icon) return name;
  }
  return null;
}

function renderAnimatedSvg(name, size) {
  const sw = 1.85;
  const props = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: sw,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
    className: "overflow-visible",
  };

  const accent = "var(--icon-accent, #10b981)";
  switch (name) {
    case "Clock":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9.5" opacity="0.92" />
          <circle cx="12" cy="12" r="7.2" strokeWidth="0.6" strokeDasharray="1.5 2.5" opacity="0.45" />
          <line x1="12" y1="3.4" x2="12" y2="4.6" strokeWidth="1.4" />
          <line x1="20.6" y1="12" x2="19.4" y2="12" strokeWidth="1.4" />
          <line x1="12" y1="20.6" x2="12" y2="19.4" strokeWidth="1.4" />
          <line x1="3.4" y1="12" x2="4.6" y2="12" strokeWidth="1.4" />
          <line x1="12" y1="12" x2="12" y2="7.5" strokeWidth="1.8" className="watch-needle-hour" />
          <line x1="12" y1="12" x2="12" y2="5.6" stroke={accent} strokeWidth="1.5" className="watch-needle-minute" />
          <line x1="12" y1="13.2" x2="12" y2="4.8" stroke="#fb7185" strokeWidth="1" className="watch-needle-second" />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
        </svg>
      );

    case "Rocket":
      return (
        <svg {...props}>
          <g className="anim-rocket-bob">
            <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" stroke={accent} className="anim-flame" />
            <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
            <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
            <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
            <circle cx="15.5" cy="8.5" r="1.1" fill={accent} stroke="none" />
          </g>
        </svg>
      );

    case "Sparkles":
      return (
        <svg {...props}>
          <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" className="anim-twinkle-1" />
          <path d="M20 3v4M22 5h-4" stroke={accent} className="anim-twinkle-2" />
          <path d="M4 17v3M5.5 18.5h-3" stroke={accent} className="anim-twinkle-3" />
        </svg>
      );

    case "Globe2":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9.5" />
          <path d="M2.5 12h19" opacity="0.7" />
          <ellipse cx="12" cy="12" rx="4.5" ry="9.5" className="anim-globe-orbit" />
          <circle cx="18.5" cy="5.5" r="1.4" fill={accent} stroke="none" className="anim-spin-slow" />
        </svg>
      );

    case "TrendingUp":
      return (
        <svg {...props}>
          <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" stroke={accent} className="anim-trend-draw" />
          <polyline points="16 7 22 7 22 13" />
          <circle cx="22" cy="7" r="1.6" fill={accent} stroke="none" className="anim-pulse-soft" />
        </svg>
      );

    case "Award":
      return (
        <svg {...props}>
          <circle cx="12" cy="9" r="6" className="anim-pulse-soft" />
          <circle cx="12" cy="9" r="3" stroke={accent} strokeWidth="1.2" className="anim-spin-slow" strokeDasharray="2 2" />
          <path d="M8.21 13.89 7 22l5-3 5 3-1.21-8.12" />
        </svg>
      );

    case "CircleDollarSign":
      return (
        <svg {...props}>
          <g className="anim-coin-spin">
            <circle cx="12" cy="12" r="9.5" />
            <path d="M15.5 9.2a3 3 0 0 0-3-2.2h-1a2.5 2.5 0 0 0 0 5h1a2.5 2.5 0 0 1 0 5h-1a3 3 0 0 1-3-2.2" stroke={accent} />
            <path d="M12 5.5v13" stroke={accent} />
          </g>
        </svg>
      );

    case "Users":
      return (
        <svg {...props}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" className="anim-pulse-soft" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" stroke={accent} />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" stroke={accent} className="anim-pulse-soft" />
        </svg>
      );

    case "Building2":
      return (
        <svg {...props}>
          <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" />
          <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" />
          <path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" />
          <path d="M10 6h4" stroke={accent} className="anim-window-1" />
          <path d="M10 10h4" stroke={accent} className="anim-window-2" />
          <path d="M10 14h4" stroke={accent} className="anim-window-3" />
          <path d="M10 18h4" />
        </svg>
      );

    case "Layers":
      return (
        <svg {...props}>
          <polygon points="12 2 2 7 12 12 22 7 12 2" stroke={accent} className="anim-layer-top" />
          <polyline points="2 12 12 17 22 12" className="anim-layer-mid" />
          <polyline points="2 17 12 22 22 17" />
        </svg>
      );

    case "Lock":
      return (
        <svg {...props}>
          <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" className="anim-layer-top" />
          <circle cx="12" cy="16.5" r="1.3" fill={accent} stroke="none" className="anim-pulse-soft" />
        </svg>
      );

    case "BadgeCheck":
      return (
        <svg {...props}>
          <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" className="anim-spin-slow" />
          <path d="m9 12 2 2 4-4" stroke={accent} strokeWidth="2.1" className="anim-pulse-soft" />
        </svg>
      );

    case "ShieldCheck":
      return (
        <svg {...props}>
          <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
          <path d="m9 12 2 2 4-4" stroke={accent} strokeWidth="2.1" className="anim-pulse-soft" />
          <line x1="7" y1="10" x2="17" y2="10" stroke={accent} strokeWidth="1" className="anim-scan-line" />
        </svg>
      );

    case "Search":
      return (
        <svg {...props}>
          <g className="anim-search-sweep">
            <circle cx="11" cy="11" r="7.5" />
            <circle cx="11" cy="11" r="4" stroke={accent} strokeWidth="1" strokeDasharray="2 2" className="anim-spin-slow" />
            <path d="m21 21-4.3-4.3" />
          </g>
        </svg>
      );

    case "MapPin":
      return (
        <svg {...props}>
          <ellipse cx="12" cy="20" rx="4.5" ry="1.6" stroke={accent} strokeWidth="1.2" className="anim-radar" />
          <g className="anim-pin-bob">
            <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
            <circle cx="12" cy="10" r="2.8" stroke={accent} />
          </g>
        </svg>
      );

    case "BarChart3":
      return (
        <svg {...props}>
          <path d="M3 3v16a2 2 0 0 0 2 2h16" />
          <path d="M18 17V9" stroke={accent} className="anim-bar-3" />
          <path d="M13 17V5" className="anim-bar-2" />
          <path d="M8 17v-3" stroke={accent} className="anim-bar-1" />
        </svg>
      );

    case "Settings":
      return (
        <svg {...props}>
          <g className="anim-spin-slow">
            <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
            <circle cx="12" cy="12" r="3" stroke={accent} />
          </g>
        </svg>
      );

    case "Zap":
      return (
        <svg {...props}>
          <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" stroke={accent} className="anim-zap-flash" />
        </svg>
      );

    case "Handshake":
      return (
        <svg {...props}>
          <g className="anim-pulse-soft">
            <path d="m11 17 2 2a1 1 0 1 0 3-3" stroke={accent} />
            <path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4" />
            <path d="m21 3 1 11h-2" />
            <path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3" />
            <path d="M3 4h8" />
          </g>
        </svg>
      );

    case "Target":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9.5" className="anim-spin-slow" strokeDasharray="4 3" />
          <circle cx="12" cy="12" r="5.5" stroke={accent} className="anim-pulse-soft" />
          <circle cx="12" cy="12" r="1.8" fill={accent} stroke="none" className="anim-pulse-soft" />
        </svg>
      );

    case "LayoutDashboard":
      return (
        <svg {...props}>
          <rect width="7" height="9" x="3" y="3" rx="1" className="anim-window-1" />
          <rect width="7" height="5" x="14" y="3" rx="1" stroke={accent} className="anim-window-2" />
          <rect width="7" height="9" x="14" y="12" rx="1" className="anim-window-3" />
          <rect width="7" height="5" x="3" y="16" rx="1" stroke={accent} className="anim-window-1" />
        </svg>
      );

    case "FolderKanban":
      return (
        <svg {...props}>
          <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
          <path d="M8 10v4" stroke={accent} className="anim-bar-1" />
          <path d="M12 10v2" className="anim-bar-2" />
          <path d="M16 10v6" stroke={accent} className="anim-bar-3" />
        </svg>
      );

    case "Briefcase":
      return (
        <svg {...props}>
          <g className="anim-layer-top">
            <path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
            <rect width="20" height="14" x="2" y="6" rx="2" />
            <path d="M2 13h20" stroke={accent} strokeWidth="1.2" className="anim-pulse-soft" />
          </g>
        </svg>
      );

    case "FileText":
      return (
        <svg {...props}>
          <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
          <path d="M14 2v4a2 2 0 0 0 2 2h4" />
          <path d="M8 13h8" stroke={accent} className="anim-window-1" />
          <path d="M8 17h6" stroke={accent} className="anim-window-2" />
        </svg>
      );

    case "ArrowRight":
      return (
        <svg {...props}>
          <g className="anim-arrow-nudge">
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" stroke={accent} />
          </g>
        </svg>
      );

    case "ArrowUpRight":
      return (
        <svg {...props}>
          <g className="anim-arrow-diag">
            <path d="M7 17 17 7" />
            <path d="M7 7h10v10" stroke={accent} />
          </g>
        </svg>
      );

    case "ExternalLink":
      return (
        <svg {...props}>
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
          <g className="anim-arrow-diag">
            <path d="M15 3h6v6" stroke={accent} />
            <path d="M10 14 21 3" />
          </g>
        </svg>
      );

    case "CheckCircle2":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9.5" className="anim-pulse-soft" />
          <path d="m9 12 2 2 4-4" stroke={accent} strokeWidth="2.1" className="anim-pulse-soft" />
        </svg>
      );

    case "Plus":
      return (
        <svg {...props}>
          <g className="anim-pulse-soft">
            <path d="M5 12h14" />
            <path d="M12 5v14" />
          </g>
        </svg>
      );

    case "UserPlus":
      return (
        <svg {...props}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <g stroke={accent} className="anim-pulse-soft">
            <line x1="19" y1="8" x2="19" y2="14" />
            <line x1="22" y1="11" x2="16" y2="11" />
          </g>
        </svg>
      );

    case "Check":
      return (
        <svg {...props}>
          <path d="M20 6 9 17l-5-5" className="anim-pulse-soft" />
        </svg>
      );

    case "Menu":
      return (
        <svg {...props}>
          <line x1="4" y1="6" x2="20" y2="6" className="anim-window-1" />
          <line x1="4" y1="12" x2="20" y2="12" className="anim-window-2" />
          <line x1="4" y1="18" x2="20" y2="18" className="anim-window-3" />
        </svg>
      );

    case "X":
      return (
        <svg {...props}>
          <g className="anim-pulse-soft">
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </g>
        </svg>
      );

    default: {
      const FallbackIcon = name ? icons[name] : null;
      return FallbackIcon ? <FallbackIcon size={size} className="anim-pulse-soft" /> : null;
    }
  }
}

const variantClasses = {
  inline: "",
  orb: "icon-3d-orb rounded-2xl text-emerald-300",
  emerald: "icon-3d-emerald rounded-2xl text-white",
  glass: "icon-3d-glass rounded-2xl text-slate-900",
};

export default function TiltIcon({
  icon: Icon,
  iconName,
  className = "",
  size = 22,
  variant = "inline",
  float = false,
}) {
  const shouldReduceMotion = useReducedMotion();
  const resolvedName = resolveIconName(iconName, Icon);

  const rotateX = useSpring(useMotionValue(0), { stiffness: 240, damping: 18, mass: 0.55 });
  const rotateY = useSpring(useMotionValue(0), { stiffness: 240, damping: 18, mass: 0.55 });

  function tilt(event) {
    if (shouldReduceMotion || event.pointerType === "touch") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    rotateY.set(((event.clientX - bounds.left) / bounds.width - 0.5) * 34);
    rotateX.set((0.5 - (event.clientY - bounds.top) / bounds.height) * 34);
  }

  function reset() {
    rotateX.set(0);
    rotateY.set(0);
  }

  const shouldFloat = !shouldReduceMotion && (float || variant !== "inline");

  return (
    <motion.span
      className={`icon-3d ${variantClasses[variant] || ""} ${className}`}
      onPointerMove={tilt}
      onPointerLeave={reset}
      animate={shouldFloat ? { y: [0, -3, 0], rotateZ: [0, 1.5, 0, -1.5, 0] } : undefined}
      transition={shouldFloat ? { duration: 4.8, repeat: Infinity, ease: "easeInOut" } : undefined}
      whileHover={shouldReduceMotion ? undefined : { scale: 1.12, z: 18 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.92 }}
      style={{ rotateX, rotateY, transformPerspective: 600, transformStyle: "preserve-3d" }}
    >
      <span style={{ transform: "translateZ(8px)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
        {renderAnimatedSvg(resolvedName, size)}
      </span>
    </motion.span>
  );
}
