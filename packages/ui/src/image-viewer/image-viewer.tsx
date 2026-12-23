import { Copy, Download, ExternalLink, X } from "lucide-react";
import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "../lib/cn";

type Labels = {
  enlarge: string;
  close: string;
  openOriginal: string;
  download: string;
  copy: string;
  /** Told whether the image was copied (e.g. to show a toast). */
  onCopied?(copied: boolean): void;
};
const LabelsContext = createContext<Labels>({
  enlarge: "Enlarge",
  close: "Close",
  openOriginal: "Open original",
  download: "Download",
  copy: "Copy image",
});

/** Copies an image to the clipboard as PNG (the type every browser takes), drawn through a canvas if it is not. */
async function copyImage(src: string) {
  const blob = await fetch(src).then((response) => {
    if (!response.ok) throw new Error(String(response.status));
    return response.blob();
  });
  const png =
    blob.type === "image/png"
      ? blob
      : await createImageBitmap(blob).then((bitmap) => {
          const canvas = document.createElement("canvas");
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
          return new Promise<Blob>((resolve, reject) =>
            canvas.toBlob((result) => (result ? resolve(result) : reject(new Error("png"))), "image/png"),
          );
        });
  await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
}

/** The words of the image viewer, given once near the root of the app. */
export function ImageViewerLabels({ children, ...labels }: Labels & { children: ReactNode }) {
  return <LabelsContext.Provider value={labels}>{children}</LabelsContext.Provider>;
}

/**
 * An image that opens over the page when clicked (e.g. in a comment or among a
 * task's attachments), at most three quarters of the screen's height and 1100px wide, so the page still shows
 * around it. Escape, the ✕ or a click beside it closes it; the original opens in a new tab from there.
 */
export function ZoomableImage(props: { src: string; alt: string; className?: string }) {
  const labels = useContext(LabelsContext);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={props.alt ? `${labels.enlarge}: ${props.alt}` : labels.enlarge}
        className="block max-w-full cursor-zoom-in rounded-lg"
        onClick={() => setOpen(true)}
      >
        <img src={props.src} alt={props.alt} className={props.className} />
      </button>
      {open && <ImageLightbox src={props.src} alt={props.alt} onClose={() => setOpen(false)} />}
    </>
  );
}

function ImageLightbox(props: { src: string; alt: string; onClose(): void }) {
  const labels = useContext(LabelsContext);
  const { onClose } = props;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [onClose]);

  const iconButton =
    "inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 [&_svg]:size-5";
  // On the body, so no card or sticky bar of the page clips it.
  return createPortal(
    <div
      // A div rather than <dialog>: open state, focus and Escape are managed here.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="dialog"
      aria-modal="true"
      aria-label={props.alt || labels.enlarge}
      className="fixed inset-0 z-[60] grid animate-fade-in place-items-center bg-ink/85 p-4 sm:p-10"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={labels.close}
        className="absolute inset-0 cursor-zoom-out"
        onClick={onClose}
      />
      <img
        src={props.src}
        alt={props.alt}
        className="relative max-h-[75dvh] max-w-[min(85vw,1100px)] rounded-lg object-contain shadow-panel"
      />
      <div className="absolute end-3 top-3 flex gap-2">
        <a
          href={props.src}
          download={props.alt || true}
          aria-label={labels.download}
          title={labels.download}
          className={iconButton}
        >
          <Download />
        </a>
        <button
          type="button"
          aria-label={labels.copy}
          title={labels.copy}
          className={iconButton}
          onClick={() =>
            void copyImage(props.src).then(
              () => labels.onCopied?.(true),
              () => labels.onCopied?.(false),
            )
          }
        >
          <Copy />
        </button>
        <a
          href={props.src}
          target="_blank"
          rel="noreferrer"
          aria-label={labels.openOriginal}
          title={labels.openOriginal}
          className={iconButton}
        >
          <ExternalLink />
        </a>
        {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- the viewer takes the focus, as a dialog does. */}
        <button type="button" autoFocus aria-label={labels.close} className={cn(iconButton)} onClick={onClose}>
          <X />
        </button>
      </div>
      {props.alt && (
        <p className="absolute inset-x-0 bottom-3 truncate px-16 text-center text-sm text-white/80">{props.alt}</p>
      )}
    </div>,
    document.body,
  );
}
