"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import { authApi } from "@/lib/services";
import type { AuthUser } from "@/types";

const SHOWCASE_STATS = [
  { value: "420+", label: "Buildings onboarded" },
  { value: "6,800+", label: "Tenants managed" },
  { value: "99.9%", label: "Billing reliability" },
];

const SHOWCASE_IMAGES = [
  {
    src: "https://images.unsplash.com/photo-1460317442991-0ec209397118?w=900&q=85&auto=format&fit=crop",
    alt: "Modern city apartment towers",
    span: "col-span-2",
  },
  {
    src: "https://images.unsplash.com/photo-1494526585095-c41746248156?w=700&q=85&auto=format&fit=crop",
    alt: "Modern residential exterior",
    span: "",
  },
  {
    src: "https://images.unsplash.com/photo-1484154218962-a197022b5858?w=700&q=85&auto=format&fit=crop",
    alt: "Curated apartment interior",
    span: "",
  },
  {
    src: "https://images.unsplash.com/photo-1560185008-b033106af5c3?w=900&q=85&auto=format&fit=crop",
    alt: "Elegant property facade",
    span: "col-span-2",
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ identifier: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await authApi.login(form);
      if (!res.success) {
        setError(res.message);
        return;
      }
      const user = res.data as AuthUser;
      login(user);
      const routes: Record<string, string> = {
        TENANT: "/dashboard/tenant",
        AGENT: "/dashboard/agent",
        OWNER: "/dashboard/owner",
        SUPER_ADMIN: "/dashboard/admin",
        ADMIN: "/dashboard/admin",
      };
      router.push(routes[user.role] ?? "/auth/login");
    } catch {
      setError("Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.08fr_0.92fr] bg-slate-950">
      <section className="relative hidden overflow-hidden lg:flex lg:flex-col">
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1613977257365-aaae5a9817ff?w=1700&q=90&auto=format&fit=crop"
            alt="Aerial property management cityscape"
            fill
            priority
            className="object-cover"
          />
          <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(2,6,23,0.92),rgba(15,23,42,0.72),rgba(3,37,65,0.76))]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_22%,rgba(14,165,233,0.28),transparent_42%),radial-gradient(circle_at_88%_76%,rgba(37,99,235,0.25),transparent_45%)]" />
        </div>

        <div className="relative z-10 flex items-center justify-between px-12 pt-10">
          <div className="rounded-2xl border border-white/15 bg-white/10 px-6 py-4 backdrop-blur-md shadow-2xl shadow-slate-950/40">
            <Image src="/joetech-logo-white.svg" alt="JoeTech-Hub Solutions Ltd" width={250} height={64} priority />
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/30 bg-emerald-300/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-emerald-100">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Portfolio intelligence live
          </span>
        </div>

        <div className="relative z-10 flex-1 px-12 py-10">
          <div className="max-w-xl space-y-7">
            <p className="text-xs font-bold uppercase tracking-[0.35em] text-cyan-300/90">
              Intelligent rental operations
            </p>
            <h1 className="text-5xl font-bold leading-[1.05] tracking-tight text-white">
              Manage properties with
              <span className="block bg-gradient-to-r from-cyan-300 via-sky-300 to-blue-300 bg-clip-text text-transparent">
                clarity, speed, and control.
              </span>
            </h1>
            <p className="max-w-lg text-lg leading-8 text-slate-200/85">
              RentEase helps teams centralize leases, automate billing workflows, and deliver responsive tenant experiences from one modern control center.
            </p>

            <div className="grid grid-cols-3 gap-3 pt-2">
              {SHOWCASE_STATS.map((item) => (
                <article
                  key={item.label}
                  className="rounded-2xl border border-white/10 bg-white/10 p-4 text-center backdrop-blur-md transition duration-300 hover:-translate-y-1 hover:bg-white/15"
                >
                  <p className="text-2xl font-bold text-white">{item.value}</p>
                  <p className="mt-1 text-xs leading-4 text-slate-200/75">{item.label}</p>
                </article>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2.5 rounded-3xl">
              {SHOWCASE_IMAGES.map((image) => (
                <div
                  key={image.alt}
                  className={`group relative h-28 overflow-hidden rounded-2xl ${image.span}`}
                >
                  <Image
                    src={image.src}
                    alt={image.alt}
                    fill
                    sizes="(max-width: 1280px) 140px, 220px"
                    className="object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/45 to-transparent" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="relative z-10 px-12 pb-8 text-xs text-slate-300/65">
          © {new Date().getFullYear()} JoeTech-Hub Solutions Ltd · Product by{" "}
          <a
            href="https://www.joetech-hub.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-white"
          >
            joetech-hub.com
          </a>
        </p>
      </section>

      <section className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[linear-gradient(160deg,#eff6ff_0%,#f8fafc_42%,#ffffff_100%)] px-6 py-12 sm:px-8 lg:px-10">
        <div className="absolute -top-20 -right-20 h-72 w-72 rounded-full bg-blue-200/30 blur-3xl" />
        <div className="absolute -bottom-16 -left-14 h-64 w-64 rounded-full bg-cyan-200/30 blur-3xl" />

        <div className="relative z-10 w-full max-w-md">
          <div className="mb-7 lg:hidden">
            <Image src="/joetech-logo.svg" alt="JoeTech-Hub Solutions Ltd" width={220} height={58} priority />
          </div>

          <div className="rounded-[2rem] border border-white/75 bg-white/95 p-8 shadow-[0_30px_80px_rgba(15,23,42,0.14)] backdrop-blur-xl sm:p-10">
            <div className="mb-7">
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-sky-700">Secure sign in</p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Welcome back</h1>
              <p className="mt-2 text-sm leading-6 text-slate-500">Sign in to your RentEase workspace to manage occupancy, billing, and maintenance operations.</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Email or Phone Number
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                    <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                    </svg>
                  </span>
                  <input
                    type="text"
                    required
                    value={form.identifier}
                    onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                    className="w-full border border-slate-200 rounded-2xl pl-9 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent bg-slate-50 placeholder:text-slate-400 transition"
                    placeholder="you@example.com or 0712345678"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                    <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                    </svg>
                  </span>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full border border-slate-200 rounded-2xl pl-9 pr-10 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent bg-slate-50 placeholder:text-slate-400 transition"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600"
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    )}
                  </button>
                </div>
                <div className="mt-2 flex justify-end">
                  <Link
                    href="/auth/forgot-password"
                    className="text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 text-red-600 text-sm bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                  <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-2xl bg-[linear-gradient(135deg,#0ea5e9_0%,#2563eb_45%,#1d4ed8_100%)] py-3 text-sm font-semibold text-white transition-all shadow-lg shadow-sky-200/70 hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    Signing in…
                  </>
                ) : (
                  "Sign In Securely"
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-gray-500">
              Need an account?{" "}
              <Link href="/auth/register" className="text-blue-600 hover:text-blue-700 font-semibold hover:underline">
                Request access
              </Link>
            </p>
          </div>

          <p className="mt-6 text-center text-xs text-gray-400">
            Powered by{" "}
            <a
              href="https://www.joetech-hub.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-gray-500 underline underline-offset-2 hover:text-gray-700"
            >
              JoeTech-Hub Solutions Ltd
            </a>
          </p>
        </div>
      </section>
    </div>
  );
}
