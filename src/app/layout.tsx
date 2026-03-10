import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Last Bite — Never Lose Your Food Budget",
  description: "Track your Cibus/10bis employee food budget and get reminders before it expires.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased font-sans">
        {children}
      </body>
    </html>
  );
}
