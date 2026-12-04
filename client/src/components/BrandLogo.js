"use client";

export default function BrandLogo({ size = 36, className = "" }) {
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src="/logo-light.svg"
        alt="ReviewPilot"
        width={size}
        height={size}
        className="block dark:hidden w-full h-full object-contain"
      />
      <img
        src="/logo-dark.svg"
        alt="ReviewPilot"
        width={size}
        height={size}
        className="hidden dark:block w-full h-full object-contain"
      />
    </span>
  );
}
