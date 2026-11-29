import type { Metadata } from "next";
import { Inter, Kaushan_Script, Outfit } from "next/font/google";
import { AuthProvider } from "@/components/auth-provider";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"] });
const kaushan = Kaushan_Script({ variable: "--font-kaushan", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: { default: "GYM-STEP — Train with the best", template: "%s · GYM-STEP" },
  description:
    "Find elite personal trainers, follow their video programs, and book 1:1 coaching sessions.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${inter.variable} ${outfit.variable} ${kaushan.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Apply the saved theme and its theme-color meta (read by ThemeToggle) before paint; dark is the default */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{document.documentElement.dataset.theme=localStorage.getItem("theme")||"dark"}catch(e){}document.head.appendChild(Object.assign(document.createElement("meta"),{name:"theme-color",content:document.documentElement.dataset.theme==="dark"?"#0a0a0a":"#ffffff"}))`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
