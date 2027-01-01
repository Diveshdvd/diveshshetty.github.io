import sharp from "sharp";
import { outline } from "../lib/portrait";

export async function GET() {
  const photo = await sharp("src/assets/portrait.jpg")
    .jpeg({ quality: 96 })
    .toBuffer();
  const frame = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630">
    <rect width="1200" height="630" fill="#101011"/>
    <defs><pattern id="sun" patternUnits="userSpaceOnUse" width="12" height="12" patternTransform="rotate(-22)"><rect width="12" height="9" fill="#ff542c"/></pattern>
    <linearGradient id="fade" x2="0" y2="1"><stop offset=".34" stop-color="#ff542c"/><stop offset=".8" stop-color="#ff542c" stop-opacity="0"/></linearGradient></defs>
    <circle cx="882" cy="340" r="270" fill="url(#sun)"/>
    <circle cx="882" cy="340" r="270" fill="url(#fade)"/>
    <g stroke="#faf8f5" stroke-width="6" transform="translate(1100 106) rotate(12)"><path d="M-38 0H38M0-38V38M-33-19L33 19M-19-33L19 33M-33 19L33-19M-19 33L19-33"/></g>
    <circle cx="882" cy="340" r="294" stroke-dasharray="2 5" fill="none" stroke="#999999" stroke-width="1"/>
    <g transform="translate(556 -12) scale(.82)">
      <clipPath id="mask"><path d="${outline}"/></clipPath>
      <image width="800" height="800" clip-path="url(#mask)" xlink:href="data:image/jpeg;base64,${photo.toString("base64")}"/>
    </g>
    <g fill="#faf8f5" font-family="sans-serif" font-size="143" font-weight="bold" letter-spacing="-9">
      <text x="60" y="290">Divesh</text><text x="60" y="420">Shetty<tspan fill="#ff6038">.</tspan></text>
    </g>
    <text x="70" y="122" font-family="monospace" font-size="26" letter-spacing="3" fill="#ff6038">SOFTWARE DEVELOPER</text>
    <text x="70" y="535" font-family="sans-serif" font-size="28" fill="#d0ceca">diveshshetty.in</text>
  </svg>`;
  const png = await sharp(new TextEncoder().encode(frame)).png().toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png" },
  });
}
