type Point = Readonly<{ x: number; z: number }>;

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
  const reach = storm ? 4 : 7;
  if (distance >= reach || distance < 0.01) {
    return 0;
  }
  const angle = Math.atan2(dx, dz) - heading;
  const forward = Math.max(0, Math.min(1, (Math.cos(angle) + 0.5) * 2));
  const proximity = Math.sin((Math.PI * distance) / reach);
  return Math.sin(angle) * forward * proximity * 0.85;
};
