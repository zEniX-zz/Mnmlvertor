export function UploadIllustration() {
  return (
    <div className="upload-illustration" aria-hidden="true">
      <svg className="illustration-orbit" viewBox="0 0 230 104" fill="none">
        <ellipse
          cx="115"
          cy="56"
          rx="106"
          ry="37"
          stroke="currentColor"
          strokeDasharray="2 5"
        />
      </svg>
      <div className="illustration-image">
        <svg viewBox="0 0 52 39" fill="none">
          <rect
            x="1"
            y="1"
            width="50"
            height="37"
            rx="3"
            stroke="currentColor"
            strokeWidth="1.3"
          />
          <circle
            cx="37"
            cy="11"
            r="4"
            stroke="currentColor"
            strokeWidth="1.3"
          />
          <path
            d="M2 30L16 16L30 30M25 25L33 18L51 35"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </svg>
        <span>JPG</span>
      </div>
      <svg
        className="illustration-arrow"
        width="29"
        height="14"
        viewBox="0 0 29 14"
        fill="none"
      >
        <path
          d="M1 7H27M21 1L27 7L21 13"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="illustration-pdf">
        <svg
          className="pdf-fold"
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
        >
          <path d="M1 1V19H19" stroke="currentColor" strokeWidth="1.1" />
        </svg>
        <span>PDF</span>
        <i />
        <i />
        <i />
      </div>
      <svg
        className="illustration-spark"
        width="13"
        height="13"
        viewBox="0 0 13 13"
        fill="none"
      >
        <path
          d="M6.5 1V12M1 6.5H12M2.6 2.6L10.4 10.4M2.6 10.4L10.4 2.6"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
