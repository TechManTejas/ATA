import { useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import { fonts, radius, useTheme } from "@/lib/theme";

/** Flat maroon seal with a minimal scales-of-justice mark (beam, pillar, base). */
export function LogoMark({ size = 36 }: { size?: number }) {
  const { c } = useTheme();
  const s = size;
  const line = { position: "absolute" as const, backgroundColor: "#FFFFFF" };
  return (
    <View style={{ width: s, height: s, borderRadius: s * 0.22, backgroundColor: c.accent }}>
      <View style={[line, { left: s * 0.2, right: s * 0.2, top: s * 0.3, height: Math.max(1.5, s * 0.06) }]} />
      <View style={[line, { left: s * 0.47, width: Math.max(1.5, s * 0.06), top: s * 0.2, bottom: s * 0.22 }]} />
      <View style={[line, { left: s * 0.33, right: s * 0.33, bottom: s * 0.2, height: Math.max(1.5, s * 0.06) }]} />
      <View style={[line, { left: s * 0.15, width: s * 0.16, top: s * 0.48, height: Math.max(1.5, s * 0.06) }]} />
      <View style={[line, { right: s * 0.15, width: s * 0.16, top: s * 0.48, height: Math.max(1.5, s * 0.06) }]} />
    </View>
  );
}

export function MonoLabel({ children, color }: { children: ReactNode; color?: string }) {
  const { c } = useTheme();
  return (
    <Text style={{ fontFamily: fonts.mono, fontSize: 10.5, letterSpacing: 1.4, textTransform: "uppercase", color: color || c.muted }}>
      {children}
    </Text>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ fontSize: 12, fontWeight: "700", color: c.foreground, opacity: 0.8, marginBottom: 6 }}>{label}</Text>
      <TextInput
        placeholderTextColor={c.muted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...props}
        style={{
          height: 50,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: focused ? c.accent : c.border,
          backgroundColor: c.surface,
          paddingHorizontal: 14,
          color: c.foreground,
          fontSize: 15,
        }}
      />
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading,
  disabled,
  variant = "primary",
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "accent" | "outline" | "danger";
}) {
  const { c } = useTheme();
  const bg = variant === "primary" ? c.primary : variant === "accent" ? c.accent : variant === "danger" ? c.danger : c.surface;
  const fg = variant === "primary" ? c.primaryForeground : variant === "accent" ? c.accentForeground : variant === "danger" ? "#fff" : c.foreground;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => ({
        height: 52,
        borderRadius: radius.md,
        backgroundColor: bg,
        borderWidth: variant === "outline" ? 1 : 0,
        borderColor: c.border,
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        transform: [{ scale: pressed ? 0.985 : 1 }],
      })}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontWeight: "700", fontSize: 15 }}>{title}</Text>}
    </Pressable>
  );
}

export function Card({ children, danger }: { children: ReactNode; danger?: boolean }) {
  const { c } = useTheme();
  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: danger ? c.danger + "55" : c.border,
        padding: 18,
        marginBottom: 12,
      }}
    >
      {children}
    </View>
  );
}

export function ErrorText({ text }: { text: string | null }) {
  const { c } = useTheme();
  if (!text) return null;
  return (
    <View style={{ borderRadius: radius.sm, borderWidth: 1, borderColor: c.danger + "44", backgroundColor: c.danger + "18", padding: 10, marginBottom: 12 }}>
      <Text style={{ color: c.danger, fontSize: 13 }}>{text}</Text>
    </View>
  );
}
