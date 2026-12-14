export type ImageFile = {
  id: string;
  file: File;
  url: string;
  width: number;
  height: number;
  rotation: number;
};

export type PdfSettings = {
  pageSize: "a4" | "letter" | "image";
  orientation: "portrait" | "landscape";
  margin: 0 | 10 | 20;
};

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This image could not be decoded."));
    image.src = url;
  });
}

export async function readImageFile(file: File): Promise<ImageFile> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    if (
      !image.naturalWidth ||
      !image.naturalHeight ||
      image.naturalWidth * image.naturalHeight > 120_000_000
    )
      throw new Error("Image dimensions are unsupported.");
    return {
      id:
        globalThis.crypto?.randomUUID?.() ??
        `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
      url,
      width: image.naturalWidth,
      height: image.naturalHeight,
      rotation: 0,
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function pageDimensions(
  image: ImageFile,
  settings: PdfSettings,
): [number, number] {
  if (settings.pageSize === "image") {
    const turned = image.rotation % 180 !== 0;
    const width = turned ? image.height : image.width;
    const height = turned ? image.width : image.height;
    const toMm = Math.min(25.4 / 96, 2000 / Math.max(width, height));
    return [
      Math.max(1, width * toMm) + settings.margin * 2,
      Math.max(1, height * toMm) + settings.margin * 2,
    ];
  }
  const dimensions: [number, number] =
    settings.pageSize === "a4" ? [210, 297] : [215.9, 279.4];
  return settings.orientation === "landscape"
    ? [dimensions[1], dimensions[0]]
    : dimensions;
}

export async function createPdf(
  images: ImageFile[],
  settings: PdfSettings,
  name: string,
  onProgress: (progress: number) => void,
): Promise<Blob> {
  if (!images.length) throw new Error("Add at least one image.");
  const { jsPDF } = await import("jspdf");
  const [firstWidth, firstHeight] = pageDimensions(images[0], settings);
  const pdf = new jsPDF({
    unit: "mm",
    format: [firstWidth, firstHeight],
    orientation: firstWidth > firstHeight ? "landscape" : "portrait",
    compress: true,
    putOnlyUsedFonts: true,
  });
  pdf.setProperties({
    title: name.replace(/\.pdf$/i, "").slice(0, 160),
    creator: "paper. - JPG to PDF",
  });

  for (let index = 0; index < images.length; index++) {
    // Yield between pages so the progress indicator remains responsive.
    await new Promise((resolve) => setTimeout(resolve, 0));
    const item = images[index];
    const image = await loadImage(item.url);
    const turned = item.rotation % 180 !== 0;
    const width = turned ? item.height : item.width;
    const height = turned ? item.width : item.height;
    const scale = Math.min(1, 3600 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate((item.rotation * Math.PI) / 180);
    context.drawImage(
      image,
      (-item.width * scale) / 2,
      (-item.height * scale) / 2,
      item.width * scale,
      item.height * scale,
    );

    const [pageWidth, pageHeight] = pageDimensions(item, settings);
    if (index > 0)
      pdf.addPage(
        [pageWidth, pageHeight],
        pageWidth > pageHeight ? "landscape" : "portrait",
      );
    const margin = Math.min(
      settings.margin,
      (pageWidth - 0.1) / 2,
      (pageHeight - 0.1) / 2,
    );
    const fit = Math.min(
      (pageWidth - 2 * margin) / width,
      (pageHeight - 2 * margin) / height,
    );
    const drawWidth = width * fit;
    const drawHeight = height * fit;
    pdf.addImage(
      canvas.toDataURL("image/jpeg", 0.94),
      "JPEG",
      (pageWidth - drawWidth) / 2,
      (pageHeight - drawHeight) / 2,
      drawWidth,
      drawHeight,
      undefined,
      "FAST",
    );
    canvas.width = 0;
    canvas.height = 0;
    onProgress(Math.round(((index + 1) / images.length) * 100));
  }
  return pdf.output("blob");
}

export function downloadPdf(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.replace(/[\\/:*?"<>|]/g, "-");
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
