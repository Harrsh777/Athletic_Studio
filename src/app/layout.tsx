import type { Metadata } from "next";
import "./globals.css";
import { GymProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "Athletic Studio — Gym Management & Wellness Platform",
  description:
    "Unified gym management web app with Admin Portal and Customer Portal sharing a single real-time database.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Sofia+Sans+Extra+Condensed:wght@700;800;900&family=Sofia+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="font-sans">
        <GymProvider>{children}</GymProvider>
      </body>
    </html>
  );
}
