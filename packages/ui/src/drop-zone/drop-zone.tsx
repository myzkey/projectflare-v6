import { ImageUp } from "lucide-react";
import { type DragEvent, type ReactNode, useRef, useState } from "react";

/** Images and videos among dropped files. */
function mediaFiles(list: FileList | null | undefined) {
  return [...(list ?? [])].filter((file) => file.type.startsWith("image/") || file.type.startsWith("video/"));
}

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

/**
 * Takes images and videos dropped anywhere on what it wraps (e.g. a task's page), showing `label` over it while files
 * are dragged in. A drop that something inside already took (an editor) is left to it.
 */
export function DropZone(props: { label: string; onFiles(files: File[]): void; children: ReactNode }) {
  // dragenter and dragleave come for every child: the count says when the files have really left.
  const depth = useRef(0);
  const [over, setOver] = useState(false);
  const leave = () => {
    depth.current = 0;
    setOver(false);
  };
  return (
    <div
      className="relative min-w-0"
      onDragEnter={(event) => {
        if (!hasFiles(event)) return;
        depth.current += 1;
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!hasFiles(event)) return;
        depth.current -= 1;
        if (depth.current <= 0) leave();
      }}
      onDragOver={(event) => {
        if (hasFiles(event)) event.preventDefault();
      }}
      onDrop={(event) => {
        leave();
        if (event.defaultPrevented) return;
        const files = mediaFiles(event.dataTransfer.files);
        if (!files.length) return;
        event.preventDefault();
        props.onFiles(files);
      }}
    >
      {props.children}
      {over && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-30 grid animate-fade-in place-items-center rounded-xl border-2 border-dashed border-focus bg-surface/85"
        >
          <span className="flex items-center gap-2 text-md font-medium text-fg [&_svg]:size-5">
            <ImageUp />
            {props.label}
          </span>
        </div>
      )}
    </div>
  );
}
