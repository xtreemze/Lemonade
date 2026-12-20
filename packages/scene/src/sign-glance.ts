type Point = Readonly<{ x: number; z: number }>;

const STORM_RANGE = 4;
const NORMAL_RANGE = 7;
const MIN_DISTANCE = 0.01;
const SHOULDER_FADE = 0.5;
const MAX_TURN_RADIANS = 0.85;

// Three's character faces local +Z. Fade before the sign passes behind the shoulder
// so the shortest-angle wrap cannot flip the head across the body.
export const signGlanceYaw = (
  origin: Point,
  heading: number,
  sign: Point,
  storm: boolean,
): number => {
  const dx = sign.x - origin.x;
  const dz = sign.z - origin.z;
  const distance = Math.hypot(dx, dz);
  let reach = NORMAL_RANGE;
  if (storm) {
    reach = STORM_RANGE;
  }
  if (distance >= reach || distance < MIN_DISTANCE) {
    return 0;
  }
  const angle = Math.atan2(dx, dz) - heading;
  const forward = Math.max(0, Math.min(1, (Math.cos(angle) + SHOULDER_FADE) * 2));
  const proximity = Math.sin((Math.PI * distance) / reach);
  return Math.sin(angle) * forward * proximity * MAX_TURN_RADIANS;
};
