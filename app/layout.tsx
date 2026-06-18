import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";

export const metadata: Metadata = {
  title: "RentEase Rental Management",
  description: "RentEase property management platform by JoeTech-Hub Solutions Ltd",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>

        {/* WhatsApp floating button */}
        <a
          href="https://wa.me/254722559351"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with us on WhatsApp"
          className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] shadow-[0_4px_24px_rgba(37,211,102,0.45)] transition hover:scale-110 hover:shadow-[0_6px_30px_rgba(37,211,102,0.6)] active:scale-95"
        >
          <svg viewBox="0 0 32 32" className="h-8 w-8 fill-white" xmlns="http://www.w3.org/2000/svg">
            <path d="M16 2C8.28 2 2 8.28 2 16c0 2.45.65 4.75 1.78 6.74L2 30l7.47-1.96A13.93 13.93 0 0016 30c7.72 0 14-6.28 14-14S23.72 2 16 2zm0 25.5c-2.18 0-4.22-.6-5.97-1.64l-.43-.26-4.47 1.17 1.19-4.34-.28-.45A11.47 11.47 0 014.5 16C4.5 9.6 9.6 4.5 16 4.5S27.5 9.6 27.5 16 22.4 27.5 16 27.5zm6.29-8.58c-.34-.17-2.03-1-2.35-1.11-.32-.12-.55-.17-.78.17-.23.34-.89 1.11-.09 1.34.28.11 1.54.8 1.91.97.6.26 1.13.22 1.54-.13.24-.2.63-.64.86-1.08.17-.34.09-.64-.04-.8-.13-.16-.34-.23-.57-.28-.13-.04-.4-.07-.57-.14zM16 10.63c-.04-.89-.11-5.2 2.26-7.34.84-.76 2.02-1.17 3.22-1.17.47 0 .93.06 1.36.17l-.44.64c-.31-.07-.64-.11-.97-.11-.9 0-1.79.33-2.43.94-1.9 1.74-1.84 5.66-1.79 6.48l.01.2c.04.5-.03.99-.2 1.4l-.01.03c-.11.26-.26.49-.43.69l-.43.53.03.04c.26.26.54.49.86.64.31.16.66.24 1.02.24.56 0 1.1-.14 1.57-.41l.49-.29-.49-.77c-.29.17-.61.27-.96.27-.23 0-.44-.04-.64-.13a2.27 2.27 0 01-.54-.36l.31-.4c.22-.27.39-.57.49-.9.04-.16.07-.33.09-.5z" />
          </svg>
        </a>
      </body>
    </html>
  );
}
