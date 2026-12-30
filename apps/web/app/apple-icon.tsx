import { ImageResponse } from "next/og";
import { ThreeOIcon } from "@/components/ThreeOIcon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<ThreeOIcon size={180} />, size);
}
