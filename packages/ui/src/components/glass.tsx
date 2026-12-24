"use client";

import { useEffect, useId, useRef, useState } from "react";

import { deviceMemory, solidGlass } from "@access/ui/lib/glass-level";
import { lensMap, lensScale } from "@access/ui/lib/glass-lens";

/** Only Chromium bends a backdrop safely; the others keep the blur and the light (SPEC-018 B4). */
function lensAllowed(): boolean {
  return (
    /Chrome\//.test(navigator.userAgent) &&
    CSS.supports("backdrop-filter", "url(#lens)") &&
    !window.matchMedia("(prefers-reduced-transparency: reduce)").matches &&
    !solidGlass(deviceMemory())
  );
}

/**
 * Bends what passes behind the edges of its parent, a `glass` bar. The bend is a picture of the
 * bar's own size, drawn here and again when the bar changes.
 */
function GlassLens() {
  const id = `glass-lens-${useId().replace(/[^\w-]/g, "")}`;
  const ref = useRef<SVGSVGElement>(null);
  const [map, setMap] = useState<{ width: number; height: number; href: string } | null>(null);

  useEffect(() => {
    const glass = ref.current?.parentElement;
    if (!glass || !lensAllowed()) {
      return;
    }
    const observer = new ResizeObserver(() => {
      const { offsetWidth: width, offsetHeight: height } = glass;
      const radius = parseFloat(getComputedStyle(glass).borderTopLeftRadius);
      const href = width > 0 && height > 0 ? lensMap(width, height, radius) : null;
      setMap(href === null ? null : { width, height, href });
    });
    observer.observe(glass);
    return () => observer.disconnect();
  }, []);

  const drawn = map !== null;
  useEffect(() => {
    const glass = ref.current?.parentElement;
    if (!glass || !drawn) {
      return;
    }
    glass.style.setProperty("--glass-lens", `url(#${id})`);
    return () => {
      glass.style.removeProperty("--glass-lens");
    };
  }, [drawn, id]);

  return (
    <svg
      ref={ref}
      data-slot="glass-lens"
      aria-hidden
      className="pointer-events-none absolute size-0"
    >
      {map === null ? null : (
        <filter
          id={id}
          x="0"
          y="0"
          width={map.width}
          height={map.height}
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feImage href={map.href} x="0" y="0" width={map.width} height={map.height} result="map" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="map"
            scale={lensScale}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      )}
    </svg>
  );
}

/** Marks the page of a device short of memory, whose glass is solid (glass.css). */
function GlassLevel() {
  useEffect(() => {
    if (solidGlass(deviceMemory())) {
      document.documentElement.dataset.glass = "solid";
    }
  }, []);
  return null;
}

export { GlassLens, GlassLevel };
