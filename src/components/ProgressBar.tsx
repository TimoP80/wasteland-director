import React, { useEffect, useState } from "react";

export function ProgressBar({
  isActive,
  text = "GENERATING...",
}: {
  isActive: boolean;
  text?: string;
}) {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isActive) {
      setVisible(true);
      setProgress(0);
      const interval = setInterval(() => {
        setProgress((prev) => {
          const remaining = 95 - prev;
          const increment = Math.max(
            0.5,
            remaining * 0.05 * (Math.random() + 0.5),
          );
          return Math.min(95, prev + increment);
        });
      }, 200);
      return () => clearInterval(interval);
    } else {
      if (visible) {
        setProgress(100);
        const timer = setTimeout(() => {
          setVisible(false);
          setProgress(0);
        }, 500); // 500ms to show 100% before disappearing
        return () => clearTimeout(timer);
      }
    }
  }, [isActive, visible]);

  if (!visible) return null;

  return (
    <div className="w-full mt-2">
      <div className="flex justify-between text-xs uppercase tracking-widest text-wasteland-400 mb-1">
        <span className="animate-pulse">{text}</span>
        <span className="text-terminal font-bold">{Math.round(progress)}%</span>
      </div>
      <div className="w-full bg-black border border-wasteland-800 h-1.5 relative overflow-hidden">
        <div
          className="bg-terminal h-full transition-all duration-200 ease-out"
          style={{ width: `${progress}%` }}
        />
        {isActive && (
          <div className="absolute top-0 bottom-0 left-0 w-full overflow-hidden">
            <div className="w-1/2 h-full bg-gradient-to-r from-transparent via-white/30 to-transparent animate-[shimmer_1.5s_infinite] -translate-x-full relative z-10 skew-x-12" />
          </div>
        )}
      </div>
    </div>
  );
}
