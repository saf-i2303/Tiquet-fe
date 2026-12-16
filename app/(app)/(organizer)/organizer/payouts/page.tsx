"use client";

import { use, useEffect, useState } from "react";
import { Banknote, Clock, Eye, Landmark, ReceiptText, Wallet, X } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { PayoutRequestForm } from "@/components/organizer/payout-request-form";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Price } from "@/components/ui/price";
import { StatTile } from "@/components/ui/stat-tile";
import { SummaryRow } from "@/components/ui/summary-row";
import { TableShell } from "@/components/ui/table-shell";
import { payoutStatusMeta } from "@/lib/constants";
import { requireOrganizerId } from "@/lib/ownership";
import { formatDate } from "@/lib/utils";
import {
  getOrganizer,
  getOrganizerPayoutById,
  getOrganizerPayouts,
  getOrganizerPayoutSummary,
  type OrganizerPayoutRecord,
  type OrganizerPayoutSummary,
} from "@/services/organizerServices";
import type { Organizer } from "@/types/organizer";

function maskAccountNumber(accountNumber: string): string {
  const digits = accountNumber.trim();
  if (digits.length <= 4) return digits;
  return `•••• •••• ${digits.slice(-4)}`;
}

export default function OrganizerPayoutsPage({
  searchParams,
}: {
  searchParams: Promise<{ requested?: string; error?: string }>;
}) {
  const { requested, error } = use(searchParams);
  const { user, isLoading } = useAuth();
  const [organizer, setOrganizer] = useState<Organizer | undefined>();
  const [payouts, setPayouts] = useState<OrganizerPayoutRecord[]>([]);
  const [summary, setSummary] = useState<OrganizerPayoutSummary | undefined>();
  const [selectedPayout, setSelectedPayout] = useState<OrganizerPayoutRecord | null>(null);
  const [loadingDetailId, setLoadingDetailId] = useState("");
  const [isDataLoading, setIsDataLoading] = useState(true);

  useEffect(() => {
    if (isLoading || !user) return;
    let active = true;
    const organizerId = requireOrganizerId(user);

    Promise.all([
      getOrganizer(organizerId),
      getOrganizerPayouts(organizerId).catch(() => [] as OrganizerPayoutRecord[]),
      getOrganizerPayoutSummary().catch(() => undefined),
    ])
      .then(([profile, payoutList, summaryData]) => {
        if (!active) return;
        setOrganizer(profile);
        setPayouts(payoutList);
        setSummary(summaryData);
      })
      .catch(() => {
        if (!active) return;
        setOrganizer(undefined);
        setPayouts([]);
        setSummary(undefined);
      })
      .finally(() => {
        if (active) setIsDataLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isLoading, user]);

  if (isLoading || !user || isDataLoading) return null;

  if (!organizer) {
    return (
      <main className="section-stack">
        <PageHeader
          kicker="Keuangan"
          title="Pencairan dana"
          subtitle="Ajukan pencairan pendapatan tiket dan pantau status transfernya."
        />
        <Alert tone="danger" className="mb-5">
          Data organizer belum tersedia. Lengkapi profil organizer terlebih dahulu.
        </Alert>
        <ButtonLink href="/organizer/profile" size="sm">
          Buka profil organizer
        </ButtonLink>
      </main>
    );
  }

  async function handleViewDetail(payout: OrganizerPayoutRecord) {
    setLoadingDetailId(payout.id);
    try {
      const fresh = await getOrganizerPayoutById(payout.id);
      setSelectedPayout(fresh ?? payout);
    } finally {
      setLoadingDetailId("");
    }
  }

  const fallbackReserved = payouts
    .filter((payout) => payout.status === "paid" || payout.status === "processing" || payout.status === "pending")
    .reduce((total, payout) => total + payout.amount, 0);

  const netTicketSales = summary?.net_ticket_sales ?? organizer.revenue;
  const available = summary?.available_balance ?? Math.max(0, netTicketSales - fallbackReserved);
  const pendingAmount =
    summary?.pending_payouts ??
    payouts
      .filter((payout) => payout.status === "pending" || payout.status === "processing")
      .reduce((total, payout) => total + payout.amount, 0);
  const totalPaid =
    summary?.paid_payouts ??
    payouts
      .filter((payout) => payout.status === "paid")
      .reduce((total, payout) => total + payout.net, 0);

  const sorted = [...payouts].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  const latestPayout = sorted[0];

  return (
    <main className="section-stack">
      <PageHeader
        kicker="Keuangan"
        title="Pencairan dana"
        subtitle="Ajukan pencairan pendapatan tiket hak EO dan pantau status transfernya."
      />

      {requested && (
        <Alert tone="success" className="mb-5">
          Pengajuan pencairan berhasil dikirim. Tim keuangan memproses maksimal 3 hari kerja.
        </Alert>
      )}
      {error === "amount" && (
        <Alert tone="danger" className="mb-5">
          Nominal pencairan harus lebih dari 0.
        </Alert>
      )}

      <div className="stat-grid mb-6">
        <StatTile
          label="Saldo tersedia"
          value={<Price value={available} />}
          hint="Hak tiket EO siap dicairkan"
          icon={<Wallet className="h-4 w-4" />}
          tone="green"
        />
        <StatTile
          label="Pendapatan tiket EO"
          value={<Price value={netTicketSales} />}
          hint="Di luar pajak & biaya platform"
          icon={<Banknote className="h-4 w-4" />}
        />
        <StatTile
          label="Sedang diproses"
          value={<Price value={pendingAmount} />}
          hint="Menunggu approval / transfer"
          icon={<Clock className="h-4 w-4" />}
          tone="gold"
        />
        <StatTile
          label="Sudah dicairkan"
          value={<Price value={totalPaid} />}
          hint="Cair 100% tanpa potongan (0%)"
          icon={<Landmark className="h-4 w-4" />}
          tone="blue"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="section-stack">
          <PayoutRequestForm
            available={available}
            onCreated={(created) => {
              setPayouts((current) => [created, ...current.filter((p) => p.id !== created.id)]);
              setSelectedPayout(created);
              getOrganizerPayoutSummary()
                .then((fresh) => {
                  if (fresh) setSummary(fresh);
                })
                .catch(() => undefined);
            }}
          />

          {selectedPayout && (
            <Card className="p-5">
              <CardHeader
                title="Detail pengajuan pencairan"
                description={`ID: ${selectedPayout.id}`}
                action={
                  <div className="flex items-center gap-2">
                    <StatusBadge value={selectedPayout.status} map={payoutStatusMeta} />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedPayout(null)}
                      aria-label="Tutup detail pencairan"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                }
              />
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 rounded-control border border-line bg-canvas p-4">
                  <SummaryRow label="Nominal diajukan">
                    <Price value={selectedPayout.amount} />
                  </SummaryRow>
                  <SummaryRow label="Potongan pencairan">
                    <Price value={selectedPayout.fee} />
                  </SummaryRow>
                  <SummaryRow label="Diterima EO">
                    <Price value={selectedPayout.net} />
                  </SummaryRow>
                  <SummaryRow label="Diajukan">
                    {formatDate(selectedPayout.requestedAt, { dateStyle: "medium" })}
                  </SummaryRow>
                  {selectedPayout.paidAt && (
                    <SummaryRow label="Dibayarkan">
                      {formatDate(selectedPayout.paidAt, { dateStyle: "medium" })}
                    </SummaryRow>
                  )}
                </div>
                <div className="space-y-2 rounded-control border border-line bg-canvas p-4">
                  <SummaryRow label="Bank">{selectedPayout.bankName || "-"}</SummaryRow>
                  <SummaryRow label="Nomor rekening" className="font-mono">
                    {selectedPayout.bankAccountNumber || "-"}
                  </SummaryRow>
                  <SummaryRow label="Atas nama">{selectedPayout.accountName || "-"}</SummaryRow>
                  {selectedPayout.reference && (
                    <SummaryRow label="Referensi" className="font-mono">
                      {selectedPayout.reference}
                    </SummaryRow>
                  )}
                </div>
              </div>
              {selectedPayout.rejectionReason && (
                <Alert tone="danger" className="mt-4">
                  <strong>Alasan penolakan:</strong> {selectedPayout.rejectionReason}
                </Alert>
              )}
            </Card>
          )}

          <Card className="overflow-hidden">
            <div className="p-5">
              <CardHeader
                title="Riwayat pencairan"
                action={<span className="text-xs text-muted">{payouts.length} pengajuan</span>}
              />
            </div>

            {sorted.length === 0 ? (
              <div className="p-5 pt-0">
                <EmptyState
                  icon={<Wallet className="h-6 w-6" />}
                  title="Belum ada pencairan"
                  description="Pengajuan pertama bisa dilakukan setelah ada transaksi tiket berstatus lunas."
                />
              </div>
            ) : (
              <TableShell>
                <table className="w-full min-w-[680px]">
                  <thead className="bg-surface">
                    <tr>
                      <th className="th">ID</th>
                      <th className="th">Periode</th>
                      <th className="th">Rekening</th>
                      <th className="th">Nominal cair</th>
                      <th className="th">Status</th>
                      <th className="th">Diajukan</th>
                      <th className="th text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.map((payout) => (
                      <tr key={payout.id} className="table-row">
                        <td className="td font-mono text-xs">{payout.id.slice(0, 8)}…</td>
                        <td className="td text-sm">
                          {formatDate(payout.period, { month: "long", year: "numeric" })}
                        </td>
                        <td className="td text-xs text-muted">
                          {payout.bankName} · {maskAccountNumber(payout.bankAccountNumber)}
                        </td>
                        <td className="td font-semibold">
                          <Price value={payout.net} />
                        </td>
                        <td className="td">
                          <StatusBadge value={payout.status} map={payoutStatusMeta} />
                        </td>
                        <td className="td text-xs text-muted">
                          {formatDate(payout.requestedAt, { dateStyle: "medium" })}
                        </td>
                        <td className="td text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleViewDetail(payout)}
                            disabled={loadingDetailId === payout.id}
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            {loadingDetailId === payout.id ? "Memuat…" : "Detail"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableShell>
            )}
          </Card>
        </div>

        <aside className="section-stack">
          <Card className="p-5">
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <ReceiptText className="h-4 w-4 text-navy-600" /> Rincian pembagian dana
                </span>
              }
            />
            <div className="mt-3 space-y-2 rounded-control border border-line bg-canvas p-4 text-xs">
              <SummaryRow label="Total dibayar pembeli">
                <Price value={summary?.gross_buyer_paid ?? organizer.revenue} />
              </SummaryRow>
              <SummaryRow label="Pajak hiburan (PBJT 10%)">
                <span className="text-muted">
                  -<Price value={summary?.tax_total ?? 0} />
                </span>
              </SummaryRow>
              <SummaryRow label="Biaya platform (Rp5.000/trx)">
                <span className="text-muted">
                  -<Price value={summary?.platform_fee_total ?? 0} />
                </span>
              </SummaryRow>
              {(summary?.discount_total ?? 0) > 0 && (
                <SummaryRow label="Diskon voucher">
                  <span className="text-muted">
                    -<Price value={summary?.discount_total ?? 0} />
                  </span>
                </SummaryRow>
              )}
              <div className="border-t border-line pt-2">
                <SummaryRow label="Hak penjualan tiket EO">
                  <span className="font-semibold text-navy-900">
                    <Price value={netTicketSales} />
                  </span>
                </SummaryRow>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Pajak hiburan 10% dan biaya platform Rp5.000 ditanggung pembeli saat checkout sehingga
              otomatis terpisah dari saldo hak EO.
            </p>
          </Card>

          {latestPayout && (
            <Card className="p-5">
              <CardHeader
                title={
                  <span className="flex items-center gap-2">
                    <Landmark className="h-4 w-4 text-navy-600" /> Rekening terakhir
                  </span>
                }
              />
              <div className="mt-3 space-y-2 rounded-control border border-line bg-canvas p-4 text-xs">
                <SummaryRow label="Bank">{latestPayout.bankName}</SummaryRow>
                <SummaryRow label="Nomor rekening" className="font-mono">
                  {maskAccountNumber(latestPayout.bankAccountNumber)}
                </SummaryRow>
                <SummaryRow label="Atas nama">{latestPayout.accountName}</SummaryRow>
              </div>
            </Card>
          )}

          <Card className="p-5">
            <CardHeader title="Ketentuan pencairan" />
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted">
              <li>Pajak hiburan 10% &amp; biaya platform Rp5.000 sudah dipungut dari pembeli saat checkout.</li>
              <li>Pencairan saldo hak EO tidak dikenakan potongan tambahan (0%).</li>
              <li>Diproses maksimal 3 hari kerja setelah disetujui admin.</li>
              <li>Pastikan nama bank, nomor rekening, dan nama pemilik rekening sudah sesuai.</li>
              <li>
                <span className="font-medium text-navy-900">Mode demo:</span> pencairan dapat
                langsung diajukan dari transaksi berstatus lunas tanpa menunggu konser selesai
                (pada operasional penuh, pencairan umumnya dibuka H+1 setelah event berakhir).
              </li>
            </ul>
          </Card>
        </aside>
      </div>
    </main>
  );
}
