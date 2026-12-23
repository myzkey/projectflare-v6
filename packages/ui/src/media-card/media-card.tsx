import type { ReactNode } from "react";
import { ZoomableImage } from "../image-viewer/image-viewer";

export type MediaCardProps = {
  src: string;
  kind: "image" | "video";
  title: string;
  meta?: string;
  actions?: ReactNode;
};

export function MediaCard({ src, kind, title, meta, actions }: MediaCardProps) {
  return (
    <article className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 rounded-lg border border-line bg-surface p-2">
      <div className="overflow-hidden rounded-md bg-subtle">
        {kind === "video" ? (
          <video src={src} controls preload="metadata" className="aspect-4/3 w-full object-cover">
            <track kind="captions" />
          </video>
        ) : (
          // Opens larger over the page when clicked.
          <ZoomableImage src={src} alt={title} className="aspect-4/3 w-full object-cover" />
        )}
      </div>
      <strong className="truncate text-base font-medium" title={title}>
        {title}
      </strong>
      {meta && <small className="text-sm text-fg-subtle">{meta}</small>}
      {actions && <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5">{actions}</div>}
    </article>
  );
}
