"use client";

import { useState } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";

export default function TiltCard3D({
  children,
  className = "",
  intensity = 8,
  lift = -6,
  glare = true,
  as = "div",
}) {
  const shouldReduceMotion = useReducedMotion();
  const rotateX = useSpring(useMotionValue(0), { stiffness: 200, damping: 22, mass: 0.7 });
  const rotateY = useSpring(useMotionValue(0), { stiffness: 200, damping: 22, mass: 0.7 });
  const [glarePos, setGlarePos] = useState({ x: 50, y: 50, opacity: 0 });

  function handleMove(event) {
    if (shouldReduceMotion || event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    rotateY.set((px - 0.5) * intensity * 2);
    rotateX.set((0.5 - py) * intensity * 2);
    if (glare) {
      setGlarePos({ x: Math.round(px * 100), y: Math.round(py * 100), opacity: 1 });
    }
  }

  function handleLeave() {
    rotateX.set(0);
    rotateY.set(0);
    if (glare) {
      setGlarePos((prev) => ({ ...prev, opacity: 0 }));
    }
  }

  const MotionTag = motion[as] || motion.div;

  return (
    <div className="perspective-stage h-full w-full min-w-0 max-w-full">
      <MotionTag
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        whileHover={shouldReduceMotion ? undefined : { y: lift, scale: 1.012 }}
        transition={{ type: "spring", stiffness: 260, damping: 22 }}
        style={{
          rotateX: shouldReduceMotion ? 0 : rotateX,
          rotateY: shouldReduceMotion ? 0 : rotateY,
          transformStyle: "preserve-3d",
        }}
        className={`card-3d-shell relative h-full w-full min-w-0 max-w-full ${className}`}
      >
        {glare && !shouldReduceMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] transition-opacity duration-300"
            style={{
              opacity: glarePos.opacity,
              background: `radial-gradient(360px circle at ${glarePos.x}% ${glarePos.y}%, rgba(16, 185, 129, 0.12), rgba(255, 255, 255, 0.06) 45%, transparent 75%)`,
            }}
          />
        )}
        {children}
      </MotionTag>
    </div>
  );
}
