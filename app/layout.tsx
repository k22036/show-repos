import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "公開リポジトリ | Show Repos",
  description: "GitHub ユーザーの公開リポジトリを一覧で閲覧できます。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
