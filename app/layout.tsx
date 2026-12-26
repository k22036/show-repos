import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Public Repositories | Show Repos",
  description: "Browse public repositories for a GitHub user.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
