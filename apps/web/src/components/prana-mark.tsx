import Image from "next/image";

/** One unmodified brand asset, with stable geometry even in compact toolbars. */
export function PranaMark({ size = 32 }: { size?: number }) {
  const dimension = `var(--prana-mark-size, ${size}px)`;
  return <Image
    className="prana-mark"
    src="/brand/prana.svg"
    alt=""
    aria-hidden="true"
    width={size}
    height={size}
    unoptimized
    style={{ display: "block", width: dimension, height: dimension, minWidth: dimension, flexShrink: 0, objectFit: "contain" }}
  />;
}
