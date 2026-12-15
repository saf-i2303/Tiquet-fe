import { Disc, Mic, Music, Radio, Sparkles, Tent } from "lucide-react";
import type { ComponentType } from "react";
import type { EventCategory } from "@/types/event";

const icons: Record<EventCategory, ComponentType<{ className?: string; strokeWidth?: number }>> = {
  konser: Music,
  festival: Tent,
  "jazz-akustik": Mic,
  "indie-rock": Radio,
  "edm-dj": Disc,
  showcase: Sparkles,
};

export function CategoryIcon({
  category,
  className,
  strokeWidth = 1.75,
}: {
  category: string;
  className?: string;
  strokeWidth?: number;
}) {
  const Icon = icons[category as EventCategory] ?? Music;
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden />;
}
