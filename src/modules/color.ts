import * as csscolorparser from 'csscolorparser';

export const ColorModule = {
  /**
   * Parse a color string to a Color object
   */
  parse: (args: any[]): csscolorparser.Color => {
    const [colorStr] = args;
    if (typeof colorStr !== 'string') {
      throw new Error('Color.parse expects a string');
    }
    
    const color = csscolorparser.parseCSSColor(colorStr);
    if (!color) {
      throw new Error(`Invalid color string: ${colorStr}`);
    }
    
    return color;
  },

  /**
   * Create RGB color
   */
  rgb: (args: any[]): csscolorparser.Color => {
    const [r, g, b, a = 1] = args;
    return csscolorparser.fromRGB(r, g, b, a);
  },

  /**
   * Create HSL color
   */
  hsl: (args: any[]): csscolorparser.Color => {
    const [h, s, l, a = 1] = args;
    // Convert percentage to decimal (0-1)
    return csscolorparser.fromHSL(h, s / 100, l / 100, a);
  },

  /**
   * Parse hex color
   */
  hex: (args: any[]): csscolorparser.Color => {
    const [hexStr] = args;
    const color = csscolorparser.fromHex(hexStr);
    if (!color) {
      throw new Error(`Invalid hex color: ${hexStr}`);
    }
    return color;
  },

  /**
   * Lighten a color by percentage
   */
  lighten: (args: any[]): csscolorparser.Color => {
    const [color, amount] = args;
    const colorObj = ColorModule.parse([color]);
    return colorObj.lighten(amount);
  },

  /**
   * Darken a color by percentage
   */
  darken: (args: any[]): csscolorparser.Color => {
    const [color, amount] = args;
    const colorObj = ColorModule.parse([color]);
    return colorObj.darken(amount);
  },

  /**
   * Mix two colors together
   */
  mix: (args: any[]): csscolorparser.Color => {
    const [color1, color2, weight = 0.5] = args;
    const c1 = ColorModule.parse([color1]);
    const c2 = ColorModule.parse([color2]);
    return c1.mix(c2, weight);
  },

  /**
   * Get the contrasting color (black or white) for a background
   */
  contrast: (args: any[]): string => {
    const [color, dark = '#000000', light = '#ffffff'] = args;
    const colorObj = ColorModule.parse([color]);
    
    // Calculate luminance
    const [r, g, b] = colorObj.toRGB();
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    
    return luminance > 0.5 ? dark : light;
  },

  /**
   * Adjust color opacity
   */
  fade: (args: any[]): csscolorparser.Color => {
    const [color, opacity] = args;
    const colorObj = ColorModule.parse([color]);
    const [r, g, b] = colorObj.toRGB();
    return csscolorparser.fromRGB(r, g, b, opacity);
  },

  /**
   * Get red component
   */
  red: (args: any[]): number => {
    const [color] = args;
    const colorObj = ColorModule.parse([color]);
    return colorObj.r;
  },

  /**
   * Get green component
   */
  green: (args: any[]): number => {
    const [color] = args;
    const colorObj = ColorModule.parse([color]);
    return colorObj.g;
  },

  /**
   * Get blue component
   */
  blue: (args: any[]): number => {
    const [color] = args;
    const colorObj = ColorModule.parse([color]);
    return colorObj.b;
  },

  /**
   * Get alpha component
   */
  alpha: (args: any[]): number => {
    const [color] = args;
    const colorObj = ColorModule.parse([color]);
    return colorObj.a;
  },

  /**
   * Convert color to hex string
   */
  toHex: (args: any[]): string => {
    const [color] = args;
    const colorObj = ColorModule.parse([color]);
    return colorObj.toHex();
  },

  /**
   * Convert color to RGB string
   */
  toRGB: (args: any[]): string => {
    const [color] = args;
    const colorObj = ColorModule.parse([color]);
    const [r, g, b, a] = colorObj.toRGBA();
    
    if (a < 1) {
      return `rgba(${r}, ${g}, ${b}, ${a})`;
    }
    return `rgb(${r}, ${g}, ${b})`;
  },

  /**
   * Convert color to HSL string
   */
  toHSL: (args: any[]): string => {
    const [color] = args;
    const colorObj = ColorModule.parse([color]);
    const [h, s, l, a] = colorObj.toHSLA();
    
    // Convert to percentages
    const sPercent = Math.round(s * 100);
    const lPercent = Math.round(l * 100);
    
    if (a < 1) {
      return `hsla(${h}, ${sPercent}%, ${lPercent}%, ${a})`;
    }
    return `hsl(${h}, ${sPercent}%, ${lPercent}%)`;
  },

  /**
   * Check if color is light
   */
  isLight: (args: any[]): boolean => {
    const [color] = args;
    const colorObj = ColorModule.parse([color]);
    const [r, g, b] = colorObj.toRGB();
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5;
  },

  /**
   * Check if color is dark
   */
  isDark: (args: any[]): boolean => {
    return !ColorModule.isLight(args);
  },

  /**
   * Saturate a color
   */
  saturate: (args: any[]): csscolorparser.Color => {
    const [color, amount] = args;
    const colorObj = ColorModule.parse([color]);
    return colorObj.saturate(amount);
  },

  /**
   * Desaturate a color
   */
  desaturate: (args: any[]): csscolorparser.Color => {
    const [color, amount] = args;
    const colorObj = ColorModule.parse([color]);
    return colorObj.desaturate(amount);
  },

  /**
   * Rotate hue
   */
  rotate: (args: any[]): csscolorparser.Color => {
    const [color, amount] = args;
    const colorObj = ColorModule.parse([color]);
    return colorObj.rotate(amount);
  },

  /**
   * Get color luminance
   */
  luminance: (args: any[]): number => {
    const [color] = args;
    const colorObj = ColorModule.parse([color]);
    const [r, g, b] = colorObj.toRGB();
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  },

  /**
   * Get color as an object
   */
  toObject: (args: any[]): { r: number; g: number; b: number; a: number } => {
    const [color] = args;
    const colorObj = ColorModule.parse([color]);
    return {
      r: colorObj.r,
      g: colorObj.g,
      b: colorObj.b,
      a: colorObj.a
    };
  },

  /**
   * Get complementary color
   */
  complement: (args: any[]): csscolorparser.Color => {
    const [color] = args;
    const colorObj = ColorModule.parse([color]);
    const [h, s, l, a] = colorObj.toHSLA();
    return csscolorparser.fromHSL((h + 180) % 360, s, l, a);
  },

  /**
   * Get grayscale version
   */
  grayscale: (args: any[]): csscolorparser.Color => {
    const [color] = args;
    const colorObj = ColorModule.parse([color]);
    const [r, g, b] = colorObj.toRGB();
    const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    return csscolorparser.fromRGB(gray, gray, gray, colorObj.a);
  },

  /**
   * Invert color
   */
  invert: (args: any[]): csscolorparser.Color => {
    const [color] = args;
    const colorObj = ColorModule.parse([color]);
    return csscolorparser.fromRGB(
      255 - colorObj.r,
      255 - colorObj.g,
      255 - colorObj.b,
      colorObj.a
    );
  }
};