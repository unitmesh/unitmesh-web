"use client";

import React from "react";

const BASE_FIELD =
  "block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50 disabled:text-slate-500";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helper?: string;
  error?: string;
}

export function Input({ label, helper, error, className = "", id, ...rest }: InputProps) {
  const inputId = id ?? label?.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-slate-700">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`${BASE_FIELD} ${error ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20" : ""} ${className}`}
        {...rest}
      />
      {error && <p className="text-xs text-rose-600">{error}</p>}
      {!error && helper && <p className="text-xs text-slate-500">{helper}</p>}
    </div>
  );
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helper?: string;
  error?: string;
}

export function Select({
  label,
  helper,
  error,
  className = "",
  id,
  children,
  ...rest
}: SelectProps) {
  const selectId = id ?? label?.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={selectId} className="block text-xs font-medium text-slate-700">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`${BASE_FIELD} ${error ? "border-rose-400 focus:border-rose-500" : ""} ${className}`}
        {...rest}
      >
        {children}
      </select>
      {error && <p className="text-xs text-rose-600">{error}</p>}
      {!error && helper && <p className="text-xs text-slate-500">{helper}</p>}
    </div>
  );
}

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helper?: string;
  error?: string;
}

export function Textarea({ label, helper, error, className = "", id, ...rest }: TextareaProps) {
  const areaId = id ?? label?.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={areaId} className="block text-xs font-medium text-slate-700">
          {label}
        </label>
      )}
      <textarea
        id={areaId}
        className={`${BASE_FIELD} ${error ? "border-rose-400 focus:border-rose-500" : ""} ${className}`}
        {...rest}
      />
      {error && <p className="text-xs text-rose-600">{error}</p>}
      {!error && helper && <p className="text-xs text-slate-500">{helper}</p>}
    </div>
  );
}
