
import type { HTMLAttributes } from "react";

interface ContainerProps extends HTMLAttributes<HTMLDivElement> {
  as?: "div" | "section" | "main" | "article";
}

export default function Container({
  as: Tag = "div",
  children,
  className = "",
  ...props
}: ContainerProps) {
  return (
    <Tag className={`container ${className}`} {...props}>
      {children}
    </Tag>
  );
}
