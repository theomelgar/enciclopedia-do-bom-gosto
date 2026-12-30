function ringPath(cx: number) {
  return [
    `M ${cx - 54} 256`,
    "a 54 48 0 1 0 108 0",
    "a 54 48 0 1 0 -108 0",
    `M ${cx - 24} 256`,
    "a 24 34 0 1 1 48 0",
    "a 24 34 0 1 1 -48 0",
  ].join(" ");
}

export function ThreeOIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#F7F3EC" />
      <g fill="#6B2C3A" fillRule="evenodd">
        {[132, 256, 380].map((cx) => (
          <path key={cx} d={ringPath(cx)} transform={`rotate(-7 ${cx} 256)`} />
        ))}
      </g>
    </svg>
  );
}
