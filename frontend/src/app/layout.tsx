import type { Metadata } from "next";
import { Libre_Franklin } from "next/font/google";
import "./globals.css";

const franklin = Libre_Franklin({ variable: "--font-ui", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Create a legal document | Prelegal",
  description: "Create a legal document by chatting with AI, and download it as a PDF.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={franklin.variable}>
      <body>{children}</body>
    </html>
  );
}
