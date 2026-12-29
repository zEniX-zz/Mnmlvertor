import { expect, test, type Page, type Download } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function makeImage(page: Page, name: string, width = 640, height = 480) {
  const mimeType = name.endsWith(".png") ? "image/png" : "image/jpeg";
  const data = await page.evaluate(
    ({ width, height, mimeType }) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#deded9";
      context.fillRect(0, 0, width, height);
      context.fillStyle = "#252524";
      context.font = "48px sans-serif";
      context.fillText(`${width} x ${height}`, 30, 80);
      return canvas.toDataURL(mimeType).split(",")[1];
    },
    { width, height, mimeType },
  );
  return { name, mimeType, buffer: Buffer.from(data, "base64") };
}

async function inspectPdf(download: Download) {
  expect(await download.failure()).toBeNull();
  const path = await download.path();
  const contents = (await readFile(path!)).toString("latin1");
  expect(contents.startsWith("%PDF-")).toBeTruthy();
  const pageCount = [...contents.matchAll(/\/Type\s*\/Page\b/g)].length;
  const dimensions = [
    ...contents.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g),
  ].map((match) => [Number(match[1]), Number(match[2])]);
  return { pageCount, dimensions, contents };
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("light and dark themes persist and help dialogs work with the keyboard", async ({
  page,
}) => {
  await expect(
    page.getByRole("button", { name: "Convert to PDF", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Dark theme", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Light theme", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "How it works", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Bring your images." }),
  ).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Close dialog" }),
  ).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(
    page.getByRole("button", { name: "Let's make a PDF" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "How it works", exact: true }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Your privacy" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "never uploaded to a server",
  );
});

test("images can be reordered, rotated, converted, and downloaded again", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") requests.push(request.url());
  });
  const first = await makeImage(page, "landscape.jpg");
  const second = await makeImage(page, "portrait.png", 480, 640);
  await page
    .getByLabel("Choose JPG or PNG images")
    .setInputFiles([first, second]);
  await expect(page.locator(".image-item")).toHaveCount(2);
  await expect(
    page.getByRole("button", { name: "Convert to PDF", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Move portrait.png earlier" }).click();
  await expect(page.locator(".image-filename").first()).toHaveText(
    "portrait.png",
  );
  await page.getByRole("button", { name: "Rotate portrait.png" }).click();
  await expect(
    page.getByRole("img", { name: "portrait.png", exact: true }),
  ).toHaveAttribute("style", /rotate\(90deg\)/);
  await page.getByRole("button", { name: "Landscape", exact: true }).click();
  await page.getByRole("button", { name: "Large", exact: true }).click();
  await expect(page.getByText("20 mm", { exact: true })).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Convert to PDF", exact: true })
    .click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("paper-2-images.pdf");
  const pdf = await inspectPdf(download);
  expect(pdf.pageCount).toBe(2);
  expect(pdf.dimensions).toHaveLength(2);
  for (const [width, height] of pdf.dimensions) {
    expect(width).toBeCloseTo(841.89, 1);
    expect(height).toBeCloseTo(595.28, 1);
  }
  await expect(page.getByRole("dialog")).toBeVisible();
  const againPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download again" }).click();
  expect((await againPromise).suggestedFilename()).toBe("paper-2-images.pdf");
  await page.getByRole("button", { name: "Back to your images" }).click();
  await page.getByRole("button", { name: "Remove portrait.png" }).click();
  await expect(page.locator(".image-item")).toHaveCount(1);
  await page.getByRole("button", { name: "Clear all", exact: true }).click();
  await expect(page.locator(".image-item")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Choose images", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
  expect(requests).toEqual([]);
});

test("fit-to-image respects natural dimensions and rotation", async ({
  page,
}) => {
  await page
    .getByLabel("Choose JPG or PNG images")
    .setInputFiles(await makeImage(page, "photo.jpg", 800, 600));
  await page.getByLabel("Page size", { exact: true }).selectOption("image");
  await expect(
    page.getByRole("button", { name: "Portrait", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Landscape", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "None", exact: true }).click();
  await page.getByRole("button", { name: "Rotate photo.jpg" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Convert to PDF", exact: true })
    .click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("photo.pdf");
  const pdf = await inspectPdf(download);
  expect(pdf.pageCount).toBe(1);
  expect(pdf.dimensions[0][0]).toBeCloseTo(450, 1);
  expect(pdf.dimensions[0][1]).toBeCloseTo(600, 1);
});

test("US Letter exports with the expected page size", async ({ page }) => {
  await page
    .getByLabel("Choose JPG or PNG images")
    .setInputFiles(await makeImage(page, "letter.jpg"));
  await page.getByLabel("Page size", { exact: true }).selectOption("letter");
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Convert to PDF", exact: true })
    .click();
  const pdf = await inspectPdf(await downloadPromise);
  expect(pdf.dimensions[0][0]).toBeCloseTo(612, 1);
  expect(pdf.dimensions[0][1]).toBeCloseTo(792, 1);
});

test("invalid and damaged files are rejected without losing valid images", async ({
  page,
}) => {
  const image = await makeImage(page, "keep-me.jpg");
  await page
    .getByLabel("Choose JPG or PNG images")
    .setInputFiles([
      image,
      {
        name: "notes.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("Not an image"),
      },
      {
        name: "broken.jpg",
        mimeType: "image/jpeg",
        buffer: Buffer.from("Invalid JPEG"),
      },
    ]);
  await expect(page.locator(".image-item")).toHaveCount(1);
  await expect(page.getByRole("alert")).toContainText("isn't a JPG or PNG");
  await expect(page.getByRole("alert")).toContainText("couldn't open");
  await page.getByRole("button", { name: "Dismiss error" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("external drag and drop accepts images", async ({ page }) => {
  const image = await makeImage(page, "dropped.jpg");
  const dataTransfer = await page.evaluateHandle(
    ({ name, type, bytes }) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(bytes)], name, { type }));
      return transfer;
    },
    { name: image.name, type: image.mimeType, bytes: [...image.buffer] },
  );
  await page.locator(".dropzone").dispatchEvent("dragover", { dataTransfer });
  await expect(page.getByText("Right here. Let them go.")).toBeVisible();
  await page.locator(".dropzone").dispatchEvent("drop", { dataTransfer });
  await expect(page.locator(".image-filename")).toHaveText("dropped.jpg");
});

test("mobile layouts have no horizontal overflow in either theme", async ({
  page,
}) => {
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    for (const theme of ["Dark theme", "Light theme"]) {
      await page.getByRole("button", { name: theme, exact: true }).click();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
      await expect(
        page.getByRole("button", { name: "Choose images", exact: true }),
      ).toBeVisible();
    }
  }
});
