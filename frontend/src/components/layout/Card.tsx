
import type { HTMLAttributes } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "ivory" | "forest";
}

export default function Card({
  children,
  variant = "default",
  className = "",
  ...props
}: CardProps) {
  return (
    <div
      className={`content-card content-card--${variant} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
