import type { Group, Object3D } from "three";
import { BoxGeometry, CylinderGeometry, Mesh, MeshStandardMaterial, SphereGeometry } from "three";

import type { CharacterExpressionPose } from "./character-model.js";
import type { CharacterProfile } from "./characters.js";

export type CharacterGender = "male" | "female";
export type CharacterAgeGroup = "adult" | "child";
export type CharacterExpression = "smile" | "neutral" | "focused" | "curious";
export type CharacterIdentity = Readonly<{
  gender: CharacterGender;
  ageGroup: CharacterAgeGroup;
  garmentStyle: 0 | 1 | 2 | 3;
  hairDetail: 0 | 1 | 2 | 3;
  bagStyle: 0 | 1 | 2 | 3;
  expression: CharacterExpression;
}>;

const material = (color: number): MeshStandardMaterial =>
  new MeshStandardMaterial({ color, flatShading: false, roughness: 0.88 });

const expressions = ["smile", "neutral", "focused", "curious"] as const;

export const characterIdentityFor = (
  index: number,
  profile: CharacterProfile,
): CharacterIdentity => {
  const actorIndex = Number.isFinite(index) ? Math.abs(Math.trunc(index)) : 0;
  const identityIndex = (profile.hairStyle + profile.accessory + actorIndex) & 3;
  const ageGroup = actorIndex >= 10_000 || Math.floor(actorIndex / 2) % 3 !== 2 ? "adult" : "child";
  const bagStyle =
    actorIndex >= 10_000
      ? 0
      : ageGroup === "child"
        ? (((actorIndex % 3) + 1) as 1 | 2 | 3)
        : (((identityIndex + actorIndex) & 3) as 0 | 1 | 2 | 3);
  return Object.freeze({
    gender: actorIndex % 2 === 0 ? "male" : "female",
    ageGroup,
    garmentStyle: identityIndex as 0 | 1 | 2 | 3,
    hairDetail: ((identityIndex + profile.hairStyle + actorIndex) & 3) as 0 | 1 | 2 | 3,
    bagStyle,
    expression: expressions[(identityIndex + profile.accessory) & 3] ?? "neutral",
  });
};

const mark = <T extends Object3D>(object: T, role: string): T => {
  object.userData["sceneRole"] = role;
  return object;
};

type CharacterFacePart = "brow" | "mouth" | "eye-white" | "eye-pupil";
type CharacterFaceSide = -1 | 0 | 1;

const markFacePart = <T extends Object3D>(
  object: T,
  part: CharacterFacePart,
  side: CharacterFaceSide,
): T => {
  object.userData["characterFacePart"] = part;
  object.userData["characterFaceSide"] = side;
  object.userData["characterFaceBaseX"] = object.position.x;
  object.userData["characterFaceBaseY"] = object.position.y;
  object.userData["characterFaceBaseRotationZ"] = object.rotation.z;
  object.userData["characterFaceBaseScaleY"] = object.scale.y;
  return object;
};

const faceNumber = (object: Object3D, key: string, fallback: number): number => {
  const value: unknown = object.userData[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
};

const clamp01 = (value: number): number =>
  Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));

const clampSigned = (value: number): number =>
  Math.min(1, Math.max(-1, Number.isFinite(value) ? value : 0));

export const applyCharacterExpressionPose = (
  root: Object3D,
  expression: CharacterExpressionPose,
): void => {
  const blink = clamp01(expression.blink);
  const gazeX = clampSigned(expression.gazeX);
  const gazeY = clampSigned(expression.gazeY);
  const mouthOpen = clamp01(expression.mouthOpen);
  const browTilt = clampSigned(expression.browTilt);
  const mouthCurve = clampSigned(expression.mouthCurve);
  const valence = clampSigned(expression.valence);

  root.traverse((object) => {
    const part: unknown = object.userData["characterFacePart"];
    if (typeof part !== "string") {
      return;
    }

    const side = faceNumber(object, "characterFaceSide", 0);
    const baseX = faceNumber(object, "characterFaceBaseX", object.position.x);
    const baseY = faceNumber(object, "characterFaceBaseY", object.position.y);
    const baseRotationZ = faceNumber(object, "characterFaceBaseRotationZ", object.rotation.z);
    const baseScaleY = faceNumber(object, "characterFaceBaseScaleY", object.scale.y);

    if (part === "eye-white") {
      object.scale.y = baseScaleY * Math.max(0.08, 1 - blink * 0.92);
    } else if (part === "eye-pupil") {
      object.position.x = baseX + gazeX * 0.018;
      object.position.y = baseY + gazeY * 0.014;
      object.scale.y = baseScaleY * Math.max(0.08, 1 - blink * 0.92);
    } else if (part === "brow") {
      object.rotation.z = baseRotationZ - side * browTilt;
      object.position.y = baseY + Math.abs(browTilt) * 0.008;
    } else if (part === "mouth") {
      object.rotation.z = baseRotationZ + side * mouthCurve;
      object.position.y = baseY + valence * 0.008 - mouthOpen * 0.012;
      object.scale.y = baseScaleY * (1 + mouthOpen * 2.4);
    }
  });
};

const characterBodyDecorationRoot = (root: Group): Group => {
  let anchor: Group | undefined;
  root.traverse((object) => {
    if (anchor === undefined && object.userData["characterBodyDecorationAnchor"] === true) {
      anchor = object as Group;
    }
  });
  return anchor ?? root;
};

const disposeDecorationTree = (root: Object3D): void => {
  root.traverse((object) => {
    if (!(object instanceof Mesh)) {
      return;
    }
    object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const entry of materials) {
      entry.dispose();
    }
  });
};

const clearDecorationChildren = (root: Object3D): void => {
  for (const child of root.children.slice()) {
    root.remove(child);
    disposeDecorationTree(child);
  }
};

export const clearCharacterDecorations = (root: Group, head: Mesh): void => {
  clearDecorationChildren(head);
  clearDecorationChildren(characterBodyDecorationRoot(root));
  Reflect.deleteProperty(root.userData, "characterGender");
  Reflect.deleteProperty(root.userData, "characterAgeGroup");
  root.userData["characterDecorated"] = false;
};

const addFaceBar = (
  head: Mesh,
  width: number,
  position: readonly [number, number, number],
  rotationZ: number,
  color: number,
  part: "brow" | "mouth",
  side: -1 | 1,
): Mesh => {
  const bar = mark(
    new Mesh(new BoxGeometry(width, 0.022, 0.024), material(color)),
    "face-expression",
  );
  bar.position.set(...position);
  bar.rotation.z = rotationZ;
  markFacePart(bar, part, side);
  head.add(bar);
  return bar;
};

export const decorateCharacterHead = (
  head: Mesh,
  profile: CharacterProfile,
  identity: CharacterIdentity,
  includeExpression = true,
): void => {
  head.scale.x *= profile.headWidthScale;
  head.scale.y *= profile.headHeightScale;

  const eyeWhiteMaterial = material(0xf5_f2_e8);
  const pupilMaterial = material(0x26_32_38);
  for (const direction of [-1, 1] as const) {
    const white = mark(
      new Mesh(new SphereGeometry(0.038, 9, 7), eyeWhiteMaterial.clone()),
      "eye-white",
    );
    white.scale.set(1.08, 0.82, 0.42);
    white.position.set(direction * profile.eyeSpacing, 0.047, 0.251);
    markFacePart(white, "eye-white", direction);
    head.add(white);

    const pupil = mark(
      new Mesh(new SphereGeometry(0.015, 8, 6), pupilMaterial.clone()),
      "eye-pupil",
    );
    pupil.position.set(direction * profile.eyeSpacing, 0.047, 0.273);
    markFacePart(pupil, "eye-pupil", direction);
    head.add(pupil);
  }

  const nose = new Mesh(new SphereGeometry(0.038, 8, 6), material(profile.skinColor));
  nose.scale.set(0.8, 1, 1.25);
  nose.position.set(0, -0.015, 0.258);
  head.add(nose);

  if (includeExpression) {
    const expressionColor = 0x4d_30_2d;
    const browTilt =
      identity.expression === "curious"
        ? 0.16
        : identity.expression === "focused"
          ? -0.13
          : identity.expression === "smile"
            ? 0.06
            : 0;
    addFaceBar(
      head,
      0.075,
      [-profile.eyeSpacing, 0.112, 0.264],
      browTilt,
      expressionColor,
      "brow",
      -1,
    );
    addFaceBar(
      head,
      0.075,
      [profile.eyeSpacing, 0.112, 0.264],
      -browTilt,
      expressionColor,
      "brow",
      1,
    );

    const mouthTilt =
      identity.expression === "smile"
        ? 0.24
        : identity.expression === "focused"
          ? -0.14
          : identity.expression === "curious"
            ? 0.08
            : 0;
    const mouthY = identity.expression === "focused" ? -0.098 : -0.105;
    addFaceBar(head, 0.07, [-0.035, mouthY, 0.266], -mouthTilt, 0x8b_4c_48, "mouth", -1);
    addFaceBar(head, 0.07, [0.035, mouthY, 0.266], mouthTilt, 0x8b_4c_48, "mouth", 1);
  }

  // Every hairstyle starts with a full crown shell. Style-specific geometry sits
  // on top of it, preventing the scalp pinhole that appeared with partial caps.
  const crown = mark(
    new Mesh(new SphereGeometry(0.282, 12, 8), material(profile.hairColor)),
    "hair-cover",
  );
  crown.scale.set(1.06, 0.68, 0.98);
  crown.position.set(0, 0.12, -0.012);
  head.add(crown);

  if (profile.hairStyle === 1) {
    for (const direction of [-1, 1] as const) {
      const sideHair = mark(
        new Mesh(new BoxGeometry(0.085, 0.26, 0.18), material(profile.hairColor)),
        "hair-cover",
      );
      sideHair.position.set(direction * 0.235, 0.035, -0.025);
      sideHair.rotation.z = direction * 0.08;
      head.add(sideHair);
    }
  } else if (profile.hairStyle === 2) {
    const fringe = mark(
      new Mesh(new BoxGeometry(0.42, 0.1, 0.12), material(profile.hairColor)),
      "hair-cover",
    );
    fringe.position.set(0, 0.13, 0.205);
    fringe.rotation.z = identity.gender === "female" ? -0.08 : 0.04;
    head.add(fringe);
  } else if (profile.hairStyle === 3) {
    const bun = mark(
      new Mesh(new SphereGeometry(0.12, 9, 7), material(profile.hairColor)),
      "hair-cover",
    );
    bun.position.set(identity.gender === "female" ? 0.14 : -0.12, 0.255, -0.12);
    head.add(bun);
  }

  const hairMaterial = material(profile.hairColor);
  if (identity.hairDetail === 0) {
    for (const offset of [-0.11, 0, 0.11]) {
      const tuft = mark(
        new Mesh(new SphereGeometry(0.075, 8, 6), hairMaterial.clone()),
        "hair-detail",
      );
      tuft.scale.set(0.78, 1.28, 0.72);
      tuft.position.set(offset, 0.285 - Math.abs(offset) * 0.22, 0.045);
      head.add(tuft);
    }
  } else if (identity.hairDetail === 1) {
    for (const direction of [-1, 1] as const) {
      const lock = mark(
        new Mesh(new CylinderGeometry(0.035, 0.05, 0.3, 7), hairMaterial.clone()),
        "hair-detail",
      );
      lock.position.set(direction * 0.235, 0.015, 0.02);
      lock.rotation.z = direction * 0.08;
      head.add(lock);
    }
  } else if (identity.hairDetail === 2) {
    const ponytail = mark(
      new Mesh(new SphereGeometry(0.12, 9, 7), hairMaterial.clone()),
      "hair-detail",
    );
    ponytail.scale.set(0.72, 1.45, 0.72);
    ponytail.position.set(identity.gender === "female" ? 0.15 : -0.13, 0.03, -0.255);
    ponytail.rotation.z = identity.gender === "female" ? -0.22 : 0.22;
    head.add(ponytail);
  } else {
    for (const direction of [-1, 1] as const) {
      const curl = mark(
        new Mesh(new SphereGeometry(0.095, 9, 7), hairMaterial.clone()),
        "hair-detail",
      );
      curl.scale.set(0.82, 1.12, 0.8);
      curl.position.set(direction * 0.19, 0.18, -0.15);
      head.add(curl);
    }
  }

  if (profile.accessory === 1) {
    const brim = new Mesh(new BoxGeometry(0.46, 0.035, 0.34), material(profile.hairColor));
    brim.position.set(0, 0.23, 0.05);
    head.add(brim);
  } else if (profile.accessory === 2) {
    const bridge = new Mesh(new BoxGeometry(0.18, 0.018, 0.018), material(0x27_30_36));
    bridge.position.set(0, 0.035, 0.275);
    head.add(bridge);
  }
};

const addGarment = (root: Group, mesh: Mesh, position: readonly [number, number, number]): Mesh => {
  mark(mesh, "garment-detail");
  mesh.position.set(...position);
  root.add(mesh);
  return mesh;
};

export const decorateCharacterBody = (
  root: Group,
  profile: CharacterProfile,
  identity: CharacterIdentity,
): void => {
  root.userData["characterGender"] = identity.gender;
  root.userData["characterAgeGroup"] = identity.ageGroup;
  const bodyRoot = characterBodyDecorationRoot(root);

  const cloth = material(profile.clothingColor);
  const trim = material(profile.trouserColor);
  const collar = addGarment(
    bodyRoot,
    new Mesh(new CylinderGeometry(0.255, 0.275, 0.075, 10), cloth.clone()),
    [0, 1.45, 0],
  );
  collar.scale.x = identity.gender === "female" ? 0.92 : 1;

  const hem = addGarment(
    bodyRoot,
    new Mesh(
      new CylinderGeometry(
        identity.gender === "female" ? 0.31 : 0.34,
        identity.gender === "female" ? 0.37 : 0.35,
        0.09,
        10,
      ),
      cloth.clone(),
    ),
    [0, 0.61, 0],
  );

  if (identity.garmentStyle === 0) {
    const stripe = addGarment(
      bodyRoot,
      new Mesh(new BoxGeometry(0.48, 0.1, 0.035), trim.clone()),
      [0, 1.04, 0.31],
    );
    stripe.rotation.z = 0.015;
  } else if (identity.garmentStyle === 1) {
    for (const direction of [-1, 1] as const) {
      const panel = addGarment(
        bodyRoot,
        new Mesh(new BoxGeometry(0.2, 0.68, 0.045), cloth.clone()),
        [direction * 0.115, 1.03, 0.305],
      );
      panel.rotation.z = direction * 0.035;
    }
  } else if (identity.garmentStyle === 2) {
    const lower = addGarment(
      bodyRoot,
      new Mesh(
        new CylinderGeometry(
          identity.gender === "female" ? 0.33 : 0.31,
          identity.gender === "female" ? 0.44 : 0.36,
          0.34,
          10,
        ),
        cloth.clone(),
      ),
      [0, 0.69, 0],
    );
    lower.rotation.y = 0.05;
  } else {
    const pocket = addGarment(
      bodyRoot,
      new Mesh(new BoxGeometry(0.36, 0.19, 0.06), trim.clone()),
      [0, 0.88, 0.31],
    );
    pocket.rotation.x = -0.03;
    const hood = addGarment(
      bodyRoot,
      new Mesh(new SphereGeometry(0.27, 10, 7), cloth.clone()),
      [0, 1.48, -0.09],
    );
    hood.scale.set(0.92, 0.55, 0.5);
  }

  const accent = material(
    identity.garmentStyle % 2 === 0 ? profile.trouserColor : profile.clothingColor,
  );
  if (identity.garmentStyle === 0 || identity.garmentStyle === 3) {
    const belt = addGarment(
      bodyRoot,
      new Mesh(new BoxGeometry(0.54, 0.055, 0.05), accent.clone()),
      [0, 0.78, 0.29],
    );
    belt.rotation.z = -0.01;
  }
  if (identity.garmentStyle === 1 || identity.garmentStyle === 3) {
    for (const direction of [-1, 1] as const) {
      const cuff = addGarment(
        bodyRoot,
        new Mesh(new CylinderGeometry(0.09, 0.09, 0.08, 8), accent.clone()),
        [direction * 0.35, 1.08, 0],
      );
      cuff.rotation.z = Math.PI / 2;
    }
  }
  if (identity.garmentStyle === 2) {
    const scarf = addGarment(
      bodyRoot,
      new Mesh(new CylinderGeometry(0.27, 0.29, 0.08, 10), accent.clone()),
      [0, 1.39, 0],
    );
    scarf.rotation.y = 0.08;
  }

  const bagMaterial = material(profile.trouserColor);
  if (identity.bagStyle === 1) {
    const bag = mark(
      new Mesh(new BoxGeometry(0.42, 0.52, 0.18), bagMaterial.clone()),
      "character-bag",
    );
    bag.position.set(0, 1.02, -0.31);
    bodyRoot.add(bag);
    for (const direction of [-1, 1] as const) {
      const strap = mark(
        new Mesh(new BoxGeometry(0.045, 0.72, 0.035), bagMaterial.clone()),
        "character-bag",
      );
      strap.position.set(direction * 0.2, 1.14, -0.16);
      strap.rotation.z = direction * 0.08;
      bodyRoot.add(strap);
    }
  } else if (identity.bagStyle === 2) {
    const strap = mark(
      new Mesh(new BoxGeometry(0.045, 0.92, 0.035), bagMaterial.clone()),
      "character-bag",
    );
    strap.position.set(0, 1.12, 0.31);
    strap.rotation.z = -0.42;
    bodyRoot.add(strap);
    const satchel = mark(
      new Mesh(new BoxGeometry(0.32, 0.28, 0.12), bagMaterial.clone()),
      "character-bag",
    );
    satchel.position.set(0.28, 0.78, 0.31);
    bodyRoot.add(satchel);
  } else if (identity.bagStyle === 3) {
    const tote = mark(
      new Mesh(new BoxGeometry(0.34, 0.38, 0.1), bagMaterial.clone()),
      "character-bag",
    );
    tote.position.set(0.43, 0.72, 0.02);
    bodyRoot.add(tote);
    const handle = mark(
      new Mesh(new CylinderGeometry(0.035, 0.035, 0.34, 7), bagMaterial.clone()),
      "character-bag",
    );
    handle.position.set(0.43, 1.01, 0.02);
    handle.rotation.z = Math.PI / 2;
    bodyRoot.add(handle);
  }

  // Articulated rigs provide a compensated chest-space anchor so authored
  // body coordinates preserve their neutral placement while following posture.
  hem.rotation.y = identity.garmentStyle * 0.015;
};

export const decorateCharacter = (
  root: Group,
  head: Mesh,
  profile: CharacterProfile,
  index: number,
  includeExpression = true,
): void => {
  const identity = characterIdentityFor(index, profile);
  decorateCharacterBody(root, profile, identity);
  decorateCharacterHead(head, profile, identity, includeExpression);
  root.userData["characterDecorated"] = true;
};

export const decorateSellerExpression = (
  eyebrows: readonly [Group, Group],
  mouth: readonly [Group, Group],
): void => {
  const expressionMaterial = material(0x3a_2a_25);
  eyebrows.forEach((brow, index) => {
    markFacePart(brow, "brow", index === 0 ? -1 : 1);
    const mesh = mark(
      new Mesh(new BoxGeometry(0.11, 0.018, 0.018), expressionMaterial.clone()),
      "face-expression",
    );
    brow.add(mesh);
  });
  mouth.forEach((half, index) => {
    markFacePart(half, "mouth", index === 0 ? -1 : 1);
    const mesh = mark(
      new Mesh(new BoxGeometry(0.12, 0.018, 0.018), expressionMaterial.clone()),
      "face-expression",
    );
    half.add(mesh);
  });
};

export type DecoratableCharacter = Readonly<{
  root: Group;
  head: Mesh;
  profile: CharacterProfile;
}>;

const characterProfileIndexFor = (person: DecoratableCharacter, fallbackIndex: number): number => {
  const profileIndex: unknown = person.root.userData["characterProfileIndex"];
  return typeof profileIndex === "number" && Number.isFinite(profileIndex)
    ? Math.abs(Math.trunc(profileIndex))
    : fallbackIndex;
};

export const decorateSceneCharacters = (
  customers: readonly DecoratableCharacter[],
  buyers: readonly DecoratableCharacter[],
  seller: DecoratableCharacter,
  eyebrows: readonly [Group, Group],
  mouth: readonly [Group, Group],
): void => {
  customers.forEach((person, index) => {
    if (person.root.userData["characterDecorated"] === true) {
      return;
    }
    decorateCharacter(
      person.root,
      person.head,
      person.profile,
      characterProfileIndexFor(person, index),
    );
  });
  buyers.forEach((person, index) => {
    if (person.root.userData["characterDecorated"] === true) {
      return;
    }
    decorateCharacter(
      person.root,
      person.head,
      person.profile,
      characterProfileIndexFor(person, index + customers.length),
    );
  });
  decorateCharacter(
    seller.root,
    seller.head,
    seller.profile,
    characterProfileIndexFor(seller, 10_001),
    false,
  );
  decorateSellerExpression(eyebrows, mouth);
};
