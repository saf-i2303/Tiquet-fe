"use client";

import { useEffect, useRef, useState } from "react";
import { animate, useInView } from "framer-motion";

interface AnimatedStatProps {
  target: number;
  suffix?: string;
  decimals?: number;
  formatThousands?: boolean;
}

export function AnimatedStat({
  target,
  suffix = "",
  decimals = 0,
  formatThousands = false,
}: AnimatedStatProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const [display, setDisplay] = useState("0");

  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, target, {
      duration: 1.4,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        if (decimals > 0) {
          setDisplay(latest.toFixed(decimals));
        } else {
          const rounded = Math.round(latest);
          setDisplay(
            formatThousands
              ? rounded.toLocaleString("id-ID")
              : String(rounded),
          );
        }
      },
    });
    return () => controls.stop();
  }, [decimals, formatThousands, inView, target]);

  return (
    <span ref={ref} className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}
