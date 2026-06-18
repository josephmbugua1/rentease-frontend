"use client";

import { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

const featureCards = [
  {
    title: "Portfolio Command Center",
    text: "View properties, occupancy, leases, and invoices from one operational dashboard.",
  },
  {
    title: "Automated Billing Discipline",
    text: "Track rent cycles, payment status, and billing activity with fewer manual follow-ups.",
  },
  {
    title: "Maintenance That Moves Fast",
    text: "Capture requests, assign responsibility, and keep tenants informed in one workflow.",
  },
  {
    title: "Role-Specific Workspaces",
    text: "Give tenants, agents, owners, admins, and super admins purpose-built access.",
  },
];

const highlightMetrics = [
  { label: "Unified records", value: "Properties + Units" },
  { label: "Decision speed", value: "Live visibility" },
  { label: "Operational trust", value: "Role based controls" },
];

const workflowSteps = [
  "Onboard teams and tenants with secure account flows.",
  "Manage lease lifecycle and recurring billing activity.",
  "Handle maintenance and updates without communication gaps.",
  "Monitor cash flow and performance across your portfolio.",
];

export default function HomePage() {
  const { user, isReady } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isReady || !user) {
      return;
    }

    const routes: Record<string, string> = {
      TENANT: "/dashboard/tenant",
      AGENT: "/dashboard/agent",
      OWNER: "/dashboard/owner",
      ADMIN: "/dashboard/admin",
      SUPER_ADMIN: "/dashboard/admin",
    };
    router.replace(routes[user.role] ?? "/auth/login");
  }, [user, isReady, router]);

  if (!isReady || user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_20%_20%,rgba(56,189,248,0.2),transparent_45%),linear-gradient(180deg,#0f172a_0%,#020617_100%)] px-6 font-sans">
        <div className="animate-rise w-full max-w-md rounded-3xl border border-white/15 bg-white/10 px-8 py-9 text-center text-slate-100 backdrop-blur-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-200/90">RentEase</p>
          <h1 className="mt-3 text-2xl font-semibold">Preparing your workspace</h1>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            We are loading your session and routing you to the right dashboard.
          </p>
          <div className="mx-auto mt-6 h-2 w-44 overflow-hidden rounded-full bg-white/20">
            <span className="block h-full w-1/2 animate-[loadingBar_1.2s_ease-in-out_infinite] rounded-full bg-cyan-300" />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative overflow-x-hidden bg-[#f3efe7] font-sans text-slate-900">
      <div className="absolute inset-x-0 top-0 -z-10 h-[38rem] bg-[radial-gradient(circle_at_20%_18%,rgba(251,146,60,0.24),transparent_44%),radial-gradient(circle_at_85%_12%,rgba(34,197,94,0.2),transparent_38%),linear-gradient(180deg,#f3efe7_0%,#f9f6f0_100%)]" />

      <section className="mx-auto w-full max-w-7xl px-6 pb-24 pt-10 sm:px-8 lg:px-10 lg:pb-28 lg:pt-12">
        <nav className="mb-12 flex items-center justify-between rounded-3xl border border-[#d6cfbf] bg-[#fffdf8]/85 px-5 py-4 shadow-[0_10px_35px_rgba(47,32,10,0.08)] backdrop-blur-md sm:px-7">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border border-[#e8ddca] bg-white px-3 py-2 shadow-sm">
              <Image
                src="/joetech-logo.svg"
                alt="JoeTech Hub"
                width={138}
                height={36}
                priority
              />
            </div>
            <span className="hidden text-sm font-semibold tracking-wide text-slate-600 sm:inline">Rental Operations Platform</span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/auth/login"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-500"
            >
              Sign in
            </Link>
            <Link
              href="/auth/register"
              className="rounded-xl bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(15,118,110,0.3)] transition hover:translate-y-[-1px] hover:bg-[#0d665f]"
            >
              Start now
            </Link>
          </div>
        </nav>

        <div className="grid gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
          <div className="space-y-8">
            <p className="inline-flex rounded-full border border-[#d7cfbf] bg-[#fff7e7] px-4 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-[#8a4b1f]">
              Built for ambitious property teams
            </p>

            <h1 className="max-w-2xl font-serif text-5xl leading-[1.02] text-[#1f2937] sm:text-6xl lg:text-7xl">
              Turn rental management into a premium client experience.
            </h1>

            <p className="max-w-xl text-lg leading-8 text-slate-600 sm:text-xl">
              RentEase gives your team one reliable system for tenant onboarding, lease execution, billing, maintenance, and portfolio reporting.
            </p>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/auth/register"
                className="rounded-2xl bg-[#1d4ed8] px-6 py-3 text-sm font-semibold text-white shadow-[0_12px_26px_rgba(37,99,235,0.35)] transition hover:translate-y-[-1px] hover:bg-[#1e40af]"
              >
                Create your workspace
              </Link>
              <Link
                href="/auth/login"
                className="rounded-2xl border border-[#bfc4cc] bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-500"
              >
                Explore dashboards
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {highlightMetrics.map((item) => (
                <div
                  key={item.label}
                  className="animate-rise rounded-2xl border border-[#ddd4c3] bg-[#fffcf5] px-4 py-4 shadow-[0_8px_24px_rgba(62,38,10,0.07)]"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{item.label}</p>
                  <p className="mt-2 text-lg font-semibold text-slate-800">{item.value}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative">
            <div className="absolute -left-6 top-4 hidden h-24 w-24 rounded-full bg-[#fdba74]/35 blur-2xl sm:block" />
            <div className="absolute -right-5 bottom-2 hidden h-28 w-28 rounded-full bg-[#86efac]/35 blur-2xl sm:block" />

            <div className="relative animate-rise rounded-[2rem] border border-[#d9cfbe] bg-[#fffef9] p-5 shadow-[0_24px_60px_rgba(55,35,10,0.15)]">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#0f766e]">Live dashboard</p>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  Real-time
                </span>
              </div>
              <div className="overflow-hidden rounded-xl border border-[#e8dfcf] shadow-sm">
                <Image
                  src="/dashboard-preview.svg"
                  alt="RentEase dashboard showing portfolio stats, revenue chart and tenant list"
                  width={680}
                  height={440}
                  className="w-full object-cover"
                  priority
                />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {featureCards.slice(0, 2).map((feature) => (
                  <div key={feature.title} className="rounded-xl border border-[#e8dfcf] bg-[#fffcf6] px-3 py-3">
                    <p className="text-xs font-semibold text-slate-800">{feature.title}</p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">{feature.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 pb-14 sm:px-8 lg:px-10">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featureCards.map((feature, index) => {
            const icons = ["🏢", "💳", "🔧", "🔐"];
            return (
              <div
                key={feature.title}
                className="animate-rise rounded-2xl border border-[#e0d9cd] bg-white px-5 py-5 shadow-[0_6px_20px_rgba(30,20,8,0.07)]"
                style={{ animationDelay: `${index * 80}ms` }}
              >
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#f0fdf4] text-xl">
                  {icons[index]}
                </div>
                <h3 className="text-sm font-semibold text-slate-800">{feature.title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-slate-500">{feature.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 pb-24 sm:px-8 lg:px-10">
        <div className="grid gap-8 rounded-[2.25rem] border border-[#d4ccc0] bg-[#1f2937] p-8 text-white shadow-[0_24px_60px_rgba(15,23,42,0.35)] md:grid-cols-[0.9fr_1.1fr] md:p-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-sky-200">Operational flow</p>
            <h2 className="mt-4 font-serif text-4xl leading-tight text-white">
              From onboarding to reporting, every step stays connected.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-7 text-slate-300">
              Replace fragmented spreadsheets and message trails with one structured platform your entire property operation can trust.
            </p>
          </div>

          <ol className="space-y-4">
            {workflowSteps.map((step, index) => (
              <li
                key={step}
                className="animate-rise flex items-start gap-4 rounded-2xl border border-white/15 bg-white/5 px-5 py-4"
                style={{ animationDelay: `${index * 110}ms` }}
              >
                <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-300/20 text-sm font-bold text-sky-100">
                  {index + 1}
                </span>
                <span className="text-sm leading-6 text-slate-100">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl overflow-hidden px-6 pb-10 sm:px-8 lg:px-10">
        <div className="relative rounded-[2rem] border border-[#ddd4c3] bg-[#f0fdf4] px-6 py-4">
          <p className="mb-3 text-center text-xs font-semibold uppercase tracking-[0.22em] text-emerald-700">Trusted across residential &amp; commercial portfolios</p>
          <Image
            src="/property-skyline.svg"
            alt="Illustration of diverse property types managed by RentEase"
            width={900}
            height={200}
            className="w-full object-contain"
          />
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 pb-24 sm:px-8 lg:px-10 lg:pb-28">
        <div className="rounded-[2rem] border border-[#d5cebd] bg-[#fffdfa] px-8 py-10 text-center shadow-[0_20px_45px_rgba(30,20,8,0.1)] sm:px-12 sm:py-12">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-slate-500">Ready to elevate your operation</p>
          <h2 className="mt-5 font-serif text-4xl text-slate-800 sm:text-5xl">
            Launch a professional rental workflow today.
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">
            Admin accounts are provisioned by Super Admin users only. Tenants and agents can begin through secure registration and role-based onboarding.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/auth/register"
              className="rounded-2xl bg-[#0f766e] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0d665f]"
            >
              Register tenant or agent
            </Link>
            <Link
              href="/auth/login"
              className="rounded-2xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-500"
            >
              Sign in
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
