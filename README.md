<div align="center">
  <h1>Mnmlvertor</h1>
  <p><strong>paper. — JPG to PDF, made simple.</strong></p>
  <p>Bring your images together in one clean PDF. Arrange them, make a few page choices, and download the result — right from your browser.</p>
  <p>
    <a href="https://github.com/zEniX-zz/Mnmlvertor">GitHub Repository</a>
  </p>
</div>

---

## Overview

Mnmlvertor is a lightweight, browser-based image-to-PDF converter. It turns JPG, JPEG, and PNG images into a single PDF while giving you control over page order, rotation, page size, orientation, and margins.

The interface is presented as **paper.** and is designed around a simple workflow: add images, arrange and configure them, then convert and download.

## Features

- **Multiple images:** Add up to 30 JPG, JPEG, or PNG images in one session.
- **Drag and drop:** Drop images into the upload area or choose them from your device.
- **File validation:** Supports images up to 20 MB each and reports unsupported or unreadable files.
- **Arrange pages:** Drag images to reorder them, or use the move controls.
- **Rotate images:** Rotate individual images in 90-degree steps.
- **Page size options:** Choose A4, US Letter, or Fit to image.
- **Page orientation:** Choose portrait or landscape for fixed page sizes.
- **Margin controls:** Choose no margin, 10 mm, or 20 mm.
- **Conversion progress:** See progress while the PDF is being created.
- **Download again:** Re-download the generated PDF without repeating the conversion.
- **Light and dark themes:** Switch themes; your preference is remembered in your browser.
- **Responsive and keyboard-aware dialogs:** Includes accessible dialog controls and respects reduced-motion preferences.

## Privacy

Image selection, image processing, PDF generation, and downloading happen in the browser. The selected images and generated PDF are not uploaded to an application server. The app does not require an account and does not add watermarks.

The light/dark theme preference is stored locally in your browser. The page loads its DM Sans and Instrument Serif fonts from Google Fonts.

## Tech Stack

- **React 19** — user interface
- **TypeScript** — application types
- **Vite** — development server and production build
- **Tailwind CSS 4** — utility styling
- **jsPDF** — PDF generation
- **Framer Motion** — interface transitions
- **Lucide React** — icons
- **Playwright** — browser-level tests

## Getting Started

### Prerequisites

Install [Node.js](https://nodejs.org/) and npm.

### 1. Clone the repository

```bash
git clone https://github.com/zEniX-zz/Mnmlvertor.git
cd Mnmlvertor
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Start the development server

```bash
npm run dev
```

Open the local URL printed by Vite in your terminal (usually `http://localhost:5173`).

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local Vite development server. |
| `npm run build` | Create the production build. |
| `npm run preview` | Preview the production build locally. |

## Run Tests

The project includes Playwright end-to-end tests.

Install the Playwright browser once:

```bash
npx playwright install chromium
```

Run the test suite:

```bash
npx playwright test
```

The Playwright configuration starts the Vite development server automatically when needed.

## How It Works

1. Add JPG, JPEG, or PNG images using the file picker or drag-and-drop area.
2. Arrange the images in the order you want them to appear in the PDF.
3. Rotate individual images and choose page size, orientation, and margins.
4. Select **Convert to PDF**.
5. The generated PDF downloads to your device. You can also download it again from the completion dialog.

## Project Structure

```text
Mnmlvertor/
├── public/                 # Static assets
├── src/
│   ├── components/         # UI components and illustrations
│   ├── lib/                # Image handling and PDF generation
│   ├── utils/              # Shared utilities
│   ├── App.tsx             # Main application
│   ├── index.css           # Application styles and themes
│   └── main.tsx            # React entry point
├── tests/                  # Playwright end-to-end tests
├── index.html
├── package.json
├── playwright.config.ts
├── tsconfig.json
└── vite.config.ts
```

## Repository

[https://github.com/zEniX-zz/Mnmlvertor](https://github.com/zEniX-zz/Mnmlvertor)

---

<div align="center">
  <sub>Made for simple, private, no-fuss image-to-PDF conversion.</sub>
</div>
