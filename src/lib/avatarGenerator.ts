"use client";

/**
 * Generates a unique, deterministic SVG avatar from a codename.
 * Each character influences colors and pattern — looks good but reveals nothing.
 */
export function generateAvatarSvg(codename: string, size = 128): string {
  const hash = simpleHash(codename);
  const hue1 = hash % 360;
  const hue2 = (hue1 + 40 + (hash % 60)) % 360;
  const hue3 = (hue1 + 120 + (hash % 80)) % 360;

  const bg1 = `hsl(${hue1}, 70%, 15%)`;
  const bg2 = `hsl(${hue2}, 60%, 20%)`;
  const accent1 = `hsl(${hue1}, 80%, 60%)`;
  const accent2 = `hsl(${hue2}, 75%, 55%)`;
  const accent3 = `hsl(${hue3}, 70%, 50%)`;

  // Grid config based on hash
  const gridSize = 5;
  const cellSize = size / gridSize;
  const mirror = hash % 2 === 0;

  let shapes = "";

  // Generate a symmetric pattern
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < Math.ceil(gridSize / 2); x++) {
      const seed = (hash + y * gridSize + x * 7) % 100;
      if (seed < 35) continue; // empty cell

      const colorIdx = seed % 3;
      const color = colorIdx === 0 ? accent1 : colorIdx === 1 ? accent2 : accent3;
      const opacity = 0.6 + (seed % 40) / 100;
      const radius = cellSize * (0.15 + (seed % 25) / 100);

      const cx = x * cellSize + cellSize / 2;
      const cy = y * cellSize + cellSize / 2;

      if (seed % 3 === 0) {
        // Circle
        shapes += `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${color}" opacity="${opacity}"/>`;
        if (mirror) {
          const mx = size - cx;
          shapes += `<circle cx="${mx}" cy="${cy}" r="${radius}" fill="${color}" opacity="${opacity}"/>`;
        }
      } else if (seed % 3 === 1) {
        // Rounded rect
        const s = radius * 1.2;
        shapes += `<rect x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" rx="${s * 0.3}" fill="${color}" opacity="${opacity}"/>`;
        if (mirror) {
          const mx = size - cx;
          shapes += `<rect x="${mx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" rx="${s * 0.3}" fill="${color}" opacity="${opacity}"/>`;
        }
      } else {
        // Diamond
        const s = radius * 1.1;
        shapes += `<rect x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" rx="${s * 0.15}" fill="${color}" opacity="${opacity}" transform="rotate(45 ${cx} ${cy})"/>`;
        if (mirror) {
          const mx = size - cx;
          shapes += `<rect x="${mx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" rx="${s * 0.15}" fill="${color}" opacity="${opacity}" transform="rotate(45 ${mx} ${cy})"/>`;
        }
      }
    }
  }

  // Center glow
  const glow = `<circle cx="${size / 2}" cy="${size / 2}" r="${size * 0.3}" fill="url(#glow)"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <radialGradient id="bg" cx="50%" cy="50%" r="70%">
      <stop offset="0%" stop-color="${bg2}"/>
      <stop offset="100%" stop-color="${bg1}"/>
    </radialGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${accent1}" stop-opacity="0.15"/>
      <stop offset="100%" stop-color="${accent1}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${size}" height="${size}" fill="url(#bg)" rx="${size * 0.15}"/>
  ${shapes}
  ${glow}
</svg>`;

  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function generateAvatarDataUrl(codename: string): string {
  return generateAvatarSvg(codename, 256);
}

function simpleHash(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash + str.charCodeAt(i)) & 0xffffffff;
  }
  return Math.abs(hash);
}
