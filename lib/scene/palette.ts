import { Color, LinearSRGBColorSpace } from "three";

// "Blue hour": the scene's share of the tokens in app/globals.css. WebGL
// can't read CSS variables, so keep the two in step by hand.
export const NIGHT = 0x0d1a23;
export const DUSK = 0x3b6074;
export const GLOW = 0xee9a78;
export const HEADLIGHT = 0xffe3b3;
export const TAILLIGHT = 0xff5436;
export const SLOW = 0x4fa3bd;

/** A colour for the custom shaders, which work in display values and skip
 * three's linear conversion. */
export function shaderColor(hex: number): Color {
  return new Color().setHex(hex, LinearSRGBColorSpace);
}
