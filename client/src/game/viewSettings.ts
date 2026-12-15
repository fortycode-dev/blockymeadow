const STORAGE_KEY = "meadow-zoom";
export const MIN_ZOOM = 60;
export const MAX_ZOOM = 160;
export const ZOOM_STEP = 20;
export const DEFAULT_CAMERA_ZOOM = 1.65;

function readZoom() {
  try {
    const value = Number(localStorage.getItem(STORAGE_KEY) ?? 100);
    if (Number.isFinite(value))
      return Math.max(
        MIN_ZOOM,
        Math.min(MAX_ZOOM, Math.round(value / ZOOM_STEP) * ZOOM_STEP),
      );
  } catch {
    /* Use the default if storage is unavailable. */
  }
  return 100;
}

let zoomPercent = readZoom();
const listeners = new Set<() => void>();
export const viewSettings = {
  get: () => zoomPercent,
  subscribe(callback: () => void) {
    listeners.add(callback);
    return () => {
      listeners.delete(callback);
    };
  },
  adjust(delta: number) {
    zoomPercent = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoomPercent + delta));
    try {
      localStorage.setItem(STORAGE_KEY, String(zoomPercent));
    } catch {
      /* Keep the setting for this session. */
    }
    listeners.forEach((callback) => callback());
  },
};
