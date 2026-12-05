import type { CSSProperties } from "react";

interface SeekBarProps {
  value: number;
  max: number;
  onSeek: (value: number) => void;
  className?: string;
}

export function SeekBar({ value, max, onSeek, className = "" }: SeekBarProps) {
  const safeMax = max > 0 ? max : 1;
  const percent = Math.min(100, Math.max(0, (value / safeMax) * 100));

  return (
    <input
      type="range"
      className={`slider ${className}`}
      min={0}
      max={safeMax}
      step={0.1}
      value={Math.min(value, safeMax)}
      onChange={(event) => onSeek(Number(event.target.value))}
      style={{ "--pct": `${percent}%` } as CSSProperties}
      aria-label="Track position"
    />
  );
}
