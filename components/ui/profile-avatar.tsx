"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";

type ProfileAvatarProps = {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
  imageClassName?: string;
};

const sizes = {
  sm: "h-14 w-14 text-lg",
  md: "h-16 w-16 text-xl",
  lg: "h-20 w-20 text-2xl"
} as const;

export function ProfileAvatar({ name, src, size = "md", className, imageClassName }: ProfileAvatarProps) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [src]);

  const initials = useMemo(
    () => name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
    [name]
  );
  const showImage = !!src && !imageFailed;

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-secondary/40 bg-secondary/15 font-semibold text-secondary",
        sizes[size],
        className
      )}
      aria-label={name}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={name}
          className={cn("h-full w-full object-cover", imageClassName)}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}
