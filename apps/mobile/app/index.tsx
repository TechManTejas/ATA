import { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { getAccessToken } from "@/lib/api";
import { useTheme } from "@/lib/theme";
import { LogoMark } from "@/components/ui";

export default function Index() {
  const { c } = useTheme();
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    void (async () => {
      const token = await getAccessToken();
      setAuthed(!!token);
      setReady(true);
    })();
  }, []);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 18, backgroundColor: c.background }}>
        <LogoMark size={56} />
        <ActivityIndicator color={c.muted} />
      </View>
    );
  }

  return <Redirect href={authed ? "/(tabs)/talk" : "/login"} />;
}
