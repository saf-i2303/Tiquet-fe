import { redirect } from "next/navigation";

/**
 * Halaman pengaturan lama berisi data contoh. Preferensi akun customer
 * sepenuhnya dikelola di halaman profil agar tidak ada dua sumber data.
 */
export default function SettingsPage() {
  redirect("/profile");
}
