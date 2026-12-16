"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, CheckCircle2, Info, Mail, ScanLine, ShieldCheck, Trash2, XCircle } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { InviteMemberForm } from "@/components/organizer/invite-member-form";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat-tile";
import { TableShell } from "@/components/ui/table-shell";
import { memberRoleLabel, memberStatusMeta } from "@/lib/constants";
import { getApiErrorMessage } from "@/lib/api";
import { requireOrganizerId } from "@/lib/ownership";
import {
  deleteStaff,
  getOrganizerEvents,
  getOrganizerMembers,
} from "@/services/organizerServices";
import type { EventWithStats } from "@/types/event";
import type { OrganizerMember } from "@/types/organizer";

export default function OrganizerTeamPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = use(searchParams);
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [members, setMembers] = useState<OrganizerMember[]>([]);
  const [events, setEvents] = useState<EventWithStats[]>([]);
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [deletingId, setDeletingId] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (isLoading || !user) return;
    let active = true;
    const organizerId = requireOrganizerId(user);

    Promise.all([
      getOrganizerMembers(organizerId),
      getOrganizerEvents(organizerId),
    ])
      .then(([memberList, eventList]) => {
        if (!active) return;
        setMembers(memberList);
        setEvents(eventList);
      })
      .catch(() => {
        if (!active) return;
        setMembers([]);
        setEvents([]);
      })
      .finally(() => {
        if (active) setIsDataLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isLoading, user]);

  if (isLoading || !user || isDataLoading) return null;

  function handleStaffCreated() {
    const organizerId = requireOrganizerId(user!);
    getOrganizerMembers(organizerId)
      .then((data) => setMembers(data))
      .catch(() => undefined);
    router.refresh();
  }

  async function handleDeleteStaff(userId: string) {
    if (!window.confirm("Hapus akun Gate Staff ini? Akses scan QR petugas akan langsung dicabut.")) {
      return;
    }
    setDeletingId(userId);
    setActionError("");
    try {
      await deleteStaff(userId);
      const organizerId = requireOrganizerId(user!);
      const data = await getOrganizerMembers(organizerId);
      setMembers(data);
      router.refresh();
    } catch (err) {
      setActionError(getApiErrorMessage(err, "Gagal menghapus akun Gate Staff."));
    } finally {
      setDeletingId("");
    }
  }

  const eventTitle = (eventId: string) =>
    events.find((event) => event.id === eventId)?.title ?? eventId;

  const activeStaffCount = members.filter((member) => member.status === "active").length;

  return (
    <main className="section-stack">
      <PageHeader
        kicker="Petugas Venue"
        title="Gate Staff"
        subtitle="Buat dan kelola akun petugas untuk scan QR dan validasi check-in tiket di lokasi event."
      />

      {error === "not-found" && (
        <Alert tone="danger" className="mb-5">
          Data organizer tidak ditemukan.
        </Alert>
      )}
      {actionError && (
        <Alert tone="danger" className="mb-5">
          {actionError}
        </Alert>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatTile
          label="Total Gate Staff"
          value={members.length}
          hint="Akun petugas scan QR terdaftar"
          icon={<ScanLine className="h-4 w-4" />}
          tone="gold"
        />
        <StatTile
          label="Akun Aktif"
          value={activeStaffCount}
          hint="Siap login dan melakukan check-in di venue"
          icon={<BadgeCheck className="h-4 w-4" />}
          tone="blue"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="section-stack">
          <InviteMemberForm onInvited={handleStaffCreated} />

          <Card className="overflow-hidden">
            <div className="p-5">
              <CardHeader
                title="Daftar Gate Staff"
                action={<span className="text-xs text-muted">{members.length} akun</span>}
              />
            </div>

            {members.length === 0 ? (
              <div className="p-5 pt-0">
                <EmptyState
                  icon={<ScanLine className="h-6 w-6" />}
                  title="Belum ada Gate Staff"
                  description="Buat akun Gate Staff di atas agar petugas dapat login dan memindai QR tiket pengunjung."
                />
              </div>
            ) : (
              <TableShell>
                <table className="w-full min-w-[640px]">
                  <thead className="bg-surface">
                    <tr>
                      <th className="th">Petugas</th>
                      <th className="th">Peran</th>
                      <th className="th">Cakupan Event</th>
                      <th className="th">Status</th>
                      <th className="th">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((member) => (
                      <tr key={member.id} className="table-row">
                        <td className="td">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={member.name} size="sm" />
                            <div className="min-w-0">
                              <div className="font-semibold text-navy-900">{member.name}</div>
                              <div className="flex items-center gap-1 text-xs text-muted">
                                <Mail className="h-3 w-3 shrink-0" /> {member.email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="td text-sm">
                          <Badge tone="gold">{memberRoleLabel[member.role] ?? "Gate Staff"}</Badge>
                        </td>
                        <td className="td">
                          {member.assignedEvents && member.assignedEvents.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {member.assignedEvents.map((eventId) => (
                                <Badge
                                  key={eventId}
                                  tone="slate"
                                  className="max-w-40 truncate"
                                >
                                  <Link
                                    href={`/organizer/events/${eventId}`}
                                    className="truncate hover:text-navy-700"
                                  >
                                    {eventTitle(eventId)}
                                  </Link>
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-muted">Semua event EO</span>
                          )}
                        </td>
                        <td className="td">
                          <StatusBadge value={member.status} map={memberStatusMeta} />
                        </td>
                        <td className="td">
                          {member.role !== "owner" && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteStaff(member.id)}
                              disabled={deletingId === member.id}
                              aria-label={`Hapus ${member.name}`}
                            >
                              <Trash2 className="h-4 w-4 text-danger" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableShell>
            )}
          </Card>
        </section>

        <aside className="section-stack">
          <Card className="p-5">
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-navy-600" /> Hak akses Gate Staff
                </span>
              }
            />
            <div className="mt-3 space-y-2.5 text-xs leading-relaxed">
              <div className="rounded-control border border-line p-3">
                <p className="font-semibold text-navy-900">Diperbolehkan</p>
                <ul className="mt-1.5 space-y-1.5 text-muted">
                  <li className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>Scan QR & validasi tiket pengunjung di pintu masuk.</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>Melihat riwayat check-in event milik organizer.</span>
                  </li>
                </ul>
              </div>

              <div className="rounded-control border border-line p-3">
                <p className="font-semibold text-navy-900">Dibatasi</p>
                <ul className="mt-1.5 space-y-1.5 text-muted">
                  <li className="flex items-start gap-1.5">
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                    <span>Tidak bisa ubah event, harga tiket, atau data venue.</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                    <span>Tidak memiliki akses ke laporan keuangan & payout.</span>
                  </li>
                </ul>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <Info className="h-4 w-4 text-navy-600" /> Cara login petugas
                </span>
              }
            />
            <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-muted">
              <li>Buat akun petugas lewat formulir di samping lalu salin email & password-nya.</li>
              <li>Petugas membuka halaman login Tiquet dan masuk dengan akun tersebut.</li>
              <li>Petugas otomatis diarahkan ke halaman scanner QR untuk check-in tiket.</li>
            </ol>
          </Card>
        </aside>
      </div>
    </main>
  );
}
