import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export default function BrandMark({
  label = "LulusCPNS",
  dark = false,
  size = "md",
  className,
}: {
  label?: string;
  dark?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#2563EB] to-[#4F46E5] text-white shadow-xs",
          size === "sm" ? "size-7" : "size-8"
        )}
      >
        <Sparkles className={size === "sm" ? "size-3.5" : "size-4"} aria-hidden />
      </span>
      <span
        className={cn(
          "font-semibold tracking-tight",
          size === "sm" ? "text-base" : "text-[17px]",
          dark ? "text-white" : "text-foreground"
        )}
      >
        {label}
      </span>
    </span>
  );
}
