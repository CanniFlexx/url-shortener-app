/** Base URL that short codes are appended to, e.g. http://localhost:8080/aB3dE9xQ */
// In development the redirect lives on the Spring server (:8080). In production Spring also
// serves this app, so short links share the page's origin.
const defaultBase = import.meta.env.DEV ? "http://localhost:8080" : window.location.origin;
export const SHORT_BASE = (import.meta.env.VITE_SHORT_URL_BASE || defaultBase).replace(/\/+$/, "");

/** The backend stores originalUrl in a default varchar(255) column. */
export const MAX_URL_LENGTH = 255;
