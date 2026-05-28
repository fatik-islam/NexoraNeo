import Image from "next/image";
import {
  BRAND_WORDMARK_FOOTER_HEIGHT,
  BRAND_WORDMARK_FOOTER_SRC,
  BRAND_WORDMARK_FOOTER_WIDTH,
  BRAND_WORDMARK_HEIGHT,
  BRAND_WORDMARK_LIGHT_HEIGHT,
  BRAND_WORDMARK_LIGHT_SRC,
  BRAND_WORDMARK_LIGHT_WIDTH,
  BRAND_WORDMARK_SRC,
  BRAND_WORDMARK_WIDTH
} from "@/lib/brand";
import { cn } from "@/lib/utils";

export function BrandLogo({
  className,
  priority = false,
  alt = "NexoraNeo",
  variant = "light"
}: {
  className?: string;
  priority?: boolean;
  alt?: string;
  variant?: "light" | "dark" | "footer";
}) {
  const src =
    variant === "light"
      ? BRAND_WORDMARK_LIGHT_SRC
      : variant === "footer"
        ? BRAND_WORDMARK_FOOTER_SRC
        : BRAND_WORDMARK_SRC;
  const width =
    variant === "light"
      ? BRAND_WORDMARK_LIGHT_WIDTH
      : variant === "footer"
        ? BRAND_WORDMARK_FOOTER_WIDTH
        : BRAND_WORDMARK_WIDTH;
  const height =
    variant === "light"
      ? BRAND_WORDMARK_LIGHT_HEIGHT
      : variant === "footer"
        ? BRAND_WORDMARK_FOOTER_HEIGHT
        : BRAND_WORDMARK_HEIGHT;

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      priority={priority}
      className={cn("h-10 w-auto", className)}
    />
  );
}
