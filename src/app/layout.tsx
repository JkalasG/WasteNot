import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { AppHeader } from "@/components/AppHeader";
import { FeatureAside, PitchAside } from "@/components/DesktopAside";
import { FrameBridge } from "@/components/FrameBridge";
import { JudgeBack } from "@/components/JudgeBack";
import { ScrollReset } from "@/components/ScrollReset";
import { StatusBar } from "@/components/StatusBar";
import { TabBar } from "@/components/TabBar";
import { ViewToggle, type View } from "@/components/ViewToggle";
import { tabsFor } from "@/components/sections";
import { getCurrentBusiness } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return {
    title: t("title"),
    description: t("description"),
    appleWebApp: { capable: true, title: "WasteNot", statusBarStyle: "black-translucent" },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#1b4332" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("nav");
  const business = await getCurrentBusiness();
  const view: View = (await cookies()).get("wn-view")?.value === "web" ? "web" : "phone";
  const tabs = tabsFor(business?.role).map(({ key, href, icon, also }) => ({ href, icon, also, label: t(key) }));

  return (
    <html lang={await getLocale()}>
      <body data-view={view}>
        <NextIntlClientProvider>
          <ViewToggle initial={view} />
          {isDemoMode() && <JudgeBack />}
          {isDemoMode() && <FrameBridge />}
          <div className="stage">
            <div className="stage-row">
              <PitchAside />
              <div className="phone">
                <div className="notch" aria-hidden="true" />
                <div className="screen">
                  <StatusBar />
                  <div className="scroller">
                    <AppHeader />
                    <main className="px-4 pt-4 pb-28">{children}</main>
                  </div>
                  <TabBar tabs={tabs} label={t("main")} />
                  <ScrollReset />
                </div>
              </div>
              <FeatureAside />
            </div>
          </div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
