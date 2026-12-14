"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/input";
import { useAuth } from "@/components/providers/auth-provider";
import { getApiErrorMessage, saveTokensToStorage } from "@/lib/api";
import { organizerSignInRoute } from "@/lib/organizer-access";
import { getPrimaryRole, resolvePostLoginPath } from "@/lib/roles";
import { loginRequest, toSessionUser } from "@/services/authServices";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const { setUser } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    if (!email || !password) {
      setErrorMsg("Email dan password wajib diisi.");
      return;
    }
    if (!emailPattern.test(email)) {
      setErrorMsg("Format email belum benar.");
      return;
    }
    if (password.length < 6) {
      setErrorMsg("Password minimal 6 karakter.");
      return;
    }

    setIsLoading(true);
    setErrorMsg("");
    try {
      const data = await loginRequest({ email, password });
      const user = toSessionUser(data.user);
      saveTokensToStorage(data.access_token, data.refresh_token);
      setUser(user);

      // `next` hanya dipakai bila masih berada di area role user. Organizer
      // tidak boleh terlempar ke halaman customer hanya karena `next=/events`.
      const destination =
        getPrimaryRole(user) === "organizer"
          ? await organizerSignInRoute()
          : resolvePostLoginPath(next || formData.get("next"), user);

      router.push(destination);
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, "Email atau password salah."));
      setIsLoading(false);
    }
  }

  return (
    <div className="w-full">
      <h1 className="type-page text-navy-900">Selamat datang kembali!</h1>
      <p className="body-copy mt-1 text-muted">
        Masuk untuk melanjutkan ke akun{" "}
        <span className="font-semibold text-navy-900">Tiquet</span>.
      </p>

      {errorMsg && (
        <Alert tone="danger" className="mt-3">
          {errorMsg}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        {next && <input type="hidden" name="next" value={next} />}

        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="nama@email.com"
          />
        </Field>

        <Field label="Password" htmlFor="password">
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              placeholder="Minimal 6 karakter"
              className="pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted transition hover:text-navy-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-900/20"
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              aria-pressed={showPassword}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </Field>

        <div className="flex items-center justify-between gap-3 text-xs sm:text-sm">
          <label className="flex items-center gap-2 text-muted">
            <Checkbox type="checkbox" name="remember" /> Ingat saya
          </label>
          <Link
            href="/forgot-password"
            className="font-semibold text-navy-900 underline-offset-4 transition hover:text-navy-600 hover:underline"
          >
            Lupa sandi?
          </Link>
        </div>

        <Button type="submit" disabled={isLoading} className="w-full">
          {isLoading ? "Memproses..." : "Masuk"}{" "}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>

      <p className="mt-4 text-center text-xs text-muted sm:text-sm">
        Belum punya akun?{" "}
        <Link
          href="/register"
          className="font-semibold text-navy-900 underline-offset-4 transition hover:text-navy-600 hover:underline"
        >
          Daftar gratis
        </Link>
      </p>

      <p className="mt-2 text-center text-xs text-muted">
        Punya tiket tanpa akun?{" "}
        <Link
          href="/guest/access"
          className="font-semibold text-navy-900 underline-offset-4 transition hover:text-navy-600 hover:underline"
        >
          Akses Tiket Saya sebagai tamu
        </Link>
      </p>
    </div>
  );
}
