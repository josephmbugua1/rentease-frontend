"use client";

import Link from "next/link";
import Image from "next/image";

const STATS = [
  { value: "500+", label: "Properties managed" },
  { value: "3,200+", label: "Active tenants" },
  { value: "99%", label: "Client satisfaction" },
  { value: "24/7", label: "Platform uptime" },
];

const PHOTO_GRID = [
  {
    src: "https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=700&q=85&auto=format&fit=crop",
    alt: "Modern residential building",
    span: "col-span-2",
  },
  {
    src: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=700&q=85&auto=format&fit=crop",
    alt: "Luxury apartment exterior",
    span: "",
  },
  {
    src: "https://images.unsplash.com/photo-1486325212027-8081e485255e?w=700&q=85&auto=format&fit=crop",
    alt: "Property portfolio overview",
    span: "",
  },
  {
    src: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=700&q=85&auto=format&fit=crop",
    alt: "Modern interior living space",
    span: "col-span-2",
  },
];

const TESTIMONIAL = {
  quote:
    "RentEase transformed how we handle 200+ units. Invoicing, maintenance, and tenant communication — all in one place. Our team saves 15 hours a week.",
  author: "Margaret O.",
  role: "Portfolio Manager · Nairobi",
};

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-900 lg:grid lg:grid-cols-[1.1fr_0.9fr]">
      {/* ── LEFT: Photo-driven marketing panel ── */}
      <section className="relative hidden overflow-hidden lg:flex lg:flex-col">
        {/* Hero background photo */}
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1600&q=90&auto=format&fit=crop"
            alt="Aerial view of managed residential complex"
            fill
            priority
            className="object-cover object-center"
          />
          {/* Multi-layer overlay for depth */}
          <div className="absolute inset-0 bg-gradient-to-br from-slate-950/90 via-slate-900/75 to-blue-950/80" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(56,189,248,0.18),transparent_55%)]" />
        </div>

        {/* Top bar */}
        <div className="relative z-10 flex items-center justify-between px-12 pt-10">
          <div className="rounded-2xl border border-white/15 bg-white/10 px-5 py-3.5 backdrop-blur-md shadow-2xl shadow-slate-950/40">
            <Image src="/joetech-logo-white.svg" alt="JoeTech-Hub Solutions Ltd" width={220} height={56} priority />
          </div>
          <div className="flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-4 py-2 text-sm font-medium text-emerald-100 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Trusted by property teams across Kenya
          </div>
        </div>

        {/* Main headline */}
        <div className="relative z-10 flex-1 flex flex-col justify-center px-12 py-10">
          <p className="text-xs font-bold uppercase tracking-[0.4em] text-cyan-300/80 mb-4">
            Enterprise-grade rental management
          </p>
          <h1 className="max-w-lg text-[3.25rem] font-bold leading-[1.06] tracking-tight text-white">
            The smarter way to run your{" "}
            <span className="bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">
              rental portfolio.
            </span>
          </h1>
          <p className="mt-5 max-w-md text-lg leading-8 text-slate-300/85">
            RentEase unifies properties, leases, billing, maintenance, and tenant communications — so your team spends less time on admin and more time on growth.
          </p>

          {/* Stats row */}
          <div className="mt-10 grid grid-cols-4 gap-4">
            {STATS.map(({ value, label }) => (
              <div
                key={label}
                className="rounded-2xl border border-white/10 bg-white/8 p-4 backdrop-blur-md text-center"
              >
                <p className="text-2xl font-bold text-white">{value}</p>
                <p className="mt-1 text-xs text-slate-300/75 leading-4">{label}</p>
              </div>
            ))}
          </div>

          {/* Photo mosaic */}
          <div className="mt-10 grid grid-cols-3 gap-2.5 rounded-3xl overflow-hidden">
            {PHOTO_GRID.map(({ src, alt, span }) => (
              <div
                key={alt}
                className={`relative h-36 overflow-hidden rounded-2xl ${span}`}
              >
                <Image
                  src={src}
                  alt={alt}
                  fill
                  className="object-cover transition duration-500 hover:scale-105"
                  sizes="(max-width: 1280px) 200px, 280px"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 to-transparent" />
              </div>
            ))}
          </div>

          {/* Testimonial */}
          <blockquote className="mt-10 rounded-3xl border border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
            <svg className="mb-3 h-7 w-7 text-cyan-400/70" fill="currentColor" viewBox="0 0 24 24">
              <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z" />
            </svg>
            <p className="text-base leading-7 text-slate-200/90 italic">{TESTIMONIAL.quote}</p>
            <footer className="mt-4 flex items-center gap-3">
              <div className="h-9 w-9 rounded-full bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-white text-sm font-bold">
                {TESTIMONIAL.author[0]}
              </div>
              <div>
                <p className="text-sm font-semibold text-white">{TESTIMONIAL.author}</p>
                <p className="text-xs text-slate-400">{TESTIMONIAL.role}</p>
              </div>
            </footer>
          </blockquote>
        </div>

        {/* Footer */}
        <div className="relative z-10 px-12 pb-8 text-xs text-slate-400/60">
          © {new Date().getFullYear()} JoeTech-Hub Solutions Ltd · Product by{" "}
          <a
            href="https://www.joetech-hub.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-slate-200"
          >
            joetech-hub.com
          </a>
        </div>
      </section>

      {/* ── RIGHT: Invitation / access card ── */}
      <section className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[linear-gradient(160deg,#f0f9ff_0%,#e8f0fe_40%,#f8fafc_100%)] px-6 py-14 sm:px-10">
        {/* Decorative blobs */}
        <div className="absolute -top-20 -right-20 h-72 w-72 rounded-full bg-blue-200/40 blur-3xl" />
        <div className="absolute bottom-0 left-0 h-56 w-56 rounded-full bg-cyan-200/30 blur-3xl" />
        <div className="absolute top-1/2 right-10 h-40 w-40 rounded-full bg-indigo-200/25 blur-2xl" />

        <div className="relative z-10 w-full max-w-sm">
          {/* Logo — mobile only */}
          <div className="mb-8 flex justify-center lg:hidden">
            <div className="inline-flex rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-lg shadow-slate-200/60">
              <Image src="/joetech-logo.svg" alt="JoeTech-Hub Solutions Ltd" width={200} height={52} priority />
            </div>
          </div>

          {/* Property photo strip */}
          <div className="mb-6 grid grid-cols-3 gap-2 overflow-hidden rounded-2xl">
            {[
              "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=400&q=80&auto=format&fit=crop",
              "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=400&q=80&auto=format&fit=crop",
              "https://images.unsplash.com/photo-1583608205776-bfd35f0d9f83?w=400&q=80&auto=format&fit=crop",
            ].map((src, i) => (
              <div key={i} className="relative h-20 overflow-hidden rounded-xl">
                <Image
                  src={src}
                  alt="Property"
                  fill
                  className="object-cover"
                  sizes="120px"
                />
              </div>
            ))}
          </div>

          {/* Main card */}
          <div className="rounded-[2rem] border border-white/80 bg-white/95 shadow-[0_32px_80px_rgba(15,23,42,0.13)] backdrop-blur-xl">
            {/* Card hero photo */}
            <div className="relative h-36 w-full overflow-hidden rounded-t-[2rem]">
              <Image
                src="https://images.unsplash.com/photo-1448630360428-65456885c650?w=900&q=85&auto=format&fit=crop"
                alt="Modern residential complex"
                fill
                className="object-cover object-center"
                sizes="480px"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-slate-900/20 to-slate-900/70" />
              <div className="absolute bottom-4 left-5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md border border-white/20">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Platform live · Kenya
                </span>
              </div>
            </div>

            <div className="p-8">
              {/* Lock badge */}
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200 shadow-inner">
                  <svg className="h-5 w-5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                  </svg>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-sky-600">Access by invitation</p>
                  <h1 className="text-xl font-bold text-slate-950">Self-registration is disabled</h1>
                </div>
              </div>

              <p className="text-sm leading-6 text-slate-500">
                Accounts are created by an administrator or agent. Contact your property manager to receive your login credentials.
              </p>

              {/* Contact card */}
              <div className="mt-5 overflow-hidden rounded-2xl border border-slate-100 bg-gradient-to-br from-slate-50 to-blue-50/50">
                <div className="border-b border-slate-100 px-5 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Get in touch</p>
                </div>
                <div className="divide-y divide-slate-100">
                  <a
                    href="mailto:info@joetetch-hub"
                    className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-sky-50 group"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-600 group-hover:bg-sky-600 group-hover:text-white transition">
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400">Email</p>
                      <p className="text-sm font-semibold text-slate-700">info@joetetch-hub</p>
                    </div>
                    <svg className="ml-auto h-4 w-4 text-slate-300 group-hover:text-sky-500 transition" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                    </svg>
                  </a>
                  <a
                    href="tel:+254722559351"
                    className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-sky-50 group"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition">
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400">Phone / WhatsApp</p>
                      <p className="text-sm font-semibold text-slate-700">0722 559 351</p>
                    </div>
                    <svg className="ml-auto h-4 w-4 text-slate-300 group-hover:text-emerald-500 transition" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                    </svg>
                  </a>
                </div>
              </div>

              {/* CTA */}
              <Link
                href="/auth/login"
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0369a1_0%,#2563eb_52%,#1d4ed8_100%)] px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-sky-200/60 transition hover:-translate-y-0.5 hover:shadow-xl"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
                </svg>
                Sign In to Your Account
              </Link>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-5 text-xs text-slate-400">
                <span>Have credentials already?</span>
                <Link href="/auth/login" className="font-semibold text-sky-600 hover:underline">Sign in →</Link>
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-400">
            Powered by{" "}
            <a
              href="https://www.joetech-hub.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-slate-500 underline underline-offset-2 hover:text-slate-700"
            >
              JoeTech-Hub Solutions Ltd
            </a>
          </p>
        </div>
      </section>
    </div>
  );
}
