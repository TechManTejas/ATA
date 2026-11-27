import { useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { ConversationMode, Message } from "@ata/shared-types";
import { withMobileApi } from "@/lib/api";

export function ChatScreen({ mode, title }: { mode: ConversationMode; title: string }) {
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    const content = input.trim();
    if (!content || loading) return;
    setLoading(true);
    setError(null);
    setInput("");
    try {
      const client = await withMobileApi();
      let id = conversationId;
      if (!id) {
        const conv = await client.createConversation(mode);
        id = conv.id;
        setConversationId(id);
      }
      const userMsg: Message = {
        id: `u-${Date.now()}`,
        role: "user",
        content,
        created_at: new Date().toISOString(),
      };
      setMessages((m) => [...m, userMsg]);
      const reply = await client.sendMessage(id, content);
      setMessages((m) => [...m, reply]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send");
      setInput(content);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.subtitle}>{title}</Text>
      <FlatList
        style={styles.list}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={[styles.bubble, item.role === "user" ? styles.user : styles.assistant]}>
            <Text style={{ color: item.role === "user" ? "#F7F4EF" : "#14213D" }}>{item.content}</Text>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>Describe your legal question. Mic support uses device permissions.</Text>
        }
      />
      {error && <Text style={styles.error}>{error}</Text>}
      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Type your message"
          multiline
        />
        <Pressable style={styles.send} onPress={() => void send()} disabled={loading}>
          <Text style={styles.sendText}>{loading ? "…" : "Send"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F4EF", padding: 12 },
  subtitle: { color: "#5C667A", marginBottom: 8 },
  list: { flex: 1 },
  empty: { color: "#5C667A", padding: 12 },
  bubble: { borderRadius: 16, padding: 12, marginBottom: 8, maxWidth: "90%" },
  user: { alignSelf: "flex-end", backgroundColor: "#1B2A4A" },
  assistant: {
    alignSelf: "flex-start",
    backgroundColor: "#FFFCF7",
    borderColor: "#E2DCD2",
    borderWidth: 1,
  },
  composer: { flexDirection: "row", gap: 8, alignItems: "flex-end" },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: "#FFFCF7",
    borderColor: "#E2DCD2",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  send: {
    backgroundColor: "#2F6F6A",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sendText: { color: "#fff", fontWeight: "700" },
  error: { color: "#8B3A3A", marginBottom: 6 },
});
