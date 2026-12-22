import type { AuthoritativeCustomerOutcome } from "./crowd-director.js";
import {
  BUYER_POOL_SIZE,
  type PasserbyBeat,
  type SaleBeat,
  type SceneShot,
  type StreetDirection,
  type StreetStoryboard,
} from "./storyboard.js";

export type StreetStoryboardInput = Readonly<{
  durationMs: number;
  prepared: number;
  sold: number;
  visibleSigns: number;
  priceCents: number;
  ambientPedestrianCount: number;
}>;

export type AuthoritativeStreetStoryboardInput = Readonly<{
  durationMs: number;
  prepared: number;
  visibleSigns: number;
  priceCents: number;
  outcomes: readonly AuthoritativeCustomerOutcome[];
}>;

export const MAX_STORYBOARD_CUPS = 400 as const;
export const MAX_STORYBOARD_SIGNS = 40 as const;
export const ACTIVE_STREET_DURATION_MS = 12_000 as const;
export const ENDING_CLOSEUP_DURATION_MS = 4000 as const;
export const MIN_STREET_PEDESTRIANS = 20 as const;
const MAX_PRICE_CENTS = 99_999;

const finiteInteger = (value: number, fallback: number): number =>
  Number.isFinite(value) ? Math.trunc(value) : fallback;

const clampInteger = (value: number, minimum: number, maximum: number): number =>
  Math.min(maximum, Math.max(minimum, finiteInteger(value, minimum)));

const saleDirection = (index: number): StreetDirection => (index % 2 === 0 ? -1 : 1);

export const formatPriceLabel = (priceCents: number): string => {
  const cents = clampInteger(priceCents, 0, MAX_PRICE_CENTS);
  if (cents === 0) {
    return "FREE";
  }
  return cents < 100 ? `${String(cents)}¢` : `$${(cents / 100).toFixed(2)}`;
};

const createShots = (durationMs: number, activeDurationMs: number): readonly SceneShot[] =>
  Object.freeze([
    Object.freeze({ kind: "stand", startAtMs: 0, endAtMs: activeDurationMs }),
    Object.freeze({ kind: "remaining", startAtMs: activeDurationMs, endAtMs: durationMs }),
  ]);

export const createStreetStoryboard = (input: StreetStoryboardInput): StreetStoryboard => {
  const durationMs = Math.max(1, finiteInteger(input.durationMs, 1));
  const minimumActiveDurationMs = Math.min(ACTIVE_STREET_DURATION_MS, durationMs);
  const closeupDurationMs = Math.min(
    ENDING_CLOSEUP_DURATION_MS,
    Math.max(0, durationMs - minimumActiveDurationMs),
  );
  const activeDurationMs = durationMs - closeupDurationMs;
  const prepared = clampInteger(input.prepared, 0, MAX_STORYBOARD_CUPS);
  const sold = clampInteger(input.sold, 0, prepared);
  const visibleSigns = clampInteger(input.visibleSigns, 0, MAX_STORYBOARD_SIGNS);
  const priceCents = clampInteger(input.priceCents, 0, MAX_PRICE_CENTS);
  const ambientPedestrianCount = Math.max(
    MIN_STREET_PEDESTRIANS,
    finiteInteger(input.ambientPedestrianCount, MIN_STREET_PEDESTRIANS),
  );
  const passerbyCount = Math.max(
    MIN_STREET_PEDESTRIANS,
    sold + 1,
    ambientPedestrianCount + visibleSigns * 2,
  );
  const advertisementRatio = visibleSigns === 0 ? 0 : Math.min(0.5, 0.12 + visibleSigns * 0.02);
  const adViewerCount =
    visibleSigns === 0
      ? 0
      : Math.min(passerbyCount, Math.max(1, Math.ceil(passerbyCount * advertisementRatio)));

  const purchaseWindowStart = Math.round(activeDurationMs * 0.22);
  const purchaseWindowEnd = Math.round(activeDurationMs * 0.68);
  const naturalApproachTravelMs = Math.min(1600, Math.max(1100, activeDurationMs * 0.16));
  const purchaseDurationMs = Math.min(220, Math.max(130, activeDurationMs * 0.028));
  const drinkDurationMs = Math.min(430, Math.max(240, activeDurationMs * 0.055));
  const naturalDepartTravelMs = Math.min(1600, Math.max(1300, activeDurationMs * 0.16));
  const purchaseTimes = Object.freeze(
    Array.from({ length: sold }, (_, index) =>
      sold === 1
        ? Math.round(activeDurationMs * 0.48)
        : Math.round(
            purchaseWindowStart +
              ((purchaseWindowEnd - purchaseWindowStart) * index) / Math.max(1, sold - 1),
          ),
    ),
  );
  let minimumSlotReuseGapMs = Number.POSITIVE_INFINITY;
  for (let index = 0; index + BUYER_POOL_SIZE < purchaseTimes.length; index += 1) {
    const purchaseAtMs = purchaseTimes[index];
    const nextPurchaseAtMs = purchaseTimes[index + BUYER_POOL_SIZE];
    if (purchaseAtMs === undefined || nextPurchaseAtMs === undefined) {
      continue;
    }
    minimumSlotReuseGapMs = Math.min(minimumSlotReuseGapMs, nextPurchaseAtMs - purchaseAtMs);
  }
  const fixedLifecycleMs = purchaseDurationMs + drinkDurationMs;
  const denseTravelBudgetMs = Number.isFinite(minimumSlotReuseGapMs)
    ? Math.max(2, minimumSlotReuseGapMs - fixedLifecycleMs - 16)
    : Number.POSITIVE_INFINITY;
  const approachTravelMs = Number.isFinite(denseTravelBudgetMs)
    ? Math.min(naturalApproachTravelMs, Math.max(1, Math.floor(denseTravelBudgetMs / 2)))
    : naturalApproachTravelMs;
  const departTravelMs = Number.isFinite(denseTravelBudgetMs)
    ? Math.min(
        naturalDepartTravelMs,
        Math.max(1, Math.floor(denseTravelBudgetMs - approachTravelMs)),
      )
    : naturalDepartTravelMs;

  const sales = Array.from({ length: sold }, (_, index): SaleBeat => {
    const purchaseAtMs = purchaseTimes[index] ?? 0;
    const purchaseEndAtMs = Math.min(
      activeDurationMs,
      Math.round(purchaseAtMs + purchaseDurationMs),
    );
    const drinkEndAtMs = Math.min(activeDurationMs, Math.round(purchaseEndAtMs + drinkDurationMs));
    return Object.freeze({
      saleNumber: index + 1,
      buyerIndex: index,
      approachAtMs: Math.max(0, Math.round(purchaseAtMs - approachTravelMs)),
      purchaseAtMs,
      purchaseEndAtMs,
      drinkEndAtMs,
      departAtMs: Math.min(activeDurationMs, Math.round(drinkEndAtMs + departTravelMs)),
      direction: saleDirection(index),
      lane: index % 3,
      remainingCups: prepared - index - 1,
    });
  });

  const initialPasserbyCount = Math.min(MIN_STREET_PEDESTRIANS, passerbyCount);
  const additionalPasserbyCount = Math.max(0, passerbyCount - initialPasserbyCount);
  const passersBy = Array.from({ length: passerbyCount }, (_, index): PasserbyBeat => {
    const seesAdvertisement = index < adViewerCount;
    const additionalIndex = index - initialPasserbyCount;
    const startAtMs =
      index < initialPasserbyCount
        ? 0
        : Math.round(
            (activeDurationMs * (additionalIndex + 1)) / Math.max(1, additionalPasserbyCount + 1),
          );
    return Object.freeze({
      pedestrianIndex: index,
      startAtMs,
      endAtMs: activeDurationMs,
      direction: index % 2 === 0 ? -1 : 1,
      lane: index % 4,
      seesAdvertisement,
      signIndex: seesAdvertisement && visibleSigns > 0 ? index % visibleSigns : -1,
    });
  });

  return Object.freeze({
    durationMs,
    activeDurationMs,
    prepared,
    sold,
    visibleSigns,
    priceCents,
    priceLabel: formatPriceLabel(priceCents),
    shots: createShots(durationMs, activeDurationMs),
    sales: Object.freeze(sales),
    passersBy: Object.freeze(passersBy),
    adViewerCount,
  });
};

const authoritativePasserbyIntent = (
  outcome: AuthoritativeCustomerOutcome,
): "pass-through" | "price-reject" | "stockout" => {
  if (outcome.awareness.kind === "unaware") {
    return "pass-through";
  }
  if (outcome.conversion.kind === "price-rejected") {
    return "price-reject";
  }
  return "stockout";
};

export const createAuthoritativeStreetStoryboard = (
  input: AuthoritativeStreetStoryboardInput,
): StreetStoryboard => {
  const purchased = input.outcomes
    .filter(
      (
        outcome,
      ): outcome is AuthoritativeCustomerOutcome &
        Readonly<{ fulfillment: Readonly<{ kind: "purchased"; saleIndex: number }> }> =>
        outcome.fulfillment.kind === "purchased",
    )
    .sort((left, right) => left.fulfillment.saleIndex - right.fulfillment.saleIndex);

  for (let index = 0; index < purchased.length; index += 1) {
    if (purchased[index]?.fulfillment.saleIndex !== index) {
      throw new RangeError("authoritative purchase saleIndex values must be contiguous from zero");
    }
  }

  const base = createStreetStoryboard({
    durationMs: input.durationMs,
    prepared: input.prepared,
    sold: purchased.length,
    visibleSigns: input.visibleSigns,
    priceCents: input.priceCents,
    ambientPedestrianCount: Math.max(MIN_STREET_PEDESTRIANS, input.outcomes.length),
  });

  if (base.sold !== purchased.length) {
    throw new RangeError("authoritative purchases cannot exceed prepared inventory");
  }

  const sales = base.sales.map((sale, index): SaleBeat => {
    const outcome = purchased[index];
    if (outcome === undefined) {
      throw new Error("missing authoritative purchase outcome");
    }
    const seesAdvertisement = outcome.awareness.kind === "advertising";
    return Object.freeze({
      ...sale,
      customerId: Number(outcome.id),
      visualSeed: Number(outcome.visualSeed),
      seesAdvertisement,
      signIndex: seesAdvertisement ? outcome.awareness.signIndex : -1,
    });
  });

  const nonPurchasers = input.outcomes.filter(
    (outcome) => outcome.fulfillment.kind !== "purchased",
  );
  const initialPasserbyCount = Math.min(MIN_STREET_PEDESTRIANS, nonPurchasers.length);
  const additionalPasserbyCount = Math.max(0, nonPurchasers.length - initialPasserbyCount);
  const passersBy = nonPurchasers.map((outcome, index): PasserbyBeat => {
    const additionalIndex = index - initialPasserbyCount;
    const startAtMs =
      index < initialPasserbyCount
        ? 0
        : Math.round(
            (base.activeDurationMs * (additionalIndex + 1)) /
              Math.max(1, additionalPasserbyCount + 1),
          );
    const seesAdvertisement = outcome.awareness.kind === "advertising";
    return Object.freeze({
      pedestrianIndex: index,
      startAtMs,
      endAtMs: base.activeDurationMs,
      direction: Number(outcome.id) % 2 === 0 ? -1 : 1,
      lane: Number(outcome.id) % 4,
      seesAdvertisement,
      signIndex: seesAdvertisement ? outcome.awareness.signIndex : -1,
      customerId: Number(outcome.id),
      visualSeed: Number(outcome.visualSeed),
      intentKind: authoritativePasserbyIntent(outcome),
    });
  });

  const adViewerCount = input.outcomes.filter(
    (outcome) => outcome.awareness.kind === "advertising",
  ).length;

  if (sales.length + passersBy.length !== input.outcomes.length) {
    throw new Error("authoritative storyboard must project every customer exactly once");
  }

  return Object.freeze({
    ...base,
    sold: sales.length,
    sales: Object.freeze(sales),
    passersBy: Object.freeze(passersBy),
    adViewerCount,
  });
};
