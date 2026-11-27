import { Platform, useColorScheme } from "react-native";

/** Mirrors the web tokens in apps/web/src/app/globals.css: maroon, light red, white, black. */
export const palettes = {
  light: {
    background: "#FAF8F7",
    surface: "#FFFFFF",
    surface2: "#F4EFEE",
    foreground: "#0C0A0A",
    muted: "#6E6464",
    border: "#E6DFDE",
    primary: "#0C0A0A",
    primaryForeground: "#FFFFFF",
    accent: "#801828",
    accentForeground: "#FFFFFF",
    accentSoft: "#FBE9EA",
    rose: "#E25C68",
    danger: "#C81E1E",
    success: "#16804A",
    glow: "rgba(128,24,40,0.06)",
  },
  dark: {
    background: "#090808",
    surface: "#141212",
    surface2: "#1E1A1A",
    foreground: "#F6F2F1",
    muted: "#A39A99",
    border: "#2C2626",
    primary: "#F6F2F1",
    primaryForeground: "#0C0A0A",
    accent: "#C43448",
    accentForeground: "#FFFFFF",
    accentSoft: "#2C1015",
    rose: "#F28B95",
    danger: "#F87171",
    success: "#4ADE80",
    glow: "rgba(196,52,72,0.08)",
  },
};

export type Palette = typeof palettes.light;

export function useTheme(): { c: Palette; dark: boolean } {
  const scheme = useColorScheme();
  const dark = scheme === "dark";
  return { c: dark ? palettes.dark : palettes.light, dark };
}

export const radius = { sm: 10, md: 12, lg: 16, xl: 20, pill: 999 };

export const fonts = {
  mono: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
};
