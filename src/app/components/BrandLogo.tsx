import React from "react";

export function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <img
      src="/home-brand.png"
      alt="EduConnect Congo — Réussir ensemble !"
      className={`block h-auto object-contain ${className}`}
    />
  );
}
