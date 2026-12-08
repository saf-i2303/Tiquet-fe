'use client';

import { useState } from 'react';

export default function OrganizerSettingsPage() {
  // State Profil Organisasi & Rekening Payout
  const [organizer, setOrganizer] = useState({
    orgName: 'Konser Nusantara Live',
    orgEmail: 'halo@konsernusantara.id',
    orgDescription: 'Promotor event musik dan festival independen di Indonesia.',
    bankName: 'BCA',
    accountNumber: '1234567890',
    accountHolderName: 'PT Konser Nusantara Live',
  });

  // State Manajemen Gate Staff
  const [newStaff, setNewStaff] = useState({ email: '', gate: 'Gate Utama' });
  const [staffList, setStaffList] = useState([
    { id: 1, name: 'Budi Santoso', email: 'budi@example.com', gate: 'Gate VIP', active: true },
    { id: 2, name: 'Siti Aminah', email: 'siti@example.com', gate: 'Gate Festival A', active: true },
  ]);

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaff.email) return;
    setStaffList([
      ...staffList,
      {
        id: Date.now(),
        name: 'Menunggu Konfirmasi',
        email: newStaff.email,
        gate: newStaff.gate,
        active: true,
      },
    ]);
    setNewStaff({ email: '', gate: 'Gate Utama' });
  };

  const toggleStaffActive = (id: number) => {
    setStaffList(
      staffList.map((staff) => (staff.id === id ? { ...staff, active: !staff.active } : staff))
    );
  };

  const removeStaff = (id: number) => {
    setStaffList(staffList.filter((staff) => staff.id !== id));
  };

  return (
    <div className="page-container py-8 space-y-8">
      {/* Header Halaman */}
      <div>
        <span className="eyebrow text-muted">ORGANIZER WORKSPACE</span>
        <h1 className="type-page text-navy-900 mt-1">Pengaturan Organizer</h1>
        <p className="body-copy text-muted mt-1">
          Kelola identitas Event Organizer, rekening pencairan dana, dan tim gate staff lapangan.
        </p>
      </div>

      <div className="space-y-6">
        {/* 1. SECTION: Profil Organisasi */}
        <div className="card p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="type-subhead text-navy-900 text-lg">Profil Organisasi</h2>
            <p className="body-copy text-muted text-xs mt-0.5">
              Identitas ini akan tampil pada halaman detail event dan e-ticket pembeli.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Nama Organisasi / EO</label>
              <input
                type="text"
                className="input"
                value={organizer.orgName}
                onChange={(e) => setOrganizer({ ...organizer, orgName: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Email Resmi EO</label>
              <input
                type="email"
                className="input"
                value={organizer.orgEmail}
                onChange={(e) => setOrganizer({ ...organizer, orgEmail: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="label">Deskripsi Singkat</label>
            <textarea
              className="input min-h-[90px]"
              value={organizer.orgDescription}
              onChange={(e) => setOrganizer({ ...organizer, orgDescription: e.target.value })}
            />
          </div>

          <div className="flex justify-end pt-2">
            <button type="button" className="btn-primary">
              Simpan Profil Organisasi
            </button>
          </div>
        </div>

        {/* 2. SECTION: Rekening Payout */}
        <div className="card p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="type-subhead text-navy-900 text-lg">Rekening Payout</h2>
              <p className="body-copy text-muted text-xs mt-0.5">
                Rekening tujuan untuk pencairan hasil penjualan tiket event Anda.
              </p>
            </div>
            <span className="inline-flex w-fit items-center rounded-full bg-gold-100 px-3 py-1 text-xs font-semibold text-gold-600">
              Terverifikasi
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label">Nama Bank</label>
              <select
                className="input"
                value={organizer.bankName}
                onChange={(e) => setOrganizer({ ...organizer, bankName: e.target.value })}
              >
                <option value="BCA">BCA</option>
                <option value="Mandiri">Mandiri</option>
                <option value="BNI">BNI</option>
                <option value="BRI">BRI</option>
                <option value="CIMB Niaga">CIMB Niaga</option>
              </select>
            </div>
            <div>
              <label className="label">Nomor Rekening</label>
              <input
                type="text"
                className="input"
                value={organizer.accountNumber}
                onChange={(e) => setOrganizer({ ...organizer, accountNumber: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Nama Pemilik Rekening</label>
              <input
                type="text"
                className="input"
                value={organizer.accountHolderName}
                onChange={(e) =>
                  setOrganizer({ ...organizer, accountHolderName: e.target.value })
                }
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button type="button" className="btn-primary">
              Simpan Rekening Payout
            </button>
          </div>
        </div>

        {/* 3. SECTION: Manajemen Gate Staff */}
        <div className="card p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="type-subhead text-navy-900 text-lg">Manajemen Gate Staff</h2>
            <p className="body-copy text-muted text-xs mt-0.5">
              Kelola petugas lapangan yang memiliki akses untuk memindai QR code tiket saat acara berlangsung.
            </p>
          </div>

          <form onSubmit={handleAddStaff} className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="w-full sm:flex-1">
              <label className="label">Email Akun Staff</label>
              <input
                type="email"
                className="input"
                placeholder="petugas@example.com"
                value={newStaff.email}
                onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                required
              />
            </div>
            <div className="w-full sm:w-64">
              <label className="label">Penugasan Gate</label>
              <input
                type="text"
                className="input"
                placeholder="Contoh: Gate VIP / Pintu Masuk A"
                value={newStaff.gate}
                onChange={(e) => setNewStaff({ ...newStaff, gate: e.target.value })}
                required
              />
            </div>
            <button type="submit" className="btn-primary w-full sm:w-auto h-[42px]">
              Tambah Staff
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-canvas border-b border-line">
                  <th className="th">Petugas</th>
                  <th className="th">Penugasan Gate</th>
                  <th className="th">Status</th>
                  <th className="th text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {staffList.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="td text-center text-muted py-8">
                      Belum ada gate staff yang terdaftar.
                    </td>
                  </tr>
                ) : (
                  staffList.map((staff) => (
                    <tr key={staff.id} className="table-row">
                      <td className="td">
                        <div className="font-semibold text-navy-900">{staff.name}</div>
                        <div className="text-xs text-muted">{staff.email}</div>
                      </td>
                      <td className="td">
                        <span className="chip">{staff.gate}</span>
                      </td>
                      <td className="td">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${
                            staff.active
                              ? 'bg-success-soft text-success'
                              : 'bg-danger-soft text-danger'
                          }`}
                        >
                          {staff.active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="td text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleStaffActive(staff.id)}
                          className="btn-outline btn-sm"
                        >
                          {staff.active ? 'Nonaktifkan' : 'Aktifkan'}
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