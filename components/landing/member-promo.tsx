"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Copy, Lock, Tag } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { usePreferences } from "@/components/providers/preferences-provider";
import { ButtonLink } from "@/components/ui/button-link";
import { SectionContainer } from "@/components/ui/section-container";
import { formatRupiah } from "@/lib/utils";
import type { PublicVoucherItem } from "@/services/voucherServices";

function maskPromoCode(code: string): string {
  if (code.length <= 3) return "••••";
  return `${code.slice(0, 3)}${"•".repeat(Math.min(5, code.length - 3))}`;
}

export function LandingMemberPromo({ vouchers }: { vouchers: PublicVoucherItem[] }) {
  const { user } = useAuth();
  const { locale } = usePreferences();
  const isEn = locale === "en";
  const isLoggedIn = Boolean(user);
  const [copiedId, setCopiedId] = useState("");

  const highlights = vouchers.slice(0, 4);

  async function handleCopy(item: PublicVoucherItem) {
    try {
      await navigator.clipboard.writeText(item.code);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(""), 2200);
    } catch {
      setCopiedId("");
    }
  }

  return (
    <section
      id="promo-member"
      className="scroll-mt-20 bg-white py-14 dark:bg-navy-950 lg:py-20"
    >
      <SectionContainer spacing="py-0">
        <div className="relative overflow-hidden rounded-3xl border border-line bg-navy-900 px-6 py-12 text-white shadow-2xl shadow-navy-900/15 dark:border-white/10 sm:px-10 lg:px-14 lg:py-16">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-gold-500/20 blur-[110px]" />
            <div className="absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-sky-500/15 blur-[110px]" />
          </div>

          {/* Header + Dominant CTA */}
          <div className="relative mx-auto max-w-3xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-300">
              {isEn ? "Exclusive Member Pricing" : "Promo Harga Lebih Hemat"}
            </p>
            <h2 className="type-section mt-3 text-white lg:text-5xl">
              {isEn ? (
                <>
                  Unlock cheaper tickets{" "}
                  <span className="text-gold-300">when you sign in</span>
                </>
              ) : (
                <>
                  Dapatkan harga tiket lebih murah{" "}
                  <span className="text-gold-300">khusus member login</span>
                </>
              )}
            </h2>
            <p className="body-copy-lg mx-auto mt-3.5 max-w-xl text-white/75">
              {isEn
                ? "Sign up for free to unlock voucher discounts up to Rp150.000 off directly at checkout."
                : "Daftar gratis sekarang untuk membuka kode voucher diskon hingga Rp150.000 langsung saat checkout."}
            </p>

            {/* Primary Spotlight CTA */}
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {isLoggedIn ? (
                <ButtonLink
                  href="/promo"
                  size="lg"
                  className="bg-gold-500 px-8 py-3.5 text-base font-bold text-navy-950 shadow-xl shadow-gold-500/25 transition-transform hover:-translate-y-0.5 hover:bg-gold-400"
                >
                  {isEn ? "Claim All Promos Now" : "Lihat & Pakai Promo Sekarang"}
                  <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
                </ButtonLink>
              ) : (
                <>
                  <ButtonLink
                    href="/register?role=customer"
                    size="lg"
                    className="bg-gold-500 px-8 py-3.5 text-base font-bold text-navy-950 shadow-xl shadow-gold-500/30 transition-transform hover:-translate-y-0.5 hover:bg-gold-400"
                  >
                    {isEn ? "Register Now — It's Free" : "Ayo Daftar Sekarang"}
                    <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
                  </ButtonLink>
                  <Link
                    href="/login?next=/promo"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white/80 transition hover:text-gold-300"
                  >
                    {isEn ? "Already have an account? Sign in" : "Sudah punya akun? Masuk"}
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Clean, minimal voucher strip (no badge clutter) */}
          {highlights.length > 0 && (
            <div className="relative mt-10 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {highlights.map((item) => {
                const headline =
                  item.discount_type === "percent"
                    ? `${item.discount_value}% OFF`
                    : formatRupiah(item.discount_value);

                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/12 bg-white/[0.06] p-4 backdrop-blur-sm transition-colors hover:border-gold-400/50 hover:bg-white/[0.09]"
                  >
                    <div>
                      <p className="text-xl font-black tracking-tight text-gold-300">
                        {headline}
                      </p>
                      <h3 className="mt-1 line-clamp-1 text-sm font-semibold text-white">
                        {item.event_title}
                      </h3>
                      <p className="mt-1 text-xs text-white/60">
                        {item.min_subtotal > 0
                          ? `${isEn ? "Min." : "Min."} ${formatRupiah(item.min_subtotal)}`
                          : isEn
                            ? "No min. spend"
                            : "Tanpa min. transaksi"}
                        {item.discount_type === "percent" && item.max_discount
                          ? ` · ${isEn ? "max" : "maks."} ${formatRupiah(item.max_discount)}`
                          : ""}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold tracking-wider text-white/90">
                        {isLoggedIn ? (
                          <Tag className="h-3.5 w-3.5 text-gold-300" aria-hidden="true" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-white/50" aria-hidden="true" />
                        )}
                        {isLoggedIn ? item.code : maskPromoCode(item.code)}
                      </span>

                      {isLoggedIn ? (
                        <button
                          type="button"
                          onClick={() => handleCopy(item)}
                          className="inline-flex items-center gap-1 rounded-lg bg-gold-500 px-2.5 py-1 text-[11px] font-bold text-navy-950 transition hover:bg-gold-400"
                        >
                          {copiedId === item.id ? (
                            <>
                              <Check className="h-3 w-3" /> {isEn ? "Copied" : "Tersalin"}
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> {isEn ? "Copy" : "Salin"}
                            </>
                          )}
                        </button>
                      ) : (
                        <span className="text-[11px] text-white/55">
                          {isEn ? "Unlock on login" : "Buka saat login"}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </SectionContainer>
    </section>
  );
}
