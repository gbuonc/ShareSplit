import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create a simple SVG icon generator
function generateSVGIcon(size, color = '#3b82f6') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs>
      <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:${color};stop-opacity:1" />
        <stop offset="100%" style="stop-color:#1d4ed8;stop-opacity:1" />
      </linearGradient>
    </defs>
    <rect width="${size}" height="${size}" rx="${size * 0.2}" fill="url(#grad)"/>
    <g transform="translate(${size * 0.2}, ${size * 0.2})">
      <circle cx="${size * 0.15}" cy="${size * 0.15}" r="${size * 0.08}" fill="white" opacity="0.9"/>
      <rect x="${size * 0.05}" y="${size * 0.3}" width="${size * 0.5}" height="${size * 0.04}" rx="${size * 0.02}" fill="white" opacity="0.8"/>
      <rect x="${size * 0.05}" y="${size * 0.4}" width="${size * 0.4}" height="${size * 0.04}" rx="${size * 0.02}" fill="white" opacity="0.6"/>
      <rect x="${size * 0.05}" y="${size * 0.5}" width="${size * 0.3}" height="${size * 0.04}" rx="${size * 0.02}" fill="white" opacity="0.4"/>
      <text x="${size * 0.3}" y="${size * 0.18}" font-family="Arial, sans-serif" font-size="${size * 0.08}" font-weight="bold" fill="white">SplitEx</text>
    </g>
  </svg>`;
}

// Icon sizes needed for PWA
const iconSizes = [16, 32, 72, 96, 128, 144, 152, 192, 384, 512];

// Create icons directory if it doesn't exist
const iconsDir = path.join(__dirname, '..', 'public', 'icons');
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

console.log('Generating PWA icons...');

// Generate SVG icons for each size
iconSizes.forEach(size => {
  const svgContent = generateSVGIcon(size);
  const filename = `icon-${size}x${size}.svg`;
  const filepath = path.join(iconsDir, filename);
  
  fs.writeFileSync(filepath, svgContent);
  console.log(`Generated: ${filename}`);
});

// Generate a special maskable icon (for Android adaptive icons)
const maskableSVG = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#3b82f6;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#1d4ed8;stop-opacity:1" />
    </linearGradient>
  </defs>
  <circle cx="256" cy="256" r="256" fill="url(#grad)"/>
  <g transform="translate(128, 128)">
    <circle cx="64" cy="64" r="32" fill="white" opacity="0.9"/>
    <rect x="32" y="128" width="192" height="16" rx="8" fill="white" opacity="0.8"/>
    <rect x="32" y="160" width="160" height="16" rx="8" fill="white" opacity="0.6"/>
    <rect x="32" y="192" width="128" height="16" rx="8" fill="white" opacity="0.4"/>
    <text x="128" y="80" font-family="Arial, sans-serif" font-size="24" font-weight="bold" fill="white" text-anchor="middle">SplitEx</text>
  </g>
</svg>`;

fs.writeFileSync(path.join(iconsDir, 'icon-maskable-512x512.svg'), maskableSVG);
console.log('Generated: icon-maskable-512x512.svg');

// Generate Safari pinned tab icon (monochrome)
const safariIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <path d="M128 128h256v64H128zm0 96h224v64H128zm0 96h192v64H128zm256-192a64 64 0 1 0-64-64 64 64 0 0 0 64 64z" fill="black"/>
</svg>`;

fs.writeFileSync(path.join(iconsDir, 'safari-pinned-tab.svg'), safariIcon);
console.log('Generated: safari-pinned-tab.svg');

console.log('\n✅ All PWA icons generated successfully!');
console.log('📝 Note: These are placeholder icons. Consider replacing them with professionally designed icons for production.'); 