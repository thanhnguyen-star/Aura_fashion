// Cấu hình kích thước áo, tỉ lệ px/cm và vùng in cho AURA Studio
// Chỉnh toạ độ x, y, w, h tại đây theo ảnh gốc 896×1200.

export const SHIRT_WIDTH = 896;
export const SHIRT_HEIGHT = 1200;

// Khung nhìn crop vào phần áo trong ảnh 896×1200
export const VIEW_CROP = {
  x: 30,
  y: 190,
  width: 836,
  height: 800,
};

// 1 cm = 9.6 px trên hệ toạ độ 896×1200
export const PX_PER_CM = 9.6;

// Xuất PNG vùng in ở 150 DPI
export const EXPORT_DPI = 150;
export const EXPORT_MULTIPLIER = EXPORT_DPI / 2.54 / PX_PER_CM; // ≈ 6.15157

export const DPI_SHARP_THRESHOLD = 150;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_UPLOAD_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

// Toạ độ vùng in theo hệ 896×1200
export const ZONES = {
  front: {
    big: {
      id: 'front_big',
      side: 'front',
      type: 'MAU_LON',
      label: 'Thân trước',
      sizeLabel: '25 × 30 cm',
      x: 331,
      y: 410,
      w: 240,
      h: 288,
      widthCm: 25,
      heightCm: 30,
    },
    logo: {
      id: 'front_logo',
      side: 'front',
      type: 'LOGO',
      label: 'Ngực trái',
      sizeLabel: '8 × 8 cm',
      x: 545,
      y: 325,
      w: 77,
      h: 77,
      widthCm: 8,
      heightCm: 8,
    },
  },
  back: {
    big: {
      id: 'back_big',
      side: 'back',
      type: 'MAU_LON',
      label: 'Thân sau',
      sizeLabel: '25 × 30 cm',
      x: 331,
      y: 360,
      w: 240,
      h: 288,
      widthCm: 25,
      heightCm: 30,
    },
    logo: {
      id: 'back_logo',
      side: 'back',
      type: 'LOGO',
      label: 'Gáy áo',
      sizeLabel: '8 × 8 cm',
      x: 411,
      y: 300,
      w: 77,
      h: 77,
      widthCm: 8,
      heightCm: 8,
    },
  },
};

export function getZonesForSide(side) {
  return side === 'back' ? [ZONES.back.big, ZONES.back.logo] : [ZONES.front.big, ZONES.front.logo];
}

export function getZoneById(zoneId) {
  const all = [ZONES.front.big, ZONES.front.logo, ZONES.back.big, ZONES.back.logo];
  return all.find((z) => z.id === zoneId) || null;
}

function normalizeVietnamese(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function resolveShirtColorKey(color) {
  const name = normalizeVietnamese(color?.name);
  const hex = String(color?.hex || '').trim().toLowerCase();

  if (name.includes('trang') || name.includes('white') || hex === '#ffffff' || hex === '#fafafa' || hex === '#fff') {
    return 'trang';
  }
  if (
    name.includes('be') ||
    name.includes('kem') ||
    name.includes('beige') ||
    hex === '#e4d8c9' ||
    hex === '#e6dccf' ||
    hex === '#f5f5dc' ||
    hex === '#d9cbb8'
  ) {
    return 'be';
  }
  if (name.includes('den') || name.includes('black') || hex === '#000000' || hex === '#111111' || hex === '#171717') {
    return 'den';
  }

  // Fallback theo độ sáng của hex nếu màu không khớp tên
  if (hex.startsWith('#') && (hex.length === 7 || hex.length === 4)) {
    const fullHex =
      hex.length === 4
        ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
        : hex;
    const r = parseInt(fullHex.slice(1, 3), 16);
    const g = parseInt(fullHex.slice(3, 5), 16);
    const b = parseInt(fullHex.slice(5, 7), 16);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum > 235) return 'trang';
    if (lum > 150) return 'be';
  }

  return 'den';
}

export function isBlackShirt(color) {
  return resolveShirtColorKey(color) === 'den';
}

export function isDarkShirtColor(color) {
  const hex = String(color?.hex || '').trim().toLowerCase();
  if (hex.startsWith('#') && (hex.length === 7 || hex.length === 4)) {
    const fullHex =
      hex.length === 4
        ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
        : hex;
    const r = parseInt(fullHex.slice(1, 3), 16);
    const g = parseInt(fullHex.slice(3, 5), 16);
    const b = parseInt(fullHex.slice(5, 7), 16);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    return lum < 135;
  }
  return isBlackShirt(color);
}

export function getZoneFrameStroke(color) {
  return isDarkShirtColor(color)
    ? 'rgba(248, 250, 252, 0.7)'
    : 'rgba(15, 23, 42, 0.7)';
}

export function getShirtImagePath(color, side) {
  const colorKey = resolveShirtColorKey(color);
  const sideKey = side === 'back' ? 'sau' : 'truoc';
  return `/img/in/nam_thun_${colorKey}_${sideKey}.png`;
}

export function getContrastingTextColor(color) {
  return isBlackShirt(color) ? '#f8fafc' : '#171717';
}

// Kiểm tra độ tối trung bình của ảnh PNG (bỏ qua pixel trong suốt)
export function analyzeImageDarkness(url) {
  return new Promise((resolve) => {
    if (!url) {
      resolve(false);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 48;
        const off = document.createElement('canvas');
        off.width = size;
        off.height = size;
        const ctx = off.getContext('2d');
        if (!ctx) {
          resolve(false);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let lumSum = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const alpha = data[i + 3];
          if (alpha > 30) {
            const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            lumSum += lum;
            count += 1;
          }
        }
        if (count === 0) {
          resolve(false);
          return;
        }
        const avgLum = lumSum / count;
        resolve(avgLum < 85);
      } catch {
        resolve(false);
      }
    };
    img.onerror = () => resolve(false);
    img.src = url;
  });
}
