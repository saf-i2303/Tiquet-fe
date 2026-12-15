"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const DETAIL_TABS = [
  { id: "deskripsi", label: "Deskripsi" },
  { id: "tiket", label: "Tiket" },
  { id: "syarat-ketentuan", label: "Syarat dan Ketentuan" },
  { id: "ulasan", label: "Ulasan" },
] as const;

type TabId = (typeof DETAIL_TABS)[number]["id"];

export function EventDetailTabs() {
  const [activeId, setActiveId] = useState<TabId>("deskripsi");

  useEffect(() => {
    const elements = DETAIL_TABS.map((tab) => document.getElementById(tab.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveId(visible[0].target.id as TabId);
        }
      },
      {
        rootMargin: "-140px 0px -55% 0px",
        threshold: 0,
      },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  function handleTabClick(id: TabId) {
    setActiveId(id);
    const target = document.getElementById(id);
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <nav
      aria-label="Navigasi detail event"
      className="sticky top-[68px] z-20 mt-4 -mx-4 border-b border-line bg-white/95 px-4 backdrop-blur-md sm:mx-0 sm:rounded-t-xl sm:px-2"
    >
      <div className="flex items-center gap-6 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {DETAIL_TABS.map((tab) => {
          const isActive = activeId === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabClick(tab.id)}
              aria-current={isActive ? "true" : undefined}
              className={cn(
                "relative shrink-0 cursor-pointer py-3.5 text-sm font-semibold transition-colors",
                isActive ? "text-navy-900" : "text-muted hover:text-navy-700",
              )}
            >
              {tab.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-gold-500"
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
