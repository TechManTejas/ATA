import { Alert, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { clearTokens } from "@/lib/api";
import { useTheme } from "@/lib/theme";
import { Card, PrimaryButton } from "@/components/ui";

function Row({ icon, title, body }: { icon: string; title: string; body: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontSize: 16 }}>{icon}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: "700", color: c.foreground, fontSize: 15 }}>{title}</Text>
        <Text style={{ marginTop: 3, color: c.muted, lineHeight: 19, fontSize: 13 }}>{body}</Text>
      </View>
    </View>
  );
}

export default function SettingsScreen() {
  const { c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 40 }}>
      <Text style={{ fontSize: 32, fontWeight: "700", color: c.foreground, letterSpacing: -0.8 }}>Settings</Text>
      <Text style={{ marginTop: 4, marginBottom: 20, color: c.muted, fontSize: 14 }}>A.T.A. gives general legal information, not professional advice.</Text>

      <Card>
        <Row icon={dark ? "🌙" : "☀️"} title="Appearance" body={`Following your device: ${dark ? "dark" : "light"} mode. Change it in system settings.`} />
      </Card>
      <Card>
        <Row icon="🌐" title="Language" body="Replies always follow the language you speak or type in, across 13 Indian languages." />
      </Card>
      <Card>
        <Row icon="🔊" title="Voice" body="Answers are read aloud with on-device voices. Tap the orb or ‘Stop’ any time; the text stays." />
      </Card>

      <View style={{ marginTop: 12, gap: 10 }}>
        <PrimaryButton
          title="Sign out"
          variant="outline"
          onPress={() =>
            Alert.alert("Sign out?", undefined, [
              { text: "Cancel", style: "cancel" },
              {
                text: "Sign out",
                style: "destructive",
                onPress: async () => {
                  await clearTokens();
                  router.replace("/login");
                },
              },
            ])
          }
        />
      </View>
    </ScrollView>
  );
}
