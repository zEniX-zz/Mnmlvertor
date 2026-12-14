import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  FileText,
  GripVertical,
  LoaderCircle,
  LockKeyhole,
  Moon,
  Plus,
  RectangleHorizontal,
  RectangleVertical,
  RotateCw,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  X,
} from "lucide-react";
import { Dialog } from "./components/Dialog";
import { UploadIllustration } from "./components/UploadIllustration";
import {
  createPdf,
  downloadPdf,
  formatBytes,
  readImageFile,
  type ImageFile,
  type PdfSettings,
} from "./lib/pdf";

type Theme = "light" | "dark";
type OpenDialog = "help" | "privacy" | "success" | null;
type PdfResult = { blob: Blob; name: string; pages: number };
const MAX_IMAGES = 30;
const MAX_FILE_SIZE = 20 * 1024 * 1024;

function PaperMark() {
  return (
    <svg
      width="31"
      height="31"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="currentColor" />
      <path d="M10 8H20V21H10V8Z" className="logo-back" strokeWidth="1.35" />
      <path d="M13 11H23V24H13V11Z" className="logo-front" strokeWidth="1.35" />
      <path
        d="M16 15H20M16 18H20M16 21H18"
        className="logo-line"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return localStorage.getItem("paper-theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });
  const [images, setImages] = useState<ImageFile[]>([]);
  const [settings, setSettings] = useState<PdfSettings>({
    pageSize: "a4",
    orientation: "portrait",
    margin: 10,
  });
  const [isReading, setIsReading] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [result, setResult] = useState<PdfResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const imagesRef = useRef<ImageFile[]>([]);
  const readingRef = useRef(false);
  const busy = isReading || isConverting;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#141413" : "#f8f8f6");
    try {
      localStorage.setItem("paper-theme", theme);
    } catch {
      /* Themes also work without local storage. */
    }
  }, [theme]);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => {
    const preventNavigation = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    window.addEventListener("dragover", preventNavigation);
    window.addEventListener("drop", preventNavigation);
    return () => {
      window.removeEventListener("dragover", preventNavigation);
      window.removeEventListener("drop", preventNavigation);
      imagesRef.current.forEach((image) => URL.revokeObjectURL(image.url));
    };
  }, []);

  const addImages = useCallback(
    async (incoming: FileList | File[]) => {
      if (readingRef.current || isConverting) return;
      const files = Array.from(incoming);
      if (!files.length) return;
      const available = MAX_IMAGES - imagesRef.current.length;
      const messages: string[] = [];
      if (files.length > available)
        messages.push(`You can add up to ${MAX_IMAGES} images at a time.`);
      readingRef.current = true;
      setIsReading(true);
      setError(null);
      const ready: ImageFile[] = [];
      try {
        for (const file of files.slice(0, Math.max(available, 0))) {
          const isSupported =
            ["image/jpeg", "image/png"].includes(file.type) ||
            (!file.type && /\.(jpe?g|png)$/i.test(file.name));
          if (!isSupported) {
            messages.push(`"${file.name}" isn't a JPG or PNG image.`);
            continue;
          }
          if (file.size > MAX_FILE_SIZE) {
            messages.push(`"${file.name}" is larger than 20 MB.`);
            continue;
          }
          try {
            ready.push(await readImageFile(file));
          } catch {
            messages.push(
              `We couldn't open "${file.name}". Try another image.`,
            );
          }
        }
        setImages((previous) => [...previous, ...ready]);
        if (messages.length) setError(messages.slice(0, 3).join(" "));
      } finally {
        readingRef.current = false;
        setIsReading(false);
      }
    },
    [isConverting],
  );

  const chooseImages = () => inputRef.current?.click();
  const removeImage = (id: string) => {
    const image = images.find((item) => item.id === id);
    if (image) URL.revokeObjectURL(image.url);
    setImages((previous) => previous.filter((item) => item.id !== id));
    setError(null);
  };
  const clearImages = () => {
    images.forEach((image) => URL.revokeObjectURL(image.url));
    setImages([]);
    setError(null);
    setResult(null);
  };
  const moveImage = (id: string, destination: number) => {
    setImages((previous) => {
      const from = previous.findIndex((image) => image.id === id);
      if (from === -1 || destination < 0 || destination >= previous.length)
        return previous;
      const next = [...previous];
      const [image] = next.splice(from, 1);
      next.splice(destination, 0, image);
      return next;
    });
  };
  const convert = async () => {
    if (!images.length || busy) return;
    setIsConverting(true);
    setProgress(0);
    setError(null);
    const name =
      images.length === 1
        ? `${images[0].file.name.replace(/\.[^.]+$/, "")}.pdf`
        : `paper-${images.length}-images.pdf`;
    try {
      const blob = await createPdf(images, settings, name, setProgress);
      setResult({ blob, name, pages: images.length });
      downloadPdf(blob, name);
      setDialog("success");
    } catch {
      setError(
        "Something interrupted your PDF. Your images are still here, so please try again.",
      );
    } finally {
      setIsConverting(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <header className="site-header">
          <div className="header-inner">
            <a href="#converter" className="brand" aria-label="paper. home">
              <PaperMark />
              <span>paper.</span>
            </a>
            <nav className="main-nav" aria-label="Main navigation">
              <a
                className="nav-link active"
                href="#converter"
                aria-current="page"
              >
                The converter
              </a>
              <button className="nav-link" onClick={() => setDialog("help")}>
                How it works
              </button>
            </nav>
            <div className="theme-switch" role="group" aria-label="Color theme">
              <button
                className={theme === "light" ? "selected" : ""}
                aria-label="Light theme"
                aria-pressed={theme === "light"}
                onClick={() => setTheme("light")}
                title="Light theme"
              >
                <Sun size={16} strokeWidth={1.7} />
              </button>
              <button
                className={theme === "dark" ? "selected" : ""}
                aria-label="Dark theme"
                aria-pressed={theme === "dark"}
                onClick={() => setTheme("dark")}
                title="Dark theme"
              >
                <Moon size={15} strokeWidth={1.7} />
              </button>
            </div>
          </div>
        </header>

        <main id="converter" className="main-content">
          <motion.section
            className="intro"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.2, 0.65, 0.3, 1] }}
          >
            <p className="eyebrow">
              <span className="eyebrow-dot" /> A LITTLE LESS PAPERWORK.
            </p>
            <h1>
              JPG to PDF. <em>Made simple.</em>
            </h1>
            <p className="intro-description">
              Your images, together in one beautiful PDF. Just a few clicks, and
              it's yours.
            </p>
          </motion.section>

          <AnimatePresence>
            {error && (
              <motion.div
                className="error-message"
                role="alert"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
              >
                <span>{error}</span>
                <button
                  className="icon-button"
                  aria-label="Dismiss error"
                  onClick={() => setError(null)}
                >
                  <X size={16} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.section
            className="workspace"
            aria-label="JPG to PDF converter"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.65,
              delay: 0.12,
              ease: [0.2, 0.65, 0.3, 1],
            }}
          >
            <div className="upload-panel">
              <div className="panel-heading">
                <h2>
                  Your images{" "}
                  <span className="image-count">
                    {images.length
                      ? String(images.length).padStart(2, "0")
                      : "00"}
                  </span>
                </h2>
                {images.length > 0 ? (
                  <div className="upload-actions">
                    <button
                      className="text-button clear-button"
                      onClick={clearImages}
                      disabled={busy}
                    >
                      Clear all
                    </button>
                    <span className="action-divider" />
                    <button
                      className="text-button add-button"
                      onClick={chooseImages}
                      disabled={busy || images.length >= MAX_IMAGES}
                    >
                      <Plus size={14} /> Add images
                    </button>
                  </div>
                ) : (
                  <span className="heading-note">
                    A fresh start, every time.
                  </span>
                )}
              </div>
              <input
                ref={inputRef}
                className="sr-only"
                tabIndex={-1}
                type="file"
                accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                multiple
                aria-label="Choose JPG or PNG images"
                disabled={busy}
                onChange={(event) => {
                  if (event.target.files) void addImages(event.target.files);
                  event.target.value = "";
                }}
              />
              <div
                className={`dropzone ${images.length ? "has-images" : ""} ${isDragOver ? "drag-over" : ""}`}
                aria-label="Image drop area"
                aria-busy={isReading}
                onDragOver={(event) => {
                  if (event.dataTransfer.types.includes("Files")) {
                    event.preventDefault();
                    setIsDragOver(true);
                  }
                }}
                onDragLeave={(event) => {
                  if (
                    !event.currentTarget.contains(event.relatedTarget as Node)
                  )
                    setIsDragOver(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setIsDragOver(false);
                  if (event.dataTransfer.files.length)
                    void addImages(event.dataTransfer.files);
                }}
              >
                {images.length === 0 ? (
                  <div className="empty-state">
                    <UploadIllustration />
                    <h3>
                      {isDragOver
                        ? "Right here. Let them go."
                        : "A little drag. A little drop."}
                    </h3>
                    <p>Drop your images here and let us do the rest.</p>
                    <button
                      className="primary-button choose-button"
                      onClick={chooseImages}
                      disabled={busy}
                    >
                      {isReading ? (
                        <LoaderCircle size={16} className="spinning" />
                      ) : (
                        <Plus size={17} strokeWidth={1.8} />
                      )}
                      {isReading ? "Opening images..." : "Choose images"}
                    </button>
                    <span className="file-requirements">
                      JPG, JPEG or PNG <span>&middot;</span> Up to 20 MB each
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="image-grid">
                      <AnimatePresence initial={false}>
                        {images.map((image, index) => (
                          <motion.div
                            className={`image-item ${draggedId === image.id ? "being-dragged" : ""}`}
                            key={image.id}
                            layout
                            initial={{ opacity: 0, scale: 0.94 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.94 }}
                            transition={{ duration: 0.2 }}
                          >
                            <article
                              draggable={!busy}
                              onDragStart={(event) => {
                                setDraggedId(image.id);
                                event.dataTransfer.effectAllowed = "move";
                                event.dataTransfer.setData(
                                  "application/x-paper-image",
                                  image.id,
                                );
                              }}
                              onDragEnd={() => setDraggedId(null)}
                              onDragOver={(event) => {
                                if (draggedId && draggedId !== image.id)
                                  event.preventDefault();
                              }}
                              onDrop={(event) => {
                                if (draggedId) {
                                  event.preventDefault();
                                  event.stopPropagation();
                                  moveImage(draggedId, index);
                                  setDraggedId(null);
                                }
                              }}
                            >
                              <div className="image-toolbar">
                                <span className="page-number">
                                  {String(index + 1).padStart(2, "0")}
                                </span>
                                <div>
                                  <button
                                    className="icon-button"
                                    disabled={busy}
                                    aria-label={`Rotate ${image.file.name}`}
                                    title="Rotate clockwise"
                                    onClick={() =>
                                      setImages((previous) =>
                                        previous.map((item) =>
                                          item.id === image.id
                                            ? {
                                                ...item,
                                                rotation:
                                                  (item.rotation + 90) % 360,
                                              }
                                            : item,
                                        ),
                                      )
                                    }
                                  >
                                    <RotateCw size={13} />
                                  </button>
                                  <button
                                    className="icon-button"
                                    disabled={busy}
                                    aria-label={`Remove ${image.file.name}`}
                                    title="Remove image"
                                    onClick={() => removeImage(image.id)}
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                              </div>
                              <div className="image-preview">
                                <img
                                  src={image.url}
                                  alt={image.file.name}
                                  draggable={false}
                                  style={{
                                    transform: `rotate(${image.rotation}deg)`,
                                    maxWidth:
                                      image.rotation % 180 ? "70%" : "100%",
                                    maxHeight:
                                      image.rotation % 180 ? "70%" : "100%",
                                  }}
                                />
                              </div>
                              <div className="image-details">
                                <span
                                  className="image-filename"
                                  title={image.file.name}
                                >
                                  {image.file.name}
                                </span>
                                <div className="image-meta">
                                  <span>{formatBytes(image.file.size)}</span>
                                  <div className="reorder-buttons">
                                    <button
                                      className="icon-button"
                                      disabled={busy || index === 0}
                                      aria-label={`Move ${image.file.name} earlier`}
                                      onClick={() =>
                                        moveImage(image.id, index - 1)
                                      }
                                      title="Move earlier"
                                    >
                                      <ArrowLeft size={12} />
                                    </button>
                                    <button
                                      className="icon-button"
                                      disabled={
                                        busy || index === images.length - 1
                                      }
                                      aria-label={`Move ${image.file.name} later`}
                                      onClick={() =>
                                        moveImage(image.id, index + 1)
                                      }
                                      title="Move later"
                                    >
                                      <ArrowRight size={12} />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </article>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                      {images.length < MAX_IMAGES && (
                        <button
                          className="add-image-tile"
                          onClick={chooseImages}
                          disabled={busy}
                        >
                          <Plus size={22} strokeWidth={1.2} />
                          <span>
                            {isReading ? "Opening images..." : "Add images"}
                          </span>
                        </button>
                      )}
                    </div>
                    {isDragOver && (
                      <div className="drop-overlay">
                        <Plus size={28} />
                        <span>Drop to add your images</span>
                      </div>
                    )}
                  </>
                )}
              </div>
              <div className="upload-footnote">
                <span>
                  <LockKeyhole size={12} strokeWidth={1.6} /> Your files stay on
                  your device. Always.
                </span>
                {images.length > 0 && (
                  <span className="reorder-hint">
                    <GripVertical size={12} /> Drag to reorder
                  </span>
                )}
              </div>
            </div>

            <aside className="settings-panel" aria-label="PDF settings">
              <div className="panel-heading settings-heading">
                <h2>PDF settings</h2>
                <SlidersHorizontal size={15} strokeWidth={1.5} />
              </div>
              <fieldset className="settings-fields" disabled={busy}>
                <legend className="sr-only">Customize your PDF</legend>
                <div className="setting-field">
                  <label htmlFor="page-size">Page size</label>
                  <div className="select-wrap">
                    <select
                      id="page-size"
                      value={settings.pageSize}
                      onChange={(event) =>
                        setSettings((previous) => ({
                          ...previous,
                          pageSize: event.target
                            .value as PdfSettings["pageSize"],
                        }))
                      }
                    >
                      <option value="a4">A4 (210 &times; 297 mm)</option>
                      <option value="letter">
                        US Letter (8.5 &times; 11 in)
                      </option>
                      <option value="image">Fit to image</option>
                    </select>
                    <ChevronDown size={14} aria-hidden="true" />
                  </div>
                </div>
                <div className="setting-field">
                  <div className="setting-label">
                    <span id="orientation-label">Orientation</span>
                    {settings.pageSize === "image" && (
                      <span className="setting-value">Automatic</span>
                    )}
                  </div>
                  <div
                    className="segmented-control orientation-control"
                    role="group"
                    aria-labelledby="orientation-label"
                  >
                    <button
                      type="button"
                      disabled={settings.pageSize === "image"}
                      className={
                        settings.orientation === "portrait" ? "selected" : ""
                      }
                      aria-pressed={settings.orientation === "portrait"}
                      onClick={() =>
                        setSettings((previous) => ({
                          ...previous,
                          orientation: "portrait",
                        }))
                      }
                    >
                      <RectangleVertical size={15} strokeWidth={1.5} />
                      Portrait
                    </button>
                    <button
                      type="button"
                      disabled={settings.pageSize === "image"}
                      className={
                        settings.orientation === "landscape" ? "selected" : ""
                      }
                      aria-pressed={settings.orientation === "landscape"}
                      onClick={() =>
                        setSettings((previous) => ({
                          ...previous,
                          orientation: "landscape",
                        }))
                      }
                    >
                      <RectangleHorizontal size={15} strokeWidth={1.5} />
                      Landscape
                    </button>
                  </div>
                </div>
                <div className="setting-field margin-field">
                  <div className="setting-label">
                    <span id="margin-label">Page margin</span>
                    <span className="setting-value">{settings.margin} mm</span>
                  </div>
                  <div
                    className="segmented-control margin-control"
                    role="group"
                    aria-labelledby="margin-label"
                  >
                    {(
                      [
                        { label: "None", value: 0 },
                        { label: "Small", value: 10 },
                        { label: "Large", value: 20 },
                      ] as const
                    ).map((margin) => (
                      <button
                        key={margin.value}
                        type="button"
                        className={
                          settings.margin === margin.value ? "selected" : ""
                        }
                        aria-pressed={settings.margin === margin.value}
                        onClick={() =>
                          setSettings((previous) => ({
                            ...previous,
                            margin: margin.value,
                          }))
                        }
                      >
                        {margin.label}
                      </button>
                    ))}
                  </div>
                </div>
              </fieldset>
              <button
                className="primary-button convert-button"
                onClick={() => void convert()}
                disabled={!images.length || busy}
              >
                {isConverting ? (
                  <>
                    <LoaderCircle size={16} className="spinning" />
                    Creating PDF
                    <span className="conversion-progress">{progress}%</span>
                  </>
                ) : (
                  <>
                    Convert to PDF
                    <ArrowRight size={17} strokeWidth={1.7} />
                  </>
                )}
              </button>
              <p className="convert-note" aria-live="polite">
                {isConverting
                  ? "Putting the finishing touches on."
                  : images.length
                    ? `${images.length} image${images.length === 1 ? "" : "s"}. One lovely PDF.`
                    : "Your PDF is one upload away."}
              </p>
            </aside>
          </motion.section>

          <motion.div
            className="under-workspace"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.45 }}
          >
            <ShieldCheck size={14} strokeWidth={1.5} />
            <p>
              Private by design. Free by default.{" "}
              <span>That's the paper. way.</span>
            </p>
          </motion.div>
        </main>

        <footer className="site-footer">
          <div className="footer-brand">
            <span className="footer-wordmark">paper.</span>
            <span>Small tools. A little more breathing room.</span>
          </div>
          <div className="footer-links">
            <span>No sign-ups. No watermarks.</span>
            <span className="footer-dot">&middot;</span>
            <button onClick={() => setDialog("privacy")}>Your privacy</button>
            <ArrowRight size={13} strokeWidth={1.5} />
          </div>
        </footer>

        <AnimatePresence>
          {dialog && (
            <Dialog
              title={
                dialog === "help"
                  ? "A few clicks. A fresh PDF."
                  : dialog === "privacy"
                    ? "Your files are your business."
                    : "Your PDF is ready."
              }
              onClose={() => setDialog(null)}
            >
              {dialog === "help" && (
                <>
                  <p className="dialog-eyebrow">THE SHORT VERSION</p>
                  <h2 id="dialog-title">
                    A few clicks.
                    <br />
                    <em>A fresh PDF.</em>
                  </h2>
                  <p className="dialog-description">
                    One small tool. Three simple steps.
                  </p>
                  <ol className="how-steps">
                    <li>
                      <span>01</span>
                      <div>
                        <h3>Bring your images.</h3>
                        <p>
                          Choose or drop up to 30 JPG or PNG images, up to 20 MB
                          each.
                        </p>
                      </div>
                    </li>
                    <li>
                      <span>02</span>
                      <div>
                        <h3>Make it yours.</h3>
                        <p>
                          Drag to reorder, rotate a page, and pick your page
                          size, orientation, and margins.
                        </p>
                      </div>
                    </li>
                    <li>
                      <span>03</span>
                      <div>
                        <h3>Meet your PDF.</h3>
                        <p>
                          Hit convert. Your images become one PDF, downloaded
                          straight to your device.
                        </p>
                      </div>
                    </li>
                  </ol>
                  <button
                    className="primary-button dialog-primary"
                    onClick={() => setDialog(null)}
                  >
                    Let's make a PDF
                    <ArrowRight size={16} />
                  </button>
                </>
              )}
              {dialog === "privacy" && (
                <>
                  <div className="dialog-symbol">
                    <LockKeyhole size={25} strokeWidth={1.3} />
                  </div>
                  <p className="dialog-eyebrow">PRIVATE. NOT JUST A PROMISE.</p>
                  <h2 id="dialog-title">
                    Your files are
                    <br />
                    <em>your business.</em>
                  </h2>
                  <p className="dialog-description">
                    And we'd like to keep it that way.
                  </p>
                  <div className="privacy-copy">
                    <p>
                      Everything happens right here in your browser. Your images
                      are never uploaded to a server, and your PDF is created
                      entirely on your device.
                    </p>
                    <p>
                      There are no accounts, no file storage, and no watermarks.
                      Close the tab, and your images are gone.
                    </p>
                    <p>
                      We only remember your light or dark theme preference,
                      using local storage on your device.
                    </p>
                  </div>
                  <button
                    className="primary-button dialog-primary"
                    onClick={() => setDialog(null)}
                  >
                    Back to the good stuff
                    <ArrowRight size={16} />
                  </button>
                </>
              )}
              {dialog === "success" && result && (
                <>
                  <div className="dialog-symbol success-symbol">
                    <Check size={27} strokeWidth={1.5} />
                  </div>
                  <p className="dialog-eyebrow">ALL WRAPPED UP.</p>
                  <h2 id="dialog-title">
                    Your PDF.
                    <br />
                    <em>Ready for anything.</em>
                  </h2>
                  <p className="dialog-description">
                    Your download should start automatically.
                  </p>
                  <div className="download-file">
                    <FileText size={30} strokeWidth={1.2} />
                    <div>
                      <strong>{result.name}</strong>
                      <span>
                        {result.pages} page{result.pages === 1 ? "" : "s"}{" "}
                        <span>&middot;</span> {formatBytes(result.blob.size)}
                      </span>
                    </div>
                    <span className="download-check">
                      <Check size={16} />
                    </span>
                  </div>
                  <button
                    className="primary-button dialog-primary"
                    onClick={() => downloadPdf(result.blob, result.name)}
                  >
                    Download again
                    <ArrowDownToLine size={17} />
                  </button>
                  <button
                    className="back-button"
                    onClick={() => setDialog(null)}
                  >
                    <ArrowLeft size={14} /> Back to your images
                  </button>
                </>
              )}
            </Dialog>
          )}
        </AnimatePresence>
        <div className="sr-only" role="status" aria-live="polite">
          {isReading
            ? "Opening your images."
            : `${images.length} images selected.`}
        </div>
      </div>
    </MotionConfig>
  );
}
