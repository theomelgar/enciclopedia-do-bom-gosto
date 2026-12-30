import { ImageResponse } from "next/og";
import { ThreeOIcon } from "@/components/ThreeOIcon";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(<ThreeOIcon size={512} />, size);
}
