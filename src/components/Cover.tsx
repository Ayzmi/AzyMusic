import { Music2 } from "lucide-react";
import { useEffect, useState } from "react";
import { coverGradient } from "../lib/format";

interface CoverProps {
  src?: string | null;
  alt: string;
  size?: number | "full";
  className?: string;
}

export function Cover({ src, alt, size = 44, className = "" }: CoverProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const style =
    size === "full"
      ? { width: "100%", height: "100%" }
      : { width: size, height: size };
  const iconSize = size === "full" ? 34 : Math.max(13, Math.round(size * 0.32));
  const showImage = Boolean(src) && !failed;

  return (
    <div className={`cover ${className}`} style={style}>
      {showImage ? (
        <img
          src={src ?? undefined}
          alt={alt}
          loading="lazy"
          draggable={false}
          onError={() => setFailed(true)}
        />
      ) : (
        <div
          className="cover-fallback"
          style={{ background: coverGradient(alt) }}
        >
          <Music2 size={iconSize} />
        </div>
      )}
    </div>
  );
}
