"use client";

import { clsx } from "clsx";
import type { ReactNode, ButtonHTMLAttributes } from "react";
import { forwardRef } from "react";

export function cn(...parts: Array<string | false | null | undefined>) {
  return clsx(parts);
}

/* ------------------------------ Button ------------------------------ */
type ButtonVariant = "primary" | "teal" | "glass" | "ghost" | "lime" | "danger";
type ButtonSize = "sm" | "md" | "lg" | "icon";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-[linear-gradient(135deg,#12C7C4_0%,#0AA39F_100%)] text-white shadow-[0_8px_20px_-8px_rgba(18,199,196,.55)] hover:brightness-105 active:brightness-95 border border-white/30",
  teal: "bg-[#064E50] text-[#F8FCFB] hover:bg-[#05494B] border border-white/15",
  lime: "bg-[linear-gradient(135deg,#A8E600_0%,#8CC700_100%)] text-[#12300b] border border-lime-200/50 hover:brightness-105",
  glass:
    "glass text-[#0d2b2d] hover:bg-white/80 border border-white/60",
  ghost: "text-[#0d2b2d]/80 hover:bg-[#064E50]/8 border border-transparent",
  danger: "bg-[#F07867] text-white hover:brightness-105 border border-white/25",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[12.5px] gap-1.5 rounded-lg",
  md: "h-10 px-4 text-[13.5px] gap-2 rounded-xl",
  lg: "h-12 px-6 text-[15px] gap-2.5 rounded-2xl",
  icon: "h-9 w-9 rounded-xl justify-center",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", className, children, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center font-semibold transition-all duration-150 disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap",
        buttonVariants[variant],
        buttonSizes[size],
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

/* ------------------------------ Badge ------------------------------ */
export function Badge({
  tone = "turq",
  className,
  children,
  title,
}: {
  tone?: "turq" | "lime" | "amber" | "coral" | "slate" | "teal" | "outline";
  className?: string;
  children: ReactNode;
  title?: string;
}) {
  const tones: Record<string, string> = {
    turq: "turq-chip text-[#04595b]",
    lime: "lime-chip text-[#2e4d00]",
    amber: "amber-chip text-[#7a5205]",
    coral: "coral-chip text-[#8f3427]",
    slate: "bg-slate-500/10 border border-slate-400/25 text-slate-600",
    teal: "bg-[#064E50] text-[#F8FCFB] border border-white/15",
    outline: "border border-[#064E50]/25 text-[#064E50] bg-white/40",
  };
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 h-[22px] text-[11px] font-semibold whitespace-nowrap",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

/* ------------------------------ Cards ------------------------------ */
export function GlassCard({
  className,
  children,
  interactive = false,
  padded = true,
}: {
  className?: string;
  children: ReactNode;
  interactive?: boolean;
  padded?: boolean;
}) {
  return (
    <div
      className={cn(
        "glass rounded-2xl",
        padded && "p-5",
        interactive && "transition-all duration-200 hover:-translate-y-0.5 hover:shadow-cardhover cursor-pointer",
        className
      )}
    >
      {children}
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  actions,
  icon,
  className,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 mb-4", className)}>
      <div className="flex items-start gap-3 min-w-0">
        {icon && (
          <div className="mt-0.5 h-9 w-9 rounded-xl glossy-dot flex items-center justify-center text-[#064E50] shrink-0">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <h3 className="font-heading font-semibold text-[16.5px] leading-snug text-brand-ink">{title}</h3>
          {subtitle && <p className="text-[12.5px] text-brand-slate/75 mt-0.5 leading-snug">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="shrink-0 flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function PageTitle({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
      <div className="min-w-0">
        <h1 className="page-title text-[24px] md:text-[27px] leading-tight">{title}</h1>
        {subtitle && <p className="text-[13.5px] text-brand-slate/80 mt-1 max-w-[640px] leading-relaxed">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

/* ------------------------------ Progress ------------------------------ */
export function Progress({ value, tone = "turq", className }: { value: number; tone?: "turq" | "lime" | "amber"; className?: string }) {
  const tones: Record<string, string> = {
    turq: "bg-[linear-gradient(90deg,#12C7C4,#35D6D0)]",
    lime: "bg-[linear-gradient(90deg,#A8E600,#38B84A)]",
    amber: "bg-[linear-gradient(90deg,#F4B740,#F07867)]",
  };
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={cn("h-2 rounded-full bg-[#064E50]/10 overflow-hidden", className)}>
      <div className={cn("h-full rounded-full transition-all duration-500", tones[tone])} style={{ width: `${v}%` }} />
    </div>
  );
}

export function StepDots({ steps, current }: { steps: number; current: number }) {
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: steps }).map((_, i) => (
        <div
          key={i}
          className={cn(
            "h-1.5 rounded-full transition-all duration-300",
            i === current ? "w-6 bg-[#12C7C4]" : i < current ? "w-1.5 bg-[#A8E600]" : "w-1.5 bg-[#064E50]/20"
          )}
        />
      ))}
    </div>
  );
}

/* ------------------------------ Empty state ------------------------------ */
export function EmptyState({
  icon,
  title,
  body,
  action,
  className,
}: {
  icon: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("glass rounded-2xl p-8 text-center flex flex-col items-center", className)}>
      <div className="h-14 w-14 rounded-2xl glossy-dot flex items-center justify-center text-[#064E50] mb-3 animate-floaty">
        {icon}
      </div>
      <div className="font-heading font-semibold text-[15.5px] text-brand-ink">{title}</div>
      {body && <p className="text-[12.5px] text-brand-slate/75 mt-1.5 max-w-[420px] leading-relaxed">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ------------------------------ Stat ------------------------------ */
export function Stat({
  icon,
  label,
  value,
  unit,
  delta,
  deltaGood,
  foot,
  tone = "turq",
  className,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  unit?: string;
  delta?: string;
  deltaGood?: boolean;
  foot?: string;
  tone?: "turq" | "lime" | "amber" | "coral" | "teal";
  className?: string;
}) {
  const bg: Record<string, string> = {
    turq: "from-[#12C7C4]/14 to-transparent",
    lime: "from-[#A8E600]/18 to-transparent",
    amber: "from-[#F4B740]/18 to-transparent",
    coral: "from-[#F07867]/16 to-transparent",
    teal: "from-[#064E50]/12 to-transparent",
  };
  return (
    <div className={cn("glass rounded-2xl p-4 relative overflow-hidden", className)}>
      <div className={cn("absolute inset-0 bg-gradient-to-br pointer-events-none", bg[tone])} />
      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-semibold text-brand-slate/80 uppercase tracking-[0.06em] leading-tight">{label}</span>
          <span className="h-8 w-8 rounded-xl glossy-dot flex items-center justify-center text-[#064E50] shrink-0">{icon}</span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5 flex-wrap">
          <span className="num-tabular font-heading font-bold text-[21px] leading-none text-brand-ink">{value}</span>
          {unit && <span className="text-[12px] font-semibold text-brand-slate/70">{unit}</span>}
        </div>
        <div className="mt-2 flex items-center gap-2 flex-wrap">
          {delta && (
            <span
              className={cn(
                "text-[11.5px] font-bold px-1.5 py-0.5 rounded-md",
                deltaGood ? "bg-[#A8E600]/20 text-[#3a5d02]" : "bg-[#F07867]/15 text-[#9c3a2c]"
              )}
            >
              {delta}
            </span>
          )}
          {foot && <span className="text-[11px] text-brand-slate/60">{foot}</span>}
        </div>
      </div>
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center h-5 px-1.5 rounded-md border border-[#064E50]/20 bg-white/70 text-[10.5px] font-semibold text-brand-slate/80">
      {children}
    </span>
  );
}

/** Compact metric card used in "quality of operations" rows across pages. */
export function MiniQuality({
  icon,
  label,
  value,
  unit,
  note,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  unit?: string;
  note: string;
}) {
  return (
    <GlassCard className="!p-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="h-7 w-7 rounded-lg glossy-dot flex items-center justify-center text-[#064E50] shrink-0">{icon}</span>
        <span className="text-[11px] font-bold uppercase tracking-[0.07em] text-brand-slate/70 leading-tight">{label}</span>
      </div>
      <div className="num-tabular font-heading font-bold text-[20px] text-brand-ink leading-none">
        {value}
        {unit && <span className="text-[11.5px] font-semibold text-brand-slate/60 ml-1.5">{unit}</span>}
      </div>
      <p className="text-[10.5px] text-brand-slate/60 mt-2 leading-snug">{note}</p>
    </GlassCard>
  );
}

/** Small status dot used in bullet lists. */
export function Dot({ color }: { color: string }) {
  return <span className="mt-1.5 h-2.5 w-2.5 rounded-full shrink-0" style={{ background: color, boxShadow: `0 0 0 3px ${color}22` }} />;
}
