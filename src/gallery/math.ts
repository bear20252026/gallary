export const SHEET_W = 1744;
export const SHEET_H = 2336;
export const CELL_INSET = 6;

export const COL_BOUNDS: readonly [number, number][] = [
  [0, 575],
  [585, 1158],
  [1168, 1743],
];

export const ROW_BOUNDS: readonly [number, number][] = [
  [0, 769],
  [779, 1545],
  [1555, 2335],
];

export const GALLERY = {
  R: 18,
  RIN: 12.2,
  H: 6.2,
  PW: 1.36,
  PH: (1.36 * 763) / 567,
  PY: 1.95,
  OUTER_COUNT: 36,
  INNER_COUNT: 24,
  STEP: (Math.PI * 2) / 36,
  INNER_STEP: (Math.PI * 2) / 24,
  GLIDE_DURATION: 0.95,
  INTRO_DURATION: 1.4,
  WALK_TAU: 0.36,
} as const;

export interface PrintCrop {
  x: number;
  y: number;
  w: number;
  h: number;
  repeatX: number;
  repeatY: number;
  offsetX: number;
  offsetY: number;
}

export interface CameraPose {
  th: number;
  r: number;
  yaw: number;
  y: number;
  pitch: number;
}

export function computePrintCrop(index: number): PrintCrop {
  const col = ((index % 3) + 3) % 3;
  const row = Math.floor(index / 3) % 3;
  const [colStart, colEnd] = COL_BOUNDS[col];
  const [rowStart, rowEnd] = ROW_BOUNDS[row];

  const x = colStart + CELL_INSET;
  const y = rowStart + CELL_INSET;
  const w = colEnd - colStart - CELL_INSET * 2;
  const h = rowEnd - rowStart - CELL_INSET * 2;

  return {
    x,
    y,
    w,
    h,
    repeatX: w / SHEET_W,
    repeatY: h / SHEET_H,
    offsetX: x / SHEET_W,
    offsetY: 1 - (y + h) / SHEET_H,
  };
}

export function computeDomCrop(
  crop: PrintCrop,
  width: number,
  height: number,
): { backgroundSize: string; backgroundPosition: string } {
  const sx = width / crop.w;
  const sy = height / crop.h;
  const bgW = SHEET_W * sx;
  const bgH = SHEET_H * sy;
  const posX = -crop.x * sx;
  const posY = -crop.y * sy;
  return {
    backgroundSize: `${bgW.toFixed(2)}px ${bgH.toFixed(2)}px`,
    backgroundPosition: `${posX.toFixed(2)}px ${posY.toFixed(2)}px`,
  };
}

export function getWalkOffset(isPortraitSmall: boolean): number {
  return isPortraitSmall ? 0.14 + 0.9 * GALLERY.STEP : 0.14;
}

export function getWalkPose(th: number, isPortraitSmall: boolean): CameraPose {
  if (isPortraitSmall) {
    return { th, r: 15.4, yaw: -0.42, y: 1.9, pitch: -0.1 };
  }
  return { th, r: 15.6, yaw: -0.3, y: 1.92, pitch: -0.12 };
}

export function getFocusPose(
  th: number,
  wall: 'outer' | 'inner',
  isPortraitSmall: boolean,
): CameraPose {
  const y = GALLERY.PY - (isPortraitSmall ? 1.05 : 0.52);
  if (wall === 'outer') {
    return {
      th,
      r: isPortraitSmall ? GALLERY.R - 5.2 : GALLERY.R - 4.26,
      yaw: Math.PI / 2,
      y,
      pitch: 0,
    };
  }
  return {
    th,
    r: isPortraitSmall ? GALLERY.RIN + 5.2 : GALLERY.RIN + 4.26,
    yaw: -Math.PI / 2,
    y,
    pitch: 0,
  };
}

export function shortestAngle(targetAngle: number, currentTh: number): number {
  const twoPi = Math.PI * 2;
  let diff = (targetAngle - currentTh) % twoPi;
  if (diff > Math.PI) diff -= twoPi;
  if (diff < -Math.PI) diff += twoPi;
  return currentTh + diff;
}

export function snapSlotTarget(
  currentTarget: number,
  dir: 1 | -1,
  dOffset: number,
): number {
  return (Math.round((currentTarget - dOffset) / GALLERY.STEP) - dir) * GALLERY.STEP + dOffset;
}

export function poseToCameraTransform(pose: CameraPose): {
  position: [number, number, number];
  lookAt: [number, number, number];
} {
  const cosTh = Math.cos(pose.th);
  const sinTh = Math.sin(pose.th);
  const px = pose.r * cosTh;
  const py = pose.y;
  const pz = pose.r * sinTh;

  // Forward tangent: (sin th, 0, -cos th); Outward normal: (cos th, 0, sin th)
  const cosYaw = Math.cos(pose.yaw);
  const sinYaw = Math.sin(pose.yaw);
  const dx = cosYaw * sinTh + sinYaw * cosTh;
  const dz = cosYaw * -cosTh + sinYaw * sinTh;

  return {
    position: [px, py, pz],
    lookAt: [px + dx, py + pose.pitch, pz + dz],
  };
}

export function easeOutQuad(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - (1 - c) * (1 - c);
}

export function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const inv = 1 - c;
  return 1 - inv * inv * inv;
}

export function easeOutQuart(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const inv = 1 - c;
  return 1 - inv * inv * inv * inv;
}

export function easeOutExpo(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c >= 1 ? 1 : 1 - Math.pow(2, -10 * c);
}

export function interpolateGlidePose(
  from: CameraPose,
  to: CameraPose,
  t: number,
): CameraPose {
  const kTh = easeOutQuart(t);
  const kYaw = easeOutQuad(t);
  const kOther = easeOutCubic(t);
  return {
    th: from.th + (to.th - from.th) * kTh,
    r: from.r + (to.r - from.r) * kOther,
    yaw: from.yaw + (to.yaw - from.yaw) * kYaw,
    y: from.y + (to.y - from.y) * kOther,
    pitch: from.pitch + (to.pitch - from.pitch) * kOther,
  };
}
