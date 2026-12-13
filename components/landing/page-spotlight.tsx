"use client";

import { useEffect, useState } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
} from "framer-motion";

/**
 * Ambient soft spotlight that smoothly follows the cursor across the entire
 * landing page without section boundary clipping.
 */
export function PageSpotlight() {
  const [visible, setVisible] = useState(false);
  const rawX = useMotionValue(-500);
  const rawY = useMotionValue(-500);
  const springX = useSpring(rawX, { stiffness: 160, damping: 28, mass: 0.45 });
  const springY = useSpring(rawY, { stiffness: 160, damping: 28, mass: 0.45 });

  const background = useMotionTemplate`radial-gradient(560px circle at ${springX}px ${springY}px, rgba(37, 99, 235, 0.085), rgba(251, 191, 36, 0.07) 42%, transparent 72%)`;

  useEffect(() => {
    const onMove = (event: MouseEvent) => {
      rawX.set(event.clientX);
      rawY.set(event.clientY);
      setVisible(true);
    };
    const onLeave = () => setVisible(false);

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [rawX, rawY]);

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 transition-opacity duration-500"
      style={{
        background,
        opacity: visible ? 1 : 0,
      }}
    />
  );
}
