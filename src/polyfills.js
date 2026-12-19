// Browser APIs that old Safari (iPadOS 12) lacks and that core-js does not
// cover. Imported first in index.jsx.
import ResizeObserverPolyfill from "resize-observer-polyfill";

// Safari < 13.1. react-fast-marquee uses ResizeObserver without a check.
if (typeof window !== "undefined" && !window.ResizeObserver) {
  window.ResizeObserver = ResizeObserverPolyfill;
}
