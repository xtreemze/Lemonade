import { spawnSync } from "node:child_process";

const blankIntervals = (filePath) => {
  const result = spawnSync(
    "ffmpeg",
    [
      "-hide_banner",
      "-nostats",
      "-loglevel",
      "info",
      "-i",
      filePath,
      "-vf",
      "blackdetect=d=0.5:pic_th=0.98:pix_th=0.02",
      "-an",
      "-f",
      "null",
      "-",
    ],
    { encoding: "utf8" },
  );
  if (result.status !== 0) {
    throw new Error(
      `ffmpeg visual decode failed for ${filePath}: ${result.error ?? result.stderr}`,
    );
  }
  return result.stderr.split("\n").filter((line) => line.includes("black_start:"));
};

export const assertVisuallyPresent = (filePath, sourcePath) => {
  const output = blankIntervals(filePath);
  if (output.length === 0) {
    return;
  }
  const details = [`${filePath} contains a sustained near-blank segment`, ...output];
  if (sourcePath !== undefined) {
    details.push(`Raw capture ${sourcePath}`);
    const source = blankIntervals(sourcePath);
    if (source.length === 0) {
      details.push("No sustained near-blank segment detected in raw capture.");
    }
    details.push(...source);
  }
  throw new Error(details.join("\n"));
};
