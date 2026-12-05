import { Play } from "lucide-react";
import { Cover } from "./Cover";

interface MediaCardProps {
  artwork: string | null;
  title: string;
  subtitle: string;
  onPlay: () => void;
  seed?: string;
}

export function MediaCard({
  artwork,
  title,
  subtitle,
  onPlay,
  seed,
}: MediaCardProps) {
  return (
    <article className="media-card">
      <div className="card-art">
        <Cover src={artwork} alt={seed ?? title} size="full" />
        <button
          type="button"
          className="card-play"
          onClick={onPlay}
          title="Putar"
        >
          <Play size={20} fill="currentColor" />
        </button>
      </div>
      <div className="card-title" title={title}>
        {title}
      </div>
      <div className="card-sub" title={subtitle}>
        {subtitle}
      </div>
    </article>
  );
}
