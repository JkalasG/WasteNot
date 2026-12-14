import type { MetadataRoute } from "next";
import { getTranslations } from "next-intl/server";

/** Lets the phone add WasteNot to the home screen. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const t = await getTranslations("meta");

  return {
    name: t("title"),
    short_name: t("title"),
    description: t("description"),
    start_url: "/",
    display: "standalone",
    background_color: "#f8f9fa",
    theme_color: "#1b4332",
    icons: [192, 512].map((size) => ({ src: `/icons/${size}.png`, sizes: `${size}x${size}`, type: "image/png" })),
  };
}
