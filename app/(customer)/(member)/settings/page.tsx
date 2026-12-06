"use client";

import { useState } from "react";

export default function SettingsPage() {
  // State untuk form Pengguna & Preferensi
  const [profile, setProfile] = useState({
    fullName: "Ahmad Fauzi",
    email: "fauzi@example.com",
    language: "id",
    theme: "system",
  });

  // State untuk Password
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  // State untuk Event Organizer
  const [organizer, setOrganizer] = useState({
    orgName: "Konser Nusantara Live",
    orgDescription:
      "Promotor event musik dan festival independen di Indonesia.",
    bankName: "BCA",
    accountNumber: "1234567890",
    accountHolderName: "PT Konser Nusantara Live",
  });

  // State untuk Manajemen Gate Staff
  const [newStaff, setNewStaff] = useState({ email: "", gate: "Gate Utama" });
  const [staffList, setStaffList] = useState([
    {
      id: 1,
      name: "Budi Santoso",
      email: "budi@example.com",
      gate: "Gate VIP",
      active: true,
    },
    {
      id: 2,
      name: "Siti Aminah",
      email: "siti@example.com",
      gate: "Gate Festival A",
      active: true,
    },
  ]);

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaff.email) return;
    setStaffList([
      ...staffList,
      {
        id: Date.now(),
        name: "Staff Baru (Pending)",
        email: newStaff.email,
        gate: newStaff.gate,
        active: true,
      },
    ]);
    setNewStaff({ email: "", gate: "Gate Utama" });
  };

  const toggleStaffActive = (id: number) => {
    setStaffList(
      staffList.map((staff) =>
        staff.id === id ? { ...staff, active: !staff.active } : staff,
      ),
    );
  };

  const removeStaff = (id: number) => {
    setStaffList(staffList.filter((staff) => staff.id !== id));
  };

  return (
    <div className="page-container py-8 space-y-8">
      {/* Header Halaman */}
      <div>
        <h1 className="type-page text-navy-900">Pengaturan</h1>
        <p className="body-copy text-muted mt-1">
          Kelola preferensi akun pribadi, informasi Event Organizer, dan akses
          tim gate staff Anda.
        </p>
      </div>

      <div className="space-y-6">
        {/* 1. SECTION: Akun & Preferensi */}
        <div className="card p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="type-subhead text-navy-900 text-lg">
              Profil & Preferensi
            </h2>
            <p className="body-copy text-muted text-xs mt-0.5">
              Sesuaikan identitas akun, bahasa, dan tema tampilan aplikasi.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Nama Lengkap</label>
              <input
                type="text"
                className="input"
                value={profile.fullName}
                onChange={(e) =>
                  setProfile({ ...profile, fullName: e.target.value })
                }
              />
            </div>
            <div>
              <label className="label">Email Terdaftar</label>
              <input
                type="email"
                className="input bg-canvas cursor-not-allowed"
                value={profile.email}
                disabled
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Bahasa (Language)</label>
              <select
                className="input"
                value={profile.language}
                onChange={(e) =>
                  setProfile({ ...profile, language: e.target.value })
                }
              >
                <option value="id">Bahasa Indonesia</option>
                <option value="en">English (US)</option>
              </select>
            </div>
            <div>
              <label className="label">Tema Tampilan (Theme)</label>
              <select
                className="input"
                value={profile.theme}
                onChange={(e) =>
                  setProfile({ ...profile, theme: e.target.value })
                }
              >
                <option value="light">Light Mode</option>
                <option value="dark">Dark Mode</option>
                <option value="system">Ikuti Sistem</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button className="btn-primary">Simpan Perubahan Profil</button>
          </div>
        </div>

        {/* 2. SECTION: Ganti Password */}
        <div className="card p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="type-subhead text-navy-900 text-lg">
              Keamanan Akun
            </h2>
            <p className="body-copy text-muted text-xs mt-0.5">
              Perbarui kata sandi secara berkala untuk menjaga keamanan akun
              Anda.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="label">Password Saat Ini</label>
              <input
                type="password"
                className="input"
                placeholder="••••••••"
                value={passwords.currentPassword}
                onChange={(e) =>
                  setPasswords({
                    ...passwords,
                    currentPassword: e.target.value,
                  })
                }
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Password Baru</label>
                <input
                  type="password"
                  className="input"
                  placeholder="Min. 8 karakter"
                  value={passwords.newPassword}
                  onChange={(e) =>
                    setPasswords({ ...passwords, newPassword: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label">Konfirmasi Password Baru</label>
                <input
                  type="password"
                  className="input"
                  placeholder="Ulangi password baru"
                  value={passwords.confirmPassword}
                  onChange={(e) =>
                    setPasswords({
                      ...passwords,
                      confirmPassword: e.target.value,
                    })
                  }
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button className="btn-secondary">Perbarui Password</button>
          </div>
        </div>

        {/* 3. SECTION: Profil Organisasi & Payout EO */}
        <div className="card p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="type-subhead text-navy-900 text-lg">
              Event Organizer & Rekening Payout
            </h2>
            <p className="body-copy text-muted text-xs mt-0.5">
              Informasi badan usaha EO dan rekening bank untuk pencairan hasil
              penjualan tiket.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="label">Nama Organisasi / EO</label>
              <input
                type="text"
                className="input"
                value={organizer.orgName}
                onChange={(e) =>
                  setOrganizer({ ...organizer, orgName: e.target.value })
                }
              />
            </div>
            <div>
              <label className="label">Deskripsi Singkat EO</label>
              <textarea
                className="input min-h-[90px]"
                value={organizer.orgDescription}
                onChange={(e) =>
                  setOrganizer({ ...organizer, orgDescription: e.target.value })
                }
              />
            </div>

            <div className="dashed-rule my-4" />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="label">Nama Bank</label>
                <select
                  className="input"
                  value={organizer.bankName}
                  onChange={(e) =>
                    setOrganizer({ ...organizer, bankName: e.target.value })
                  }
                >
                  <option value="BCA">BCA</option>
                  <option value="Mandiri">Mandiri</option>
                  <option value="BNI">BNI</option>
                  <option value="BRI">BRI</option>
                </select>
              </div>
              <div>
                <label className="label">Nomor Rekening</label>
                <input
                  type="text"
                  className="input"
                  value={organizer.accountNumber}
                  onChange={(e) =>
                    setOrganizer({
                      ...organizer,
                      accountNumber: e.target.value,
                    })
                  }
                />
              </div>
              <div>
                <label className="label">Nama Pemilik Rekening</label>
                <input
                  type="text"
                  className="input"
                  value={organizer.accountHolderName}
                  onChange={(e) =>
                    setOrganizer({
                      ...organizer,
                      accountHolderName: e.target.value,
                    })
                  }
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button className="btn-primary">Simpan Info EO & Rekening</button>
          </div>
        </div>

        {/* 4. SECTION: Manajemen Gate Staff */}
        <div className="card p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="type-subhead text-navy-900 text-lg">
              Manajemen Gate Staff
            </h2>
            <p className="body-copy text-muted text-xs mt-0.5">
              Tambahkan panitia atau petugas lapangan untuk melakukan scan tiket
              pada event Anda.
            </p>
          </div>

          {/* Form Tambah Staff */}
          <form
            onSubmit={handleAddStaff}
            className="flex flex-col sm:flex-row gap-3 items-end"
          >
            <div className="w-full sm:flex-1">
              <label className="label">Email Staff (Akun terdaftar)</label>
              <input
                type="email"
                className="input"
                placeholder="petugas@example.com"
                value={newStaff.email}
                onChange={(e) =>
                  setNewStaff({ ...newStaff, email: e.target.value })
                }
                required
              />
            </div>
            <div className="w-full sm:w-64">
              <label className="label">Penugasan Gate / Pintu</label>
              <input
                type="text"
                className="input"
                placeholder="Misal: Gate VIP / Pintu Utama"
                value={newStaff.gate}
                onChange={(e) =>
                  setNewStaff({ ...newStaff, gate: e.target.value })
                }
                required
              />
            </div>
            <button
              type="submit"
              className="btn-primary w-full sm:w-auto h-[42px]"
            >
              Tambah Staff
            </button>
          </form>

          {/* Tabel Daftar Staff */}
          <div className="overflow-x-auto rounded-xl border border-line mt-4">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-canvas border-b border-line">
                  <th className="th">Nama / Email</th>
                  <th className="th">Penugasan Gate</th>
                  <th className="th">Status Akses</th>
                  <th className="th text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {staffList.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="td text-center text-muted py-6">
                      Belum ada gate staff yang ditambahkan.
                    </td>
                  </tr>
                ) : (
                  staffList.map((staff) => (
                    <tr key={staff.id} className="table-row">
                      <td className="td">
                        <div className="font-semibold text-navy-900">
                          {staff.name}
                        </div>
                        <div className="text-xs text-muted">{staff.email}</div>
                      </td>
                      <td className="td font-medium text-navy-800">
                        {staff.gate}
                      </td>
                      <td className="td">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${
                            staff.active
                              ? "bg-success-soft text-success"
                              : "bg-danger-soft text-danger"
                          }`}
                        >
                          {staff.active ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="td text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => toggleStaffActive(staff.id)}
                          className="btn-outline btn-sm"
                        >
                          {staff.active ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeStaff(staff.id)}
                          className="btn-danger btn-sm"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
