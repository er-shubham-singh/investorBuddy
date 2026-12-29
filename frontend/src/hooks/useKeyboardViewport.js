"use client";

import { useEffect, useState } from "react";

/**
 * Tracks the real visible viewport height/offset on mobile browsers
 * (iOS Safari + Android Chrome) so chat composers ride cleanly right
 * above the software keyboard and snap back to the bottom when dismissed.
 */
export function useKeyboardViewport() {
  const [state, setState] = useState({
    height: null,
    offsetTop: 0,
    keyboardOpen: false,
    isMobile: false,
  });

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const vv = window.visualViewport;
    let baselineHeight = window.innerHeight;

    const update = () => {
      const width = window.innerWidth;
      const isMobile = width < 768;
      const curHeight = vv ? vv.height : window.innerHeight;
      const offsetTop = vv ? vv.offsetTop : 0;

      // Track the tallest seen height per orientation so keyboard deltas are accurate
      if (!isMobile || Math.abs(curHeight - baselineHeight) < 80) {
        baselineHeight = Math.max(baselineHeight, window.innerHeight, curHeight);
      }
      if (width !== lastWidth) {
        lastWidth = width;
        baselineHeight = Math.max(window.innerHeight, curHeight);
      }

      const keyboardOpen = isMobile && baselineHeight - curHeight > 120;
      setState({
        height: curHeight,
        offsetTop,
        keyboardOpen,
        isMobile,
      });
    };

    let lastWidth = window.innerWidth;
    update();

    window.addEventListener("resize", update);
    if (vv) {
      vv.addEventListener("resize", update);
      vv.addEventListener("scroll", update);
    }

    return () => {
      window.removeEventListener("resize", update);
      if (vv) {
        vv.removeEventListener("resize", update);
        vv.removeEventListener("scroll", update);
      }
    };
  }, []);

  return state;
}
