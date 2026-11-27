import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Pressable, Text, TextInput, View } from "react-native";
import { useFocusEffect, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Conversation } from "@ata/shared-types";
import { withMobileApi } from "@/lib/api";
import { radius, useTheme } from "@/lib/theme";

export default function HistoryScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<Conversation[] | null>(null);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      const client = await withMobileApi();
      const res = await client.listConversations();
      setItems(res.items);
    } catch {
      setItems([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items || []).filter((i) => !q || i.title.toLowerCase().includes(q));
  }, [items, query]);

  function confirmDelete(item: Conversation) {
    Alert.alert("Delete conversation?", item.title, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setItems((cur) => cur?.filter((x) => x.id !== item.id) ?? null);
          const client = await withMobileApi();
          await client.deleteConversation(item.id).catch(() => undefined);
        },
      },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top + 12, paddingHorizontal: 16 }}>
      <Text style={{ fontSize: 32, fontWeight: "700", color: c.foreground, letterSpacing: -0.8 }}>History</Text>
      <Text style={{ marginTop: 4, color: c.muted, fontSize: 14 }}>Tap to continue. Long-press to delete.</Text>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search conversations…"
        placeholderTextColor={c.muted}
        style={{ marginTop: 16, height: 46, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, paddingHorizontal: 14, color: c.foreground }}
      />
      {items === null ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={c.muted} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingTop: 16, paddingBottom: 40 }}
          ListEmptyComponent={
            <View style={{ marginTop: 30, alignItems: "center", padding: 28, borderWidth: 1, borderStyle: "dashed", borderColor: c.border, borderRadius: radius.lg }}>
              <Text style={{ fontSize: 16, fontWeight: "700", color: c.foreground }}>{query ? "No matches" : "No conversations yet"}</Text>
              <Text style={{ marginTop: 4, color: c.muted, textAlign: "center" }}>{query ? "Try another word." : "Ask your first question on Talk."}</Text>
              {!query && (
                <Pressable onPress={() => router.push("/(tabs)/talk")} style={{ marginTop: 16, backgroundColor: c.accent, borderRadius: radius.sm, paddingHorizontal: 16, paddingVertical: 10 }}>
                  <Text style={{ color: c.accentForeground, fontWeight: "700" }}>Start talking</Text>
                </Pressable>
              )}
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push({ pathname: "/(tabs)/talk", params: { c: item.id } })}
              onLongPress={() => confirmDelete(item)}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                backgroundColor: c.surface,
                borderColor: pressed ? c.accent : c.border,
                borderWidth: 1,
                borderRadius: radius.lg,
                padding: 14,
                marginBottom: 8,
              })}
            >
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: c.accent, fontWeight: "700" }}>{(item.title || "A").trim().charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontWeight: "700", color: c.foreground, fontSize: 15 }}>{item.title}</Text>
                <Text style={{ marginTop: 3, color: c.muted, fontSize: 12 }}>
                  {new Date(item.updated_at).toLocaleString()}
                  {item.jurisdiction ? ` · ${item.jurisdiction}` : ""}
                </Text>
              </View>
              <Text style={{ color: c.muted, fontSize: 18 }}>›</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
