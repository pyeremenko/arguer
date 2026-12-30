import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { ThemeProvider } from "next-themes";
import { Header } from "@/components/header";
import "./globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "cyrillic"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin", "cyrillic"] });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app");
  return { title: t("name"), description: t("description"), robots: { index: false } };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang={await getLocale()}
      className={`${sans.variable} ${mono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider>
          <ThemeProvider attribute="class" disableTransitionOnChange>
            <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:m-2 focus:rounded-lg focus:bg-background focus:p-3 focus:underline">{(await getTranslations("header"))("skip")}</a>
            <Header />
            <main id="main" tabIndex={-1} className="outline-none grid w-full grid-cols-[minmax(1rem,1fr)_minmax(0,46rem)_minmax(1rem,1fr)] content-start gap-y-4 py-8 *:col-start-2">
              {children}
            </main>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
