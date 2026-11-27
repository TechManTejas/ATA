import { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Speech from "expo-speech";
import type { Citation, Message } from "@ata/shared-types";
import { withMobileApi } from "@/lib/api";
import { radius, useTheme, type Palette } from "@/lib/theme";
import { Markdown, stripMarkdown } from "@/components/Markdown";
import { LogoMark } from "@/components/ui";

function detectLang(text: string, fallback = "en"): string {
  if (/[\u0900-\u097F]/.test(text)) {
    const mr = (text.match(/माझे|माझा|मला|आहे|केली|नाही|पगार|काय/g) || []).length;
    const hi = (text.match(/मेरा|मेरी|मुझे|नहीं|है|वेतन|क्या/g) || []).length;
    if (mr > hi) return "mr";
    if (hi > mr) return "hi";
    return fallback === "mr" || fallback === "hi" ? fallback : "hi";
  }
  if (/[\u0980-\u09FF]/.test(text)) return "bn";
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta";
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn";
  if (/[\u0D00-\u0D7F]/.test(text)) return "ml";
  if (/[\u0A80-\u0AFF]/.test(text)) return "gu";
  if (/[\u0A00-\u0A7F]/.test(text)) return "pa";
  if (/[\u0B00-\u0B7F]/.test(text)) return "or";
  if (/[\u0600-\u06FF]/.test(text)) return "ur";
  if (/\b(maza|maze|majha|majhe|mala|ahe|aahe|khele|kele|kelay|pagar)\b/i.test(text)) return "mr";
  if (/\b(nahi|mera|mujhe|aap|hai|paisa|tankhwah)\b/i.test(text)) return "hi";
  if (/\b(i|want|my|employer|pay|money|salary|please|what|can|how|the|police|rights)\b/i.test(text)) return "en";
  return fallback;
}

const LOCALES: Record<string, string> = {
  en: "en-IN", hi: "hi-IN", mr: "mr-IN", bn: "bn-IN", ta: "ta-IN", te: "te-IN", kn: "kn-IN",
  ml: "ml-IN", gu: "gu-IN", pa: "pa-IN", or: "or-IN", as: "as-IN", ur: "ur-IN",
};

const SUGGESTIONS = [
  { label: "Salary not paid", text: "My employer hasn't paid my salary for 2 months. What can I do?" },
  { label: "FIR refused", text: "पुलिस ने मेरी FIR दर्ज करने से मना कर दिया, मैं क्या करूँ?" },
  { label: "Deposit withheld", text: "माझ्या घरमालकाने डिपॉझिट परत दिले नाही, मी काय करू?" },
  { label: "Rights on arrest", text: "What are my rights if the police arrest me?" },
];

const STEPS = ["Understanding your situation", "Checking Constitution & statutes", "Searching official sources", "Drafting a clear answer"];

function hostOf(url: string, title?: string) {
  const host = url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
  return host.includes("vertexaisearch") ? title || "Web source" : host;
}

function Thinking({ c }: { c: Palette }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1800);
    return () => clearInterval(t);
  }, []);
  return (
    <View style={{ flexDirection: "row", gap: 10, marginBottom: 16 }}>
      <LogoMark size={30} />
      <View style={{ flex: 1, backgroundColor: c.surface, borderColor: c.border, borderWidth: 1, borderRadius: radius.lg, padding: 14, gap: 8 }}>
        {STEPS.map((s, i) => (
          <View key={s} style={{ flexDirection: "row", alignItems: "center", gap: 8, opacity: i > step ? 0.35 : 1 }}>
            <Text style={{ width: 14, color: i < step ? c.success : c.accent, fontWeight: "700", fontSize: 12 }}>{i < step ? "✓" : i === step ? "●" : "○"}</Text>
            <Text style={{ color: i === step ? c.foreground : c.muted, fontWeight: i === step ? "700" : "500", fontSize: 13 }}>{s}{i === step ? "…" : ""}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function SourceChips({ citations, c }: { citations: Citation[]; c: Palette }) {
  return (
    <View style={{ marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: c.border }}>
      <Text style={{ fontSize: 10.5, fontWeight: "700", letterSpacing: 1.2, color: c.muted, marginBottom: 8 }}>SOURCES</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {citations.slice(0, 6).map((ci, i) => (
          <Pressable
            key={`${ci.source_url}-${i}`}
            onPress={() => void Linking.openURL(ci.source_url)}
            style={{ flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface2, borderRadius: radius.pill, paddingVertical: 4, paddingLeft: 4, paddingRight: 10, maxWidth: "100%" }}
          >
            <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 10, fontWeight: "700", color: c.accent }}>{i + 1}</Text>
            </View>
            <Text numberOfLines={1} style={{ fontSize: 12, color: c.foreground, opacity: 0.85, maxWidth: 200 }}>
              {hostOf(ci.source_url, ci.title)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function AnswerDetails({ details, c }: { details: string; c: Palette }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginTop: 12 }}>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface2, borderRadius: radius.md, paddingVertical: 5, paddingHorizontal: 10 }}
      >
        <Text style={{ fontSize: 12, fontWeight: "600", color: c.muted }}>
          {open ? "Hide full explanation" : "Show full explanation"}
        </Text>
        <Text style={{ fontSize: 10, color: c.muted }}>{open ? "▲" : "▼"}</Text>
      </Pressable>
      {open && (
        <View style={{ marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: c.border }}>
          <Markdown text={details} c={c} />
        </View>
      )}
    </View>
  );
}

export default function TalkScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ c?: string }>();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [activeLang, setActiveLang] = useState("en");
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const listRef = useRef<FlatList<Message>>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => () => void Speech.stop(), []);

  useEffect(() => {
    const id = typeof params.c === "string" ? params.c : null;
    if (!id || id === conversationId) return;
    Speech.stop();
    setSpeakingId(null);
    setConversationId(id);
    setMessages([]);
    setError(null);
    void (async () => {
      try {
        const client = await withMobileApi();
        const d = await client.getConversation(id);
        setMessages(d.messages);
        setTitle(d.title);
        const last = d.messages[d.messages.length - 1];
        if (last) setActiveLang(last.language || detectLang(last.content, "en"));
      } catch {
        setError("Could not open this conversation.");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.c]);

  function newChat() {
    Speech.stop();
    setSpeakingId(null);
    setConversationId(null);
    setTitle(null);
    setMessages([]);
    setError(null);
    setInput("");
    router.setParams({ c: undefined });
  }

  function speakMessage(m: Message, lang?: string) {
    Speech.stop();
    if (speakingId === m.id) {
      setSpeakingId(null);
      return;
    }
    setSpeakingId(m.id);
    Speech.speak(stripMarkdown(m.content).slice(0, 1500), {
      language: LOCALES[lang || m.language || detectLang(m.content, activeLang)] || "en-IN",
      rate: 0.95,
      onDone: () => setSpeakingId(null),
      onStopped: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  }

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    Speech.stop();
    setSpeakingId(null);
    setLoading(true);
    setError(null);
    setInput("");
    const turnLang = detectLang(content, activeLang);
    setActiveLang(turnLang);
    const userMsg: Message = { id: `u-${Date.now()}`, role: "user", content, language: turnLang, created_at: new Date().toISOString() };
    setMessages((m) => [...m, userMsg]);
    try {
      const client = await withMobileApi();
      let id = conversationId;
      if (!id) {
        const conv = await client.createConversation("citizen", turnLang, content.slice(0, 60));
        id = conv.id;
        setConversationId(id);
        setTitle(content.slice(0, 60));
      }
      const reply = await client.sendMessage(id, content, turnLang);
      const replyLang = reply.language || detectLang(reply.content, turnLang);
      setActiveLang(replyLang);
      setMessages((m) => [...m, reply]);
      if (autoSpeak) speakMessage(reply, replyLang);
    } catch (e) {
      setMessages((m) => m.filter((x) => x.id !== userMsg.id));
      setError(e instanceof Error ? e.message : "Failed to send");
      setInput(content);
    } finally {
      setLoading(false);
    }
  }

  const speaking = speakingId !== null;
  const hasChat = messages.length > 0;

  function onOrb() {
    if (speaking) {
      Speech.stop();
      setSpeakingId(null);
      return;
    }
    // Native dictation lives on the keyboard mic; open it for the user.
    inputRef.current?.focus();
  }

  const orbBg = speaking ? c.danger : c.accent;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 10, flexDirection: "row", alignItems: "center", gap: 10, borderBottomWidth: 1, borderBottomColor: c.border + "99" }}>
        <LogoMark size={34} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: "700", color: c.foreground }}>{title || "A.T.A."}</Text>
          <Text style={{ fontSize: 11, color: c.muted, fontWeight: "600" }}>● Live legal research · 13 languages</Text>
        </View>
        <Pressable
          onPress={() => {
            Speech.stop();
            setSpeakingId(null);
            setAutoSpeak((v) => !v);
          }}
          style={{ borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, borderRadius: radius.sm, paddingHorizontal: 10, height: 36, justifyContent: "center" }}
        >
          <Text style={{ fontSize: 12, fontWeight: "700", color: autoSpeak ? c.accent : c.muted }}>{autoSpeak ? "🔊 On" : "🔇 Off"}</Text>
        </Pressable>
        {hasChat && (
          <Pressable onPress={newChat} style={{ backgroundColor: c.primary, borderRadius: radius.sm, paddingHorizontal: 12, height: 36, justifyContent: "center" }}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: c.primaryForeground }}>＋ New</Text>
          </Pressable>
        )}
      </View>

      {hasChat ? (
        <FlatList
          ref={listRef}
          style={{ flex: 1 }}
          data={messages}
          keyExtractor={(item) => item.id}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          contentContainerStyle={{ padding: 16, paddingBottom: 8 }}
          ListFooterComponent={loading ? <Thinking c={c} /> : undefined}
          renderItem={({ item }) =>
            item.role === "user" ? (
              <View style={{ alignSelf: "flex-end", maxWidth: "86%", backgroundColor: c.primary, borderRadius: 22, borderBottomRightRadius: 6, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 16 }}>
                <Text style={{ color: c.primaryForeground, fontSize: 15, lineHeight: 22 }}>{item.content}</Text>
              </View>
            ) : (
              <View style={{ flexDirection: "row", gap: 10, marginBottom: 18 }}>
                <LogoMark size={30} />
                <View style={{ flex: 1 }}>
                  {item.structured?.kind === "clarification" ? (
                    <View style={{ borderWidth: 1, borderColor: c.accent + "44", backgroundColor: c.accentSoft, borderRadius: radius.lg, padding: 14 }}>
                      <Text style={{ fontSize: 10.5, fontWeight: "700", letterSpacing: 1.2, color: c.accent, marginBottom: 4 }}>✦ QUICK QUESTION</Text>
                      <Text style={{ color: c.foreground, fontSize: 15, lineHeight: 22 }}>{item.content}</Text>
                    </View>
                  ) : (
                    <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: radius.lg, padding: 14 }}>
                      <Markdown text={item.content} c={c} />
                      {item.citations && item.citations.length > 0 && <SourceChips citations={item.citations} c={c} />}
                      {typeof item.structured?.details === "string" && item.structured.details.trim() !== "" && (
                        <AnswerDetails details={item.structured.details} c={c} />
                      )}
                    </View>
                  )}
                  <Pressable onPress={() => speakMessage(item)} style={{ alignSelf: "flex-start", marginTop: 6, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: "700", color: c.muted }}>{speakingId === item.id ? "■ Stop" : "🔊 Listen"}</Text>
                  </Pressable>
                </View>
              </View>
            )
          }
        />
      ) : (
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 20 }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: "center" }}>
            <View style={{ borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5 }}>
              <Text style={{ fontSize: 11, fontWeight: "700", color: c.muted }}>
                <Text style={{ color: c.rose }}>● </Text>Awaaz · Tathya · Adhikar
              </Text>
            </View>
            <Text style={{ marginTop: 18, fontSize: 34, fontWeight: "700", color: c.foreground, letterSpacing: -1, textAlign: "center", lineHeight: 40 }}>
              Namaste.{"\n"}
              <Text style={{ color: c.accent }}>Know your rights.</Text>
            </Text>
            <Text style={{ marginTop: 10, fontSize: 14.5, color: c.muted, textAlign: "center", lineHeight: 21, maxWidth: 320 }}>
              Speak or type in your language. A.T.A. asks what it needs, then answers with the law and official links.
            </Text>

            <Pressable onPress={onOrb} style={{ marginVertical: 28, alignItems: "center", justifyContent: "center" }}>
              <View style={{ position: "absolute", width: 140, height: 140, borderRadius: 70, borderWidth: 1, borderColor: c.border }} />
              <View style={{ position: "absolute", width: 116, height: 116, borderRadius: 58, borderWidth: 1, borderColor: c.accent + "40" }} />
              <View style={{ width: 92, height: 92, borderRadius: 46, backgroundColor: orbBg, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontSize: 34, color: "#fff" }}>{speaking ? "■" : "🎙"}</Text>
              </View>
            </Pressable>
            <Text style={{ fontSize: 12, fontWeight: "700", color: c.muted, marginTop: -8, marginBottom: 22 }}>
              Tap, then use your keyboard mic to speak
            </Text>

            <View style={{ width: "100%", gap: 8 }}>
              {SUGGESTIONS.map((s) => (
                <Pressable
                  key={s.label}
                  onPress={() => void send(s.text)}
                  style={({ pressed }) => ({ backgroundColor: c.surface, borderWidth: 1, borderColor: pressed ? c.accent : c.border, borderRadius: radius.md, padding: 14 })}
                >
                  <Text style={{ fontSize: 14, fontWeight: "700", color: c.foreground }}>{s.label}</Text>
                  <Text numberOfLines={1} style={{ marginTop: 2, fontSize: 12.5, color: c.muted }}>{s.text}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </ScrollView>
      )}

      <View style={{ paddingHorizontal: 12, paddingTop: 6, paddingBottom: 10 }}>
        {error ? (
          <Text style={{ color: c.danger, fontSize: 12, textAlign: "center", marginBottom: 6 }}>{error}</Text>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, borderRadius: 26, padding: 6, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 16, elevation: 4 }}>
          {hasChat && (
            <Pressable onPress={onOrb} style={{ height: 44, width: 44, borderRadius: 22, backgroundColor: orbBg, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 17, color: "#fff" }}>{speaking ? "■" : "🎙"}</Text>
            </Pressable>
          )}
          <TextInput
            ref={inputRef}
            style={{ flex: 1, minHeight: 44, maxHeight: 120, paddingHorizontal: 10, paddingVertical: 11, color: c.foreground, fontSize: 15 }}
            value={input}
            onChangeText={setInput}
            placeholder="Describe your situation…"
            placeholderTextColor={c.muted}
            multiline
          />
          <Pressable
            onPress={() => void send()}
            disabled={loading || !input.trim()}
            style={{ height: 44, width: 44, borderRadius: 22, backgroundColor: c.primary, alignItems: "center", justifyContent: "center", opacity: loading || !input.trim() ? 0.35 : 1 }}
          >
            {loading ? <ActivityIndicator color={c.primaryForeground} /> : <Text style={{ color: c.primaryForeground, fontWeight: "700", fontSize: 18 }}>↑</Text>}
          </Pressable>
        </View>
        <Text style={{ marginTop: 6, textAlign: "center", fontSize: 10.5, color: c.muted }}>General legal information · not a substitute for a lawyer</Text>
      </View>
    </KeyboardAvoidingView>
  );
}
