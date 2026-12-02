import {
  DPI_SHARP_THRESHOLD,
  PX_PER_CM,
  ZONES,
  getZoneById,
  getZonesForSide,
} from './studioConfig.js';

export const CUSTOM_PROPS = [
  'auraId',
  'auraKind', // 'template' | 'upload' | 'text'
  'auraSide', // 'front' | 'back'
  'auraZoneId', // 'front_big' | 'front_logo' | 'back_big' | 'back_logo'
  'auraTemplateId',
  'auraTemplateName',
  'auraTemplateType', // 'MAU_LON' | 'LOGO'
  'auraIsDark',
  'auraNaturalW',
  'auraNaturalH',
];

export function isUserDesignObject(obj) {
  return Boolean(obj && !obj.auraSystemRole);
}

export function findZoneForObject(obj, side) {
  if (!obj) return side === 'back' ? ZONES.back.big : ZONES.front.big;

  if (obj.auraZoneId) {
    const assigned = getZoneById(obj.auraZoneId);
    if (assigned && assigned.side === side) {
      return assigned;
    }
  }

  if (obj.auraTemplateType === 'LOGO') {
    return side === 'back' ? ZONES.back.logo : ZONES.front.logo;
  }

  const zones = getZonesForSide(side);
  const center = obj.getCenterPoint();
  for (const z of zones) {
    if (center.x >= z.x && center.x <= z.x + z.w && center.y >= z.y && center.y <= z.y + z.h) {
      return z;
    }
  }

  // Nếu chưa gán vùng, chọn vùng gần tâm nhất
  let nearest = zones[0];
  let bestDist = Infinity;
  for (const z of zones) {
    const cx = z.x + z.w / 2;
    const cy = z.y + z.h / 2;
    const d = Math.hypot(center.x - cx, center.y - cy);
    if (d < bestDist) {
      bestDist = d;
      nearest = z;
    }
  }
  return nearest;
}

export function clampObjectToZone(obj, zone) {
  if (!obj || !zone) return;

  obj.setCoords();
  let rect = obj.getBoundingRect();

  // Giới hạn kích thước tối đa bằng kích thước vùng in
  if (rect.width > zone.w || rect.height > zone.h) {
    const fit = Math.min(zone.w / rect.width, zone.h / rect.height);
    const safeFit = Math.max(0.01, fit * 0.999);
    obj.set({
      scaleX: Math.max(0.01, (obj.scaleX || 1) * safeFit),
      scaleY: Math.max(0.01, (obj.scaleY || 1) * safeFit),
    });
    obj.setCoords();
    rect = obj.getBoundingRect();
  }

  // Kẹp bounding box nằm hoàn toàn trong vùng in
  let dx = 0;
  let dy = 0;

  if (rect.left < zone.x) {
    dx = zone.x - rect.left;
  } else if (rect.left + rect.width > zone.x + zone.w) {
    dx = zone.x + zone.w - (rect.left + rect.width);
  }

  if (rect.top < zone.y) {
    dy = zone.y - rect.top;
  } else if (rect.top + rect.height > zone.y + zone.h) {
    dy = zone.y + zone.h - (rect.top + rect.height);
  }

  if (dx !== 0 || dy !== 0) {
    obj.set({
      left: (obj.left || 0) + dx,
      top: (obj.top || 0) + dy,
    });
    obj.setCoords();
  }
}

export function doesObjectOverlapZone(obj, zone) {
  if (!obj || !zone) return false;
  if (obj.auraZoneId === zone.id) return true;
  const rect = obj.getBoundingRect();
  return !(
    rect.left + rect.width < zone.x ||
    rect.left > zone.x + zone.w ||
    rect.top + rect.height < zone.y ||
    rect.top > zone.y + zone.h
  );
}

export function computeObjectMetrics(obj, side, blackShirt) {
  if (!obj || !isUserDesignObject(obj)) return null;

  const zone = findZoneForObject(obj, side);
  const scaledW = obj.getScaledWidth();
  const scaledH = obj.getScaledHeight();
  const widthCm = Math.max(0.1, scaledW / PX_PER_CM);
  const heightCm = Math.max(0.1, scaledH / PX_PER_CM);

  const isText = obj.type === 'textbox' || obj.type === 'i-text' || obj.type === 'text' || obj.auraKind === 'text';

  let dpi = null;
  let dpiStatus = 'sharp';
  if (!isText) {
    const el = typeof obj.getElement === 'function' ? obj.getElement() : null;
    const natW = Number(obj.auraNaturalW || el?.naturalWidth || obj.width || 0);
    const natH = Number(obj.auraNaturalH || el?.naturalHeight || obj.height || 0);
    if (natW > 0 && natH > 0) {
      const dpiX = natW / (widthCm / 2.54);
      const dpiY = natH / (heightCm / 2.54);
      dpi = Math.round(Math.min(dpiX, dpiY));
      dpiStatus = dpi >= DPI_SHARP_THRESHOLD ? 'sharp' : 'blur';
    }
  }

  const darkOnBlackWarning = Boolean(
    blackShirt &&
      (obj.auraIsDark || (isText && isHexColorDark(obj.fill)))
  );

  return {
    auraId: obj.auraId || '',
    kind: obj.auraKind || (isText ? 'text' : 'upload'),
    label: obj.auraTemplateName || (isText ? obj.text?.slice(0, 24) || 'Chữ tùy chỉnh' : 'Ảnh tải lên'),
    zoneId: zone.id,
    zoneLabel: zone.label,
    widthCm: Number(widthCm.toFixed(1)),
    heightCm: Number(heightCm.toFixed(1)),
    dpi,
    dpiStatus,
    isText,
    darkOnBlackWarning,
  };
}

export function isHexColorDark(hex) {
  const s = String(hex || '').trim().toLowerCase();
  if (!s.startsWith('#')) return false;
  const full = s.length === 4 ? `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}` : s;
  if (full.length !== 7) return false;
  const r = parseInt(full.slice(1, 3), 16);
  const g = parseInt(full.slice(3, 5), 16);
  const b = parseInt(full.slice(5, 7), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 85;
}

export function simpleHash(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}
