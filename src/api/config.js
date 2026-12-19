// Base URL of the data API, set via VITE_API_BASE_URL in
// .env.development (local mock API) and .env.production.
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "https://api.weilsiedichlieben.de/v1"
).replace(/\/+$/, "");

// Which API the base URL points to: "weilsiedichlieben" (own format, also
// the mock API) or "transportrest" (public v6.bvg.transport.rest, see
// docs/transport-rest.md). This fork uses transport.rest in production.
export const API_KIND =
  import.meta.env.VITE_API_KIND ||
  (/transport\.rest/.test(API_BASE_URL) ? "transportrest" : "weilsiedichlieben");
