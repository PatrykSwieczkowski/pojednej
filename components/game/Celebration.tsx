"use client";

import { useEffect, useState } from "react";

const PIECES = 32;
const COLORS = ["var(--accent)", "#f4ece4", "#7fe0a2", "#ff8fb1"];

export function Celebration({ duration = 2600 }: { duration?: number }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setVisible(false), duration);
    return () => window.clearTimeout(id);
  }, [duration]);
  if (!visible) return null;
  return (
    <div className="celebration" aria-hidden="true">
      {Array.from({ length: PIECES }, (_, index) => (
        <span
          key={index}
          style={{
            left: `${(index * 37) % 100}%`,
            background: COLORS[index % COLORS.length],
            animationDelay: `${(index % 8) * 70}ms`,
            animationDuration: `${1400 + ((index * 53) % 900)}ms`,
            rotate: `${(index * 47) % 360}deg`,
          }}
        />
      ))}
    </div>
  );
}
