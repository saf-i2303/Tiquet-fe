import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({
  className,
  tone = "dark",
  showTagline = false,
}: {
  className?: string;
  tone?: "dark" | "light";
  showTagline?: boolean;
}) {
  return (
    <Link
      href="/"
      className={cn(
        "relative z-10 inline-flex items-center gap-2.5 transition",
        tone === "light"
          ? "text-white hover:text-gold-300"
          : "text-navy-900 hover:text-gold-600",
        className,
      )}
    >
      <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-line/80 shadow-xs">
        <Image
          src="/images/tiquet-logo.jpg"
          alt="Logo TIQUET"
          width={36}
          height={36}
          priority
          className="h-full w-full object-contain p-0.5"
        />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-base font-extrabold tracking-[0.08em] uppercase">
          TIQUET
        </span>
        {showTagline && (
          <span
            className={cn(
              "mt-1 text-[10px] font-medium uppercase tracking-widest",
              tone === "light" ? "text-gold-100/70" : "text-muted",
            )}
          >
            Event marketplace
          </span>
        )}
      </span>
    </Link>
  );
}
