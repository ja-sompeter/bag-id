import type { Metadata, Viewport } from "next";
import { BagIdHero } from "@/components/hero/bag-id-hero";

export const metadata: Metadata = {
  title: { absolute: "BAG ID" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#050505",
};

export default function HomePage() {
  return <BagIdHero />;
}
