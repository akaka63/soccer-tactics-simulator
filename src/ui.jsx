import React from 'react';

const yenFormat = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });

export const yen = value => yenFormat.format(value);
export const num = (value, decimals = 1) =>
  new Intl.NumberFormat('ja-JP', { maximumFractionDigits: decimals }).format(value);
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const random = (min, max) => min + Math.random() * (max - min);

export function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function Field({ label, children }) {
  return <label className="field">{label}{children}</label>;
}

export function Metric({ label, children }) {
  return <div className="metric"><span>{label}</span><strong>{children}</strong></div>;
}
