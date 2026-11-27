import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Link, router } from "expo-router";
import { createApiClient } from "@ata/api-client";
import { setTokens } from "@/lib/api";
import { useTheme } from "@/lib/theme";
import { AuthScaffold } from "@/components/AuthScaffold";
import { ErrorText, Field, PrimaryButton } from "@/components/ui";

const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://10.244.44.212:8000";

export default function RegisterScreen() {
  const { c } = useTheme();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onRegister() {
    if (!accepted) {
      setError("Please accept the privacy notice to continue.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient({ baseUrl: API_URL });
      const tokens = await client.register({
        email: email.trim(),
        password,
        full_name: fullName,
        privacy_notice_accepted: true,
      });
      await setTokens(tokens.access_token, tokens.refresh_token);
      router.replace("/(tabs)/talk");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScaffold title="Create your account" subtitle="Free, private, and ready in under a minute.">
      <Field label="Full name" placeholder="Priya Sharma" value={fullName} onChangeText={setFullName} autoComplete="name" />
      <Field label="Email" placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <Field label="Password" placeholder="At least 8 characters" secureTextEntry value={password} onChangeText={setPassword} />
      <Pressable
        onPress={() => setAccepted((a) => !a)}
        style={{ flexDirection: "row", gap: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, borderRadius: 14, padding: 12, marginBottom: 14 }}
      >
        <View
          style={{
            width: 20,
            height: 20,
            borderRadius: 6,
            borderWidth: 1.5,
            borderColor: accepted ? c.accent : c.border,
            backgroundColor: accepted ? c.accent : "transparent",
            alignItems: "center",
            justifyContent: "center",
            marginTop: 1,
          }}
        >
          {accepted && <Text style={{ color: c.accentForeground, fontSize: 12, fontWeight: "700" }}>✓</Text>}
        </View>
        <Text style={{ flex: 1, color: c.muted, fontSize: 12.5, lineHeight: 18 }}>
          I accept the privacy notice. A.T.A. gives general legal information, not professional advice, and never trains on my chats without consent.
        </Text>
      </Pressable>
      <ErrorText text={error} />
      <PrimaryButton title="Create account" onPress={() => void onRegister()} loading={loading} disabled={!fullName || !email || !password} />
      <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 26 }}>
        <Text style={{ color: c.muted }}>Already have an account? </Text>
        <Link href="/login" style={{ color: c.accent, fontWeight: "700" }}>
          Sign in
        </Link>
      </View>
    </AuthScaffold>
  );
}
