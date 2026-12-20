import { describe, expect, it } from "vitest";

import { crowdPosesAt } from "../src/crowd-motion.js";
import { signGlanceYaw } from "../src/sign-glance.js";
import type { PasserbyBeat } from "../src/storyboard.js";

describe("authoritative customer attention", () => {
  it("uses each of seven identities once even when more rigs are available", () => {
    const beats = Array.from(
      { length: 7 },
      (_, index): PasserbyBeat => ({
        pedestrianIndex: index,
        customerId: index,
        visualSeed: 100 + index,
        startAtMs: 0,
        endAtMs: 6000,
        direction: 1,
        lane: 0,
        seesAdvertisement: index > 0,
        signIndex: index - 1,
      }),
    );
    const poses = crowdPosesAt(beats, 28, 500, 6000);
    expect(poses.map((pose) => pose?.customerId)).toEqual(beats.map((beat) => beat.customerId));
    expect(poses.map((pose) => pose?.signIndex)).toEqual(beats.map((beat) => beat.signIndex));
  });

  it("turns toward nearby signs with shorter storm exposure and no backward snap", () => {
    const origin = { x: 0, z: 0 };
    const yaw = (x: number, z: number, storm = false) =>
      signGlanceYaw(origin, 0, { x, z }, storm);
    expect(yaw(2, 1)).toBeGreaterThan(0);
    expect(yaw(-2, 1)).toBeCloseTo(-yaw(2, 1));
    expect(yaw(4, 1)).toBeGreaterThan(0);
    expect(yaw(4, 1, true)).toBe(0);
    expect(yaw(1, -3)).toBe(0);
    expect(yaw(0, 0)).toBe(0);
  });
});
