const APP_NAME = import.meta.env.VITE_APP_NAME

/** Judul tab browser: "Judul · KENCANA"; tanpa judul cukup nama aplikasi. */
export function setPageTitle(title?: string): void {
  document.title = title ? `${title} · ${APP_NAME}` : APP_NAME
}
