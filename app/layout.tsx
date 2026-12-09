import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import BottomNav from "@/components/BottomNav";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { LanguageProvider } from "@/components/providers/LanguageProvider";
import "./globals.css";

const thai = Noto_Sans_Thai({
  variable: "--font-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: { default: "ส้มดี SomDee – ตรวจโรคใบและผลส้ม", template: "%s | ส้มดี SomDee" },
  description: "ตรวจวินิจฉัยโรคใบส้มและผลส้มด้วย AI บนมือถือ พร้อมคำแนะนำการป้องกันและรักษา",
  applicationName: "ส้มดี",
  appleWebApp: { capable: true, title: "ส้มดี", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1c6a30",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${thai.variable} antialiased`}>
      <body className="min-h-[100dvh] font-sans">
        <LanguageProvider>
          <AuthProvider>
            <div className="mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col">
              <main className="flex flex-1 flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
                {children}
              </main>
            </div>
            <BottomNav />
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
