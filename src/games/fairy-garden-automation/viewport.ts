// Fit the planet between the floating controls and any open drawer.
// World projection, zoom and orbit stay independent of screen size.
export function mapViewport(width: number, height: number, drawer: boolean, focus: boolean) {
  const short = height <= 540 && width > height;
  const narrow = width < 860 && !short;
  const top = focus ? 0 : short ? 49 : narrow ? 139 : 102;
  const bottom = focus ? 0 : short ? 72 : narrow ? 83 : 98;
  const reserveX = drawer && !narrow ? (short ? Math.min(350, width * 0.44) : Math.min(388, width * 0.38)) + 14 : 0;
  const reserveY = drawer && narrow ? Math.min(340, height * 0.4) + 8 : 0;
  const roomX = width - reserveX;
  const roomY = Math.max(height * 0.3, height - top - bottom - reserveY);
  const scale = Math.min(roomX / 568, roomY / 560);
  const x = roomX / 2 - scale * 390;
  const y = top + roomY / 2 - scale * 300;
  return {
    scale, x, y,
    left: -x / scale, top: -y / scale, right: (width - x) / scale, bottom: (height - y) / scale,
  };
}
