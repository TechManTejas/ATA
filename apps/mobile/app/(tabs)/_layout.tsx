import { Tabs } from "expo-router";
import { Text, View } from "react-native";
import { useTheme } from "@/lib/theme";

function TabIcon({ glyph, focused }: { glyph: string; focused: boolean }) {
  const { c } = useTheme();
  return (
    <View
      style={{
        height: 30,
        width: 52,
        borderRadius: 15,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: focused ? c.accentSoft : "transparent",
      }}
    >
      <Text style={{ color: focused ? c.accent : c.muted, fontSize: 16, fontWeight: "700" }}>{glyph}</Text>
    </View>
  );
}

export default function TabsLayout() {
  const { c } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.muted,
        sceneStyle: { backgroundColor: c.background },
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.border,
          height: 74,
          paddingBottom: 12,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "700", marginTop: 2 },
      }}
    >
      <Tabs.Screen name="talk" options={{ title: "Talk", tabBarIcon: ({ focused }) => <TabIcon glyph="◉" focused={focused} /> }} />
      <Tabs.Screen name="history" options={{ title: "History", tabBarIcon: ({ focused }) => <TabIcon glyph="☰" focused={focused} /> }} />
      <Tabs.Screen name="settings" options={{ title: "Settings", tabBarIcon: ({ focused }) => <TabIcon glyph="⚙" focused={focused} /> }} />
      <Tabs.Screen name="home" options={{ href: null }} />
      <Tabs.Screen name="assistant" options={{ href: null }} />
      <Tabs.Screen name="learn" options={{ href: null }} />
      <Tabs.Screen name="research" options={{ href: null }} />
    </Tabs>
  );
}
