
import type { HTMLAttributes } from "react";

interface SectionHeadingProps
  extends HTMLAttributes<HTMLDivElement> {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
}

export default function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  className = "",
  ...props
}: SectionHeadingProps) {
  return (
    <div
      className={`section-heading section-heading--${align} ${className}`}
      {...props}
    >
      {eyebrow && (
        <span className="section-heading__eyebrow">
          {eyebrow}
        </span>
      )}

      <h2>{title}</h2>

      {description && <p>{description}</p>}
    </div>
  );
}
