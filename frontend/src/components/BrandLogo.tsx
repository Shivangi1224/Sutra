interface BrandLogoProps {
  variant?: "lockup" | "mark";
  className?: string;
  height?: number;
}

/**
 * Renders the exact vector mark or lockup extracted from brand/Sutra-Logo.pdf.
 * Clear space around the mark equals the ring diameter at the bottom of the S.
 */
export function BrandLogo({
  variant = "lockup",
  className = "",
  height = 32,
}: BrandLogoProps) {
  const src =
    variant === "mark" ? "/brand/sutra-mark.svg" : "/brand/sutra-lockup.svg";
  const ringPadding = Math.max(4, Math.round(height * 0.16));

  return (
    <span
      className={`inline-flex items-center shrink-0 select-none ${className}`}
      style={{ padding: `${ringPadding}px` }}
    >
      <img
        src={src}
        alt="Sutra"
        style={{ height: `${height}px`, width: "auto" }}
        className="block object-contain"
        draggable={false}
      />
    </span>
  );
}
