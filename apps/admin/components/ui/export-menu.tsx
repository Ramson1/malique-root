"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileText, FileSpreadsheet, FileType, File } from "lucide-react";

export type ExportFormat = "pdf" | "xlsx" | "csv" | "docx";

export interface ExportOption {
  format: ExportFormat;
  label?: string;
  href: string;
}

const iconFor: Record<ExportFormat, typeof FileText> = {
  pdf: FileText,
  xlsx: FileSpreadsheet,
  csv: FileSpreadsheet,
  docx: FileType,
};

const defaultLabel: Record<ExportFormat, string> = {
  pdf: "PDF (.pdf)",
  xlsx: "Excel (.xlsx)",
  csv: "CSV (.csv)",
  docx: "Word (.docx)",
};

export interface ExportMenuProps {
  options: ExportOption[];
  disabled?: boolean;
  className?: string;
}

export function ExportMenu({ options, disabled, className = "" }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  if (!options.length) return null;

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy-800 transition-colors hover:bg-slate-50 disabled:opacity-50"
      >
        <Download className="h-4 w-4" />
        Export
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg animate-fade-in">
          {options.map((opt) => {
            const Icon = iconFor[opt.format];
            return (
              <a
                key={opt.format}
                href={opt.href}
                download
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-navy-800 transition-colors hover:bg-slate-50"
              >
                <Icon className="h-4 w-4 text-slate-400" />
                {opt.label ?? defaultLabel[opt.format]}
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
