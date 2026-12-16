import type { Metadata } from "next";
import { RegisterForm, type RegisterRole } from "@/components/forms/register-form";

export const metadata: Metadata = {
  title: "Daftar",
  description: "Daftar gratis sebagai customer atau event organizer di Tiquet.",
};

function parseRole(raw?: string): RegisterRole | undefined {
  if (raw === "customer" || raw === "organizer") return raw;
  return undefined;
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const { role } = await searchParams;
  const validRole = parseRole(role);

  return <RegisterForm key={validRole ?? "choose"} initialRole={validRole} />;
}
