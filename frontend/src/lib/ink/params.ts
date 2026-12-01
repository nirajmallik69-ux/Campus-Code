import type { Theme } from "./theme";

export interface InkParams {
  duration: number;
  tendril: number;
  noiseScale: number;
  softness: number;
  drift: number;
  timeScale: number;
}

export const inkParams: InkParams = {
  duration: 1.25,
  tendril: 1,
  noiseScale: 1,
  softness: 1.4,
  drift: 1,
  timeScale: 1,
};

/** Pigment colour pooled at the frontier, keyed by the theme being revealed. */
export const RIM_COLOR: Record<Theme, [number, number, number]> = {
  dark: [0.02, 0.03, 0.06],
  light: [0.98, 0.99, 1.0],
};
