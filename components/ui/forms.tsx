"use client";

import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "./primitives";

export function Field({
  label,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <label className="block text-[12px] font-semibold text-brand-slate mb-1.5 tracking-wide">
        {label} {required && <span className="text-[#F07867]">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-brand-slate/60 mt-1 leading-snug">{hint}</p>}
      {error && <p className="text-[11px] text-[#c0402e] font-medium mt-1">{error}</p>}
    </div>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "glass-input w-full rounded-xl h-10 px-3.5 text-[13.5px] text-brand-ink placeholder:text-brand-slate/40",
        className
      )}
      {...rest}
    />
  );
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "glass-input w-full rounded-xl px-3.5 py-2.5 text-[13.5px] text-brand-ink placeholder:text-brand-slate/40 min-h-[84px] resize-y",
        className
      )}
      {...rest}
    />
  );
}

export function Select({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <select
      className={cn(
        "glass-input w-full rounded-xl h-10 px-3 text-[13.5px] text-brand-ink bg-white/70 appearance-none pr-8 bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23064E50%22 stroke-width=%222.4%22%3E%3Cpath d=%22m6 9 6 6 6-6%22/%3E%3C/svg%3E')] bg-[right_0.7rem_center] bg-no-repeat cursor-pointer",
        className
      )}
      {...rest}
    >
      {children}
    </select>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 group"
      aria-pressed={checked}
    >
      <span
        className={cn(
          "w-[38px] h-[22px] rounded-full p-[2px] transition-colors duration-200",
          checked ? "bg-[#12C7C4]" : "bg-[#064E50]/25"
        )}
      >
        <span
          className={cn(
            "block h-[18px] w-[18px] rounded-full bg-white shadow transition-transform duration-200",
            checked && "translate-x-[16px]"
          )}
        />
      </span>
      {label && <span className="text-[12.5px] font-medium text-brand-slate group-hover:text-brand-ink transition-colors">{label}</span>}
    </button>
  );
}

export function Chip({
  active,
  onClick,
  children,
  className,
}: {
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "px-3 h-8 rounded-full text-[12px] font-semibold transition-all border whitespace-nowrap",
        active
          ? "bg-[#064E50] text-[#F8FCFB] border-[#064E50] shadow-sm"
          : "glass text-brand-slate hover:border-[#12C7C4]/60 hover:text-brand-deep",
        className
      )}
    >
      {children}
    </button>
  );
}

export function RangeInput({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  format,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-3 mb-1.5">
        <span className="text-[12px] font-semibold text-brand-slate">{label}</span>
        <span className="num-tabular text-[12.5px] font-bold text-brand-deep">
          {format ? format(value) : value}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-[#064E50]/15 accent-[#12C7C4]
          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4
          [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow
          [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#12C7C4]"
      />
    </div>
  );
}
