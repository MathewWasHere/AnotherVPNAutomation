"use client";

import { useEffect, useState } from "react";

/**
 * Generates a real spherical/squircle edge displacement map for SVG <feDisplacementMap>
 * (0kzh/glisse architecture): flat/clear center (128,128) + steep curved edge refraction
 * + subtle RGB chromatic aberration.
 */
function buildDisplacementMapDataUrl(size = 160): string {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x - half) / half; // -1..1
      const ny = (y - half) / half; // -1..1
      // Squircle superellipse distance (power 4)
      const dist = Math.pow(Math.pow(Math.abs(nx), 4) + Math.pow(Math.abs(ny), 4), 0.25);

      let dx = 0;
      let dy = 0;
      if (dist > 0.62) {
        const edge = Math.min(1, (dist - 0.62) / 0.38);
        const strength = Math.pow(edge, 1.8);
        const len = Math.hypot(nx, ny) || 1;
        dx = (-nx / len) * strength * 110;
        dy = (-ny / len) * strength * 110;
      }

      const idx = (y * size + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(128 + dx)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + dy)));
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}

export function LiquidGlassFilters() {
  const [mapUrl, setMapUrl] = useState<string>("");

  useEffect(() => {
    setMapUrl(buildDisplacementMapDataUrl(160));
  }, []);

  if (!mapUrl) return null;

  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      className="fixed pointer-events-none opacity-0"
    >
      <defs>
        <filter
          id="lg-refract"
          x="-10%"
          y="-10%"
          width="120%"
          height="120%"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            href={mapUrl}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="dispMap"
          />
          {/* Primary optical edge refraction */}
          <feDisplacementMap
            in="SourceGraphic"
            in2="dispMap"
            scale="18"
            xChannelSelector="R"
            yChannelSelector="G"
            result="refracted"
          />
          {/* Subtle Chromatic Aberration (R/B edge split) */}
          <feOffset in="refracted" dx="0.8" dy="0" result="redShift" />
          <feOffset in="refracted" dx="-0.8" dy="0" result="blueShift" />
          <feColorMatrix
            in="redShift"
            type="matrix"
            values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
            result="redOnly"
          />
          <feColorMatrix
            in="refracted"
            type="matrix"
            values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
            result="greenOnly"
          />
          <feColorMatrix
            in="blueShift"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
            result="blueOnly"
          />
          <feBlend in="redOnly" in2="greenOnly" mode="screen" result="rg" />
          <feBlend in="rg" in2="blueOnly" mode="screen" />
        </filter>
      </defs>
    </svg>
  );
}
