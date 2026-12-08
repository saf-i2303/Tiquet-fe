"use client";

import { use, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Ban, Check, ShieldCheck, UserCog, Users } from "lucide-react";
import { AreaChart } from "@/components/charts/area-chart";
import { DonutChart, type DonutSlice } from "@/components/charts/donut-chart";
import { SampleDataNote } from "@/components/charts/sample-data-note";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat-tile";
import { TableShell } from "@/components/ui/table-shell";
import { getApiErrorMessage } from "@/lib/api";
import { roleFilters, roleMeta, userStatusMeta } from "@/lib/constants";
import { sampleUserGrowth, sampleUserRole } from "@/lib/sample-data";
import { formatDate } from "@/lib/utils";
import { getUsers, updateUserStatus } from "@/services/adminServices";

export default function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; q?: string; saved?: string }>;
}) {
  const { role = "", q = "", saved } = use(searchParams);
  const router = useRouter();
  const [users, setUsers] = useState<Awaited<ReturnType<typeof getUsers>>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    getUsers({ role, q })
      .then((data) => {
        if (!active) return;
        setUsers(data);
        setErrorMsg("");
      })
      .catch((error) => {
        if (!active) return;
        setUsers([]);
        setErrorMsg(getApiErrorMessage(error, "Gagal memuat data pengguna"));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [role, q]);

  async function handleStatus(userId: string, nextStatus: "active" | "suspended") {
    setBusyId(userId);
    setErrorMsg("");
    try {
      const updated = await updateUserStatus(userId, nextStatus);
      setUsers((current) =>
        current.map((user) => (user.id === updated.id ? updated : user)),
      );
      router.refresh();
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, "Gagal memperbarui status pengguna"));
    } finally {
      setBusyId("");
    }
  }

  const filtered = users;

  const suspended = users.filter((user) => user.status === "suspended").length;
  const organizers = users.filter((user) => user.role === "organizer").length;

  const rolePalette: Record<string, string> = {
    customer: "#0f172a",
    organizer: "#b45309",
    gate_staff: "#2563eb",
    super_admin: "#047857",
  };
  const roleSlices: DonutSlice[] = (["customer", "organizer", "gate_staff", "super_admin"] as const)
    .map((key) => ({
      label: roleMeta[key]?.label ?? key,
      value: users.filter((user) => user.role === key).length,
      color: rolePalette[key],
    }))
    .filter((slice) => slice.value > 0);
  const usingSampleRole = roleSlices.length === 0;
  const roleData = usingSampleRole ? sampleUserRole : roleSlices;

  return (
    <main>
      {isLoading && (
        <Alert tone="info" className="mb-4">
          Memuat data...
        </Alert>
      )}
      {errorMsg && (
        <Alert tone="danger" className="mb-4">
          {errorMsg}
        </Alert>
      )}

      <PageHeader
        kicker="Manajemen pengguna"
        title="Pengguna platform"
        subtitle="Kelola akun customer, organizer, gate staff, dan admin."
      />

      {saved && (
        <Alert tone="success" className="mb-4">
          Status pengguna berhasil diperbarui.
        </Alert>
      )}

      <div className="stat-grid mb-6">
        <StatTile
          label="Total pengguna"
          value={users.length}
          hint="Semua role"
          icon={<Users className="h-4 w-4" />}
        />
        <StatTile
          label="Organizer"
          value={organizers}
          hint="Akun EO"
          icon={<ShieldCheck className="h-4 w-4" />}
          tone="gold"
        />
        <StatTile
          label="Gate staff"
          value={users.filter((user) => user.role === "gate_staff").length}
          hint="Petugas venue"
          icon={<UserCog className="h-4 w-4" />}
          tone="blue"
        />
        <StatTile
          label="Ditangguhkan"
          value={suspended}
          hint="Akses dibatasi"
          icon={<Ban className="h-4 w-4" />}
        />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card className="p-5">
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                Komposisi role
                {usingSampleRole && <SampleDataNote />}
              </span>
            }
            description="Sebaran akun berdasarkan role."
          />
          <div className="mt-4">
            <DonutChart data={roleData} centerLabel="pengguna" />
          </div>
        </Card>

        <Card className="p-5">
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                Pertumbuhan pengguna
                <SampleDataNote>Data contoh</SampleDataNote>
              </span>
            }
            description="Jumlah pengguna terdaftar per bulan."
          />
          <div className="mt-4">
            <AreaChart
              data={sampleUserGrowth}
              tone="blue"
              title="Pertumbuhan pengguna platform"
            />
          </div>
        </Card>
      </div>

      <FilterBar
        className="mb-4"
        chips={roleFilters.map((filter) => ({
          label: filter.label,
          href: `/admin/users${filter.value ? `?role=${filter.value}` : ""}`,
          active: role === filter.value,
        }))}
        searchPlaceholder="Nama, email, kota..."
        defaultValue={q}
        hidden={{ role }}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="Pengguna tidak ditemukan"
          description="Coba ubah filter role atau kata kunci pencarian."
        />
      ) : (
        <Card className="overflow-hidden">
          <TableShell>
            <table className="w-full min-w-[860px]">
              <thead className="bg-surface">
                <tr>
                  <th className="th">Pengguna</th>
                  <th className="th">Role</th>
                  <th className="th">Kota</th>
                  <th className="th">Bergabung</th>
                  <th className="th">Status</th>
                  <th className="th text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((user) => (
                  <tr key={user.id} className="table-row">
                    <td className="td">
                      <div className="flex items-center gap-3">
                        <Avatar name={user.name} size="sm" />
                        <div className="min-w-0">
                          <div className="font-semibold text-navy-900">{user.name}</div>
                          <div className="text-xs text-muted">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="td">
                      <StatusBadge value={user.role} map={roleMeta} />
                    </td>
                    <td className="td text-sm">{user.city}</td>
                    <td className="td text-xs text-muted">
                      {formatDate(user.joinedAt, { dateStyle: "medium" })}
                    </td>
                    <td className="td">
                      <StatusBadge value={user.status} map={userStatusMeta} />
                    </td>
                    <td className="td">
                      <div className="flex justify-end gap-2">
                        <ButtonLink
                          href={`/admin/users/${user.id}`}
                          variant="outline"
                          size="sm"
                        >
                          Detail
                        </ButtonLink>
                        {user.role !== "super_admin" && (
                          <form
                            onSubmit={(event: FormEvent<HTMLFormElement>) => {
                              event.preventDefault();
                              void handleStatus(
                                user.id,
                                user.status === "active" ? "suspended" : "active",
                              );
                            }}
                          >
                            <Button
                              size="sm"
                              disabled={busyId === user.id}
                              variant={user.status === "active" ? "danger" : "outline"}
                            >
                              {user.status === "active" ? (
                                <>
                                  <Ban className="h-3.5 w-3.5" /> Suspend
                                </>
                              ) : (
                                <>
                                  <Check className="h-3.5 w-3.5" /> Aktifkan
                                </>
                              )}
                            </Button>
                          </form>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        </Card>
      )}
    </main>
  );
}
