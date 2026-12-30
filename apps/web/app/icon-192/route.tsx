import { ImageResponse } from "next/og";
import { ThreeOIcon } from "@/components/ThreeOIcon";

export function GET() {
  return new ImageResponse(<ThreeOIcon size={192} />, { width: 192, height: 192 });
}
