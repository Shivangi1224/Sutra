import type { ReactNode } from "react";

export type SemanticTone =
  | "holding"
  | "sighted"
  | "locked"
  | "conflict"
  | "guest"
  | "neutral";

const TONE_CLASSES: Record<SemanticTone, string> = {
  holding:
    "bg-holding-surface text-holding border-holding-border",
  sighted:
    "bg-sighted-surface text-sighted border-sighted-border",
  locked:
    "bg-locked-surface text-locked border-locked-border",
  conflict:
    "bg-conflict-surface text-conflict border-conflict-border",
  guest:
    "bg-guest-surface text-guest border-guest-border",
  neutral:
    "bg-surface-elevated text-ink-secondary border-border",
};

interface StatusPillProps {
  tone: SemanticTone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function StatusPill({
  tone,
  icon,
  children,
  className = "",
}: StatusPillProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5 ${TONE_CLASSES[tone]} ${className}`}
    >
      {icon ? (
        <span aria-hidden="true" className="inline-flex shrink-0 items-center">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </span>
  );
}
