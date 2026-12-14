"use client";

import { use, useEffect, useState } from "react";
import { notFound } from "next/navigation";
import { Ban, Check, Mail, MapPin, Minus, Phone, Plus, Receipt } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { DetailHeader } from "@/components/ui/detail-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Price } from "@/components/ui/price";
import { StatTile } from "@/components/ui/stat-tile";
import { SummaryRow } from "@/components/ui/summary-row";
import { TableShell } from "@/components/ui/table-shell";
import { getApiErrorMessage } from "@/lib/api";
import { orderStatusMeta, roleMeta, userStatusMeta } from "@/lib/constants";
import { formatDate, formatDateTime, formatRupiah } from "@/lib/utils";
import {
  addUserRole,
  getAllOrders,
  getOrganizersList,
  getUserById,
  removeUserRole,
  updateUserStatus,
} from "@/services/adminServices";
import type { Role } from "@/types/user";

const allRoles: Role[] = ["customer", "organizer", "gate_staff", "super_admin"];

export default function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [user, setUser] = useState<Awaited<ReturnType<typeof getUserById>>>(undefined);
  const [orders, setOrders] = useState<Awaited<ReturnType<typeof getAllOrders>>>([]);
  const [organizers, setOrganizers] = useState<
    Awaited<ReturnType<typeof getOrganizersList>>
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([getUserById(id), getAllOrders(), getOrganizersList()])
      .then(([nextUser, nextOrders, nextOrganizers]) => {
        if (!active) return;
        setUser(nextUser);
        setOrders(nextOrders);
        setOrganizers(nextOrganizers);
        setErrorMsg("");
      })
      .catch(() => {
        if (!active) return;
        setUser(undefined);
        setOrders([]);
        setOrganizers([]);
        setErrorMsg("Gagal memuat data admin");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function handleToggleStatus() {
    if (!user) return;
    setBusy(true);
    setActionError("");
    setNotice("");
    try {
      const updated = await updateUserStatus(
        user.id,
        user.status === "active" ? "suspended" : "active",
      );
      setUser(updated);
      setNotice(
        updated.status === "suspended"
          ? "Akun berhasil ditangguhkan."
          : "Akun berhasil diaktifkan kembali.",
      );
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Gagal memperbarui status pengguna"));
    } finally {
      setBusy(false);
    }
  }

  async function handleAddRole(role: Role) {
    if (!user) return;
    setBusy(true);
    setActionError("");
    setNotice("");
    try {
      setUser(await addUserRole(user.id, role));
      setNotice(`Role ${roleMeta[role]?.label ?? role} ditambahkan.`);
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Gagal menambahkan role"));
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveRole(role: Role) {
    if (!user) return;
    setBusy(true);
    setActionError("");
    setNotice("");
    try {
      setUser(await removeUserRole(user.id, role));
      setNotice(`Role ${roleMeta[role]?.label ?? role} dihapus.`);
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Gagal menghapus role"));
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) {
    return (
      <main className="section-stack">
        <Alert tone="info" className="mb-5">
          Memuat data...
        </Alert>
      </main>
    );
  }
  if (errorMsg) {
    return (
      <main className="section-stack">
        <Alert tone="danger" className="mb-5">
          {errorMsg}
        </Alert>
      </main>
    );
  }
  if (!user) notFound();

  const userOrders = orders.filter((order) => order.customerId === user.id);
  const paidOrders = userOrders.filter((order) => order.status === "paid");
  const spent = paidOrders.reduce((total, order) => total + order.total, 0);
  const linkedOrganizer = organizers.find(
    (organizer) => organizer.email === user.email || organizer.ownerName === user.name,
  );

  return (
    <main className="section-stack">
      <DetailHeader
        backHref="/admin/users"
        backLabel="Kembali ke daftar pengguna"
        title={user.name}
        subtitle={`ID ${user.id} · bergabung ${formatDate(user.joinedAt)}`}
        badge={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge value={user.role} map={roleMeta} />
            <StatusBadge value={user.status} map={userStatusMeta} />
          </span>
        }
        actions={
          user.role !== "super_admin" ? (
            <Button
              variant={user.status === "active" ? "danger" : "outline"}
              disabled={busy}
              onClick={() => void handleToggleStatus()}
            >
              {user.status === "active" ? (
                <>
                  <Ban className="h-3.5 w-3.5" /> Suspend akun
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" /> Aktifkan akun
                </>
              )}
            </Button>
          ) : undefined
        }
      />

      {notice && (
        <Alert tone="success" className="mb-5">
          {notice}
        </Alert>
      )}
      {actionError && (
        <Alert tone="danger" className="mb-5">
          {actionError}
        </Alert>
      )}

      {user.status === "suspended" && (
        <Alert tone="danger" className="mb-5">
          Akun ini sedang ditangguhkan. Pengguna tidak bisa login sampai diaktifkan kembali.
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-3 mb-6">
        <StatTile
          label="Total transaksi"
          value={userOrders.length}
          hint="Sebagai pembeli"
          icon={<Receipt className="h-4 w-4" />}
        />
        <StatTile
          label="Order lunas"
          value={paidOrders.length}
          hint="Pembayaran berhasil"
          tone="green"
        />
        <StatTile label="Total belanja" value={formatRupiah(spent)} hint="Dari order lunas" tone="gold" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="section-stack">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <Avatar name={user.name} size="lg" />
              <div className="min-w-0">
                <div className="truncate font-semibold text-navy-900">{user.name}</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <StatusBadge value={user.role} map={roleMeta} />
                  <StatusBadge value={user.status} map={userStatusMeta} />
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <SummaryRow
                label={
                  <span className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-navy-600" /> Email
                  </span>
                }
              >
                <span className="block max-w-[12rem] truncate">{user.email}</span>
              </SummaryRow>
              <SummaryRow
                label={
                  <span className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-navy-600" /> Telepon
                  </span>
                }
              >
                {user.phone}
              </SummaryRow>
              <SummaryRow
                label={
                  <span className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-navy-600" /> Kota
                  </span>
                }
              >
                {user.city}
              </SummaryRow>
            </div>
          </Card>

          {linkedOrganizer && (
            <Card className="p-5">
              <CardHeader title="Profil organizer" description={linkedOrganizer.name} />
              <ButtonLink
                href={`/admin/organizers/${linkedOrganizer.id}`}
                variant="outline"
                size="sm"
                className="mt-3 w-full"
              >
                Buka profil EO
              </ButtonLink>
            </Card>
          )}

          <Card className="p-5">
            <CardHeader
              title="Role akun"
              description="Satu akun dapat memiliki beberapa role."
            />
            <div className="mt-3 space-y-2">
              {allRoles.map((role) => {
                const owned = (user.roles ?? [user.role]).includes(role);
                const isLastRole = owned && (user.roles ?? [user.role]).length <= 1;
                return (
                  <div
                    key={role}
                    className="flex items-center justify-between gap-2 rounded-control border border-line bg-canvas px-3 py-2"
                  >
                    <StatusBadge value={role} map={roleMeta} />
                    <Button
                      variant={owned ? "outline" : "ghost"}
                      size="sm"
                      disabled={busy || isLastRole}
                      onClick={() =>
                        void (owned ? handleRemoveRole(role) : handleAddRole(role))
                      }
                    >
                      {owned ? (
                        <>
                          <Minus className="h-3.5 w-3.5" /> Hapus
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" /> Tambah
                        </>
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          </Card>
        </aside>

        <Card className="overflow-hidden">
          <CardHeader
            title="Riwayat transaksi"
            className="p-4"
            action={<span className="text-xs text-muted">{userOrders.length} order</span>}
          />
          {userOrders.length === 0 ? (
            <EmptyState
              title="Pengguna ini belum pernah bertransaksi."
              className="m-4"
            />
          ) : (
            <TableShell>
              <table className="w-full min-w-[680px]">
                <thead className="bg-surface">
                  <tr>
                    <th className="th">Order</th>
                    <th className="th">Event</th>
                    <th className="th">Tanggal</th>
                    <th className="th">Total</th>
                    <th className="th">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {userOrders.map((order) => (
                    <tr key={order.id} className="table-row">
                      <td className="td font-mono text-xs">{order.id}</td>
                      <td className="td">
                        <div className="max-w-52 truncate text-sm">{order.eventTitle}</div>
                      </td>
                      <td className="td text-xs text-muted">
                        {formatDateTime(order.createdAt)}
                      </td>
                      <td className="td">
                        <Price value={order.total} />
                      </td>
                      <td className="td">
                        <StatusBadge value={order.status} map={orderStatusMeta} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableShell>
          )}
        </Card>
      </div>
    </main>
  );
}
