import { asset } from "@/lib/asset";
import type { MetadataRoute } from "next";

// Required for static export.
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MotorsportVerse",
    short_name: "MotorsportVerse",
    description: "Explore motorsport results, compare competitors and review AI forecasts across seasons.",
    start_url: ".",
    display: "browser",
    background_color: "#060910",
    theme_color: "#e7102f",
    icons: [{ src: asset("/brand/favicon.svg"), sizes: "any", type: "image/svg+xml" }],
  };
}
