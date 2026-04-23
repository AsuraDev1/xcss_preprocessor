declare module 'csscolorparser' {
  /**
   * Represents a color with RGBA values
   */
  export class Color {
    constructor(color: string | Color);
    
    // RGB values (0-255)
    r: number;
    g: number;
    b: number;
    a: number; // 0-1
    
    /**
     * Convert to RGB array
     */
    toRGB(): [number, number, number];
    
    /**
     * Convert to RGBA array
     */
    toRGBA(): [number, number, number, number];
    
    /**
     * Convert to HSL array
     */
    toHSL(): [number, number, number];
    
    /**
     * Convert to HSLA array
     */
    toHSLA(): [number, number, number, number];
    
    /**
     * Convert to hex string (e.g., "#ff0000")
     */
    toHex(): string;
    
    /**
     * Convert to CSS string
     */
    toString(): string;
    
    /**
     * Clone the color
     */
    clone(): Color;
    
    /**
     * Lighten the color by a percentage (0-100)
     */
    lighten(amount: number): Color;
    
    /**
     * Darken the color by a percentage (0-100)
     */
    darken(amount: number): Color;
    
    /**
     * Mix with another color
     */
    mix(other: Color, weight?: number): Color;
    
    /**
     * Saturate the color
     */
    saturate(amount: number): Color;
    
    /**
     * Desaturate the color
     */
    desaturate(amount: number): Color;
    
    /**
     * Rotate the hue
     */
    rotate(amount: number): Color;
  }

  /**
   * Parse a CSS color string to a Color object
   */
  export function parseCSSColor(colorStr: string): Color | null;

  /**
   * Parse a CSS color string to RGBA values
   */
  export function parseToRGBA(colorStr: string): [number, number, number, number] | null;

  /**
   * Create a Color from RGB values
   */
  export function fromRGB(r: number, g: number, b: number, a?: number): Color;

  /**
   * Create a Color from HSL values
   */
  export function fromHSL(h: number, s: number, l: number, a?: number): Color;

  /**
   * Create a Color from a hex string
   */
  export function fromHex(hex: string): Color | null;
}