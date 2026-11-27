import React from "react";

export const btnPrimary =
  "inline-flex items-center space-x-1.5 px-5 py-2 text-xs font-semibold rounded bg-[#f59e0b] text-[#121316] hover:bg-[#d97706] disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500";
export const btnGhost =
  "inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium rounded text-[#9ea3b0] hover:text-[#f4f4f6] bg-[#212329] border border-[#2b2e37] hover:bg-[#2b2e37] disabled:opacity-40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500";
export const inputCls =
  "w-full rounded bg-[#121316] border border-[#2b2e37] px-2.5 py-1.5 text-xs text-[#f4f4f6] placeholder:text-[#6b7280] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500";

export const Panel: React.FC<{
  title?: string;
  children: React.ReactNode;
  className?: string;
}> = ({ title, children, className = "" }) => (
  <section
    className={`rounded-lg border border-[#2b2e37] bg-[#18191e] p-4 ${className}`}
  >
    {title && (
      <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9ea3b0] mb-3">
        {title}
      </h2>
    )}
    {children}
  </section>
);

export const Notice: React.FC<{
  tone?: "info" | "warn" | "error";
  children: React.ReactNode;
}> = ({ tone = "info", children }) => {
  const c =
    tone === "error"
      ? "border-red-500/30 bg-red-950/30 text-red-200"
      : tone === "warn"
        ? "border-amber-500/30 bg-amber-500/5 text-[#f4f4f6]"
        : "border-[#2b2e37] bg-[#18191e] text-[#9ea3b0]";
  return (
    <div className={`rounded-md border p-3 text-xs leading-relaxed ${c}`}>
      {children}
    </div>
  );
};

export const SourceBadge: React.FC<{ source: string | null }> = ({
  source,
}) => {
  if (!source) return null;
  const label =
    source === "ON_DEVICE"
      ? "On-device"
      : source === "IN_CLOUD"
        ? "Cloud"
        : source === "CODE"
          ? "Code check"
          : "Unknown";
  return (
    <span className="inline-block px-1.5 py-0.5 rounded border border-[#3e424f] text-[10px] font-mono text-[#f59e0b]">
      {label}
    </span>
  );
};
