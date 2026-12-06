import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Osiris — The Market Eye",
  description: "Evidence-first market intelligence network.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
