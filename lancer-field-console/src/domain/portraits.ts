import { record, text, type Json, type PortraitCrop } from './types';

export function normalizePortraitCrop(value: unknown, source: string): PortraitCrop {
  const crop = record(value);
  const clamp = (n: unknown, min: number, max: number, fallback: number) =>
    typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  if (crop.source !== source) return { source, zoom: 1, x: 50, y: 50 };
  return { source, zoom: clamp(crop.zoom, 0.01, 4, 1), x: clamp(crop.x, 0, 100, 50), y: clamp(crop.y, 0, 100, 50), ...(crop.fit === true ? { fit: true } : {}) };
}

function portableImage(value: unknown): string {
  const source = text(value).trim();
  // Raster data URLs travel with the export; blob/file URLs only work on the source device.
  if (/^data:image\/(?:png|jpeg|gif|webp|avif);base64,[a-z0-9+/]+={0,2}$/i.test(source)) return source;
  // COMP/CON's public images need their original origin inside a Roll20 iframe.
  if (/^\/img\//.test(source)) return new URL(source, 'https://compcon.app').href;
  try {
    const url = new URL(source);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch { /* Not a portable image URL. Try the next exported source. */ }
  return '';
}

export function resolvePortrait(save: Json, base: Json = {}): string {
  const img = record(save.img);
  const avatar = record(record(img.avatar).image);
  // Match PortraitController: cloud image takes precedence over the legacy portrait.
  for (const candidate of [img.cloud_portrait, img.portrait, img.url, avatar.src, base.image_url]) {
    const image = portableImage(candidate);
    if (image) return image;
  }
  return '';
}
