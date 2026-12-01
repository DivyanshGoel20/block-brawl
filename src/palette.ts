// Ukiyo-e pigments. All colours are display-referred sRGB (colour management is off).
export const P = {
  paper: 0xefe4c8, paperDark: 0xd9c9a3, paperShade: 0xc9b78d,
  sumi: 0x1c1a1f, sumiSoft: 0x3a3536,
  prussian: 0x1f4e79, prussianDeep: 0x12304f, prussianLight: 0x6f9fc0, prussianPale: 0xb9d0d6,
  vermilion: 0xd8452b, beni: 0xb3252a, pink: 0xe8a79b, rose: 0xc96a6a,
  ochre: 0xe0aa3e, gold: 0xf0c75e, straw: 0xd9bd7a, strawDark: 0xb89750,
  green: 0x5d8a66, greenPale: 0xa9c3a0, pine: 0x2f5d50,
  brown: 0x8a5a3c, wood: 0xa8744a, woodDark: 0x5e3b27,
  purple: 0x5d4777, grey: 0x8d8a80, stone: 0xa7a394, stoneDark: 0x6f6c66,
  white: 0xf7f1e3, skin: 0xe6c39a, flame: 0x9fd0d8,
};
export const css = (h: number) => '#' + h.toString(16).padStart(6, '0');
export const rgb = (h: number): [number, number, number] => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
