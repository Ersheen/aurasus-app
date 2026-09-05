import type { Metadata } from "next";
import { Inter, Space_Grotesk, Space_Mono } from "next/font/google";
import "./globals.css";
import TopBar from "@/src/components/TopBar";
import SideNav from "@/src/components/SideNav";
import BottomNav from "@/src/components/BottomNav";
import ComposerProvider from "@/src/components/ComposerProvider";
import AuthProvider from "@/src/components/AuthProvider";
import { Toaster } from "react-hot-toast";
import { Analytics } from "@vercel/analytics/next";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "AURASUS",
  description: "Anonymous Sealed social feed — share your unfiltered truth",
  icons: {
    icon: [
      { url: "/icon.jpeg", type: "image/jpeg" },
    ],
    shortcut: "/icon.jpeg",
    apple: "/icon.jpeg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${spaceMono.variable} ${inter.variable} dark h-full antialiased`}
    >
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
          rel="stylesheet"
        />
      </head>
      <body
        className={`${spaceGrotesk.variable} ${spaceMono.variable} ${inter.variable} min-h-screen bg-background font-body-md text-on-surface antialiased`}
      >
        <AuthProvider>
          <ComposerProvider>
            <TopBar />
            <SideNav />
            <main className="min-h-screen pb-24 pt-16 md:pb-8 lg:pl-64">
              {children}
            </main>
            <BottomNav />
          </ComposerProvider>
        </AuthProvider>
        <Analytics />
        <Toaster position="top-center" containerStyle={{ top: 80 }} toastOptions={{
          style: {
            background: '#1a1a1a',
            color: '#fff',
            border: '1px solid rgba(0, 240, 255, 0.2)',
          },
        }} />
      </body>
    </html>
  );
}
