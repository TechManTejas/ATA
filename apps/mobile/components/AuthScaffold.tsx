import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/lib/theme";
import { LogoMark, MonoLabel } from "@/components/ui";

export function AuthScaffold({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <LogoMark size={36} />
            <Text style={{ fontSize: 19, fontWeight: "700", color: c.foreground, letterSpacing: -0.4 }}>A.T.A.</Text>
          </View>
          <MonoLabel>Est. 2026 · India</MonoLabel>
        </View>

        <View style={{ marginTop: 48, marginBottom: 28, paddingTop: 18, borderTopWidth: 2, borderTopColor: c.foreground }}>
          <MonoLabel color={c.accent}>Awaaz · Tathya · Adhikar</MonoLabel>
          <Text style={{ marginTop: 12, fontSize: 34, fontWeight: "700", color: c.foreground, letterSpacing: -1.2, lineHeight: 38 }}>{title}</Text>
          <Text style={{ marginTop: 8, fontSize: 15, color: c.muted, lineHeight: 22 }}>{subtitle}</Text>
        </View>

        {children}

        <View style={{ marginTop: "auto", paddingTop: 28, alignItems: "center" }}>
          <MonoLabel>General legal information · not a lawyer</MonoLabel>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
