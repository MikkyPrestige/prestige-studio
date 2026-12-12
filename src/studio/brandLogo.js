// The P logo for the MP4. The preview shows it as an <img>; the export draws
// on a canvas, so it needs the image loaded first. If it cannot load, the
// export falls back to the drawn P box and still finishes.
import logoUrl from "../assets/p-logo.jpg";

// Same size and gap as the preview badge (24px and a 10px gap on a 360px
// wide stage), scaled to the 1080px frame.
export const LOGO_SIZE = 72;
export const LOGO_GAP = 30;

export function loadBrandLogo({ url = logoUrl, createImage = () => new Image(), timeoutMs = 4000 } = {}) {
  return new Promise((resolve) => {
    let img;
    try { img = createImage(); } catch { return resolve(null); }
    if (!img) return resolve(null);
    const timer = setTimeout(() => resolve(null), timeoutMs);
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); resolve(null); };
    img.src = url;
  });
}
