import React from 'react';

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function Field({ label, children }) {
  return <label className="field">{label}{children}</label>;
}
