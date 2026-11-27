import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Link, router } from "expo-router";
import { createApiClient } from "@ata/api-client";
import { setTokens } from "@/lib/api";
import { useTheme } from "@/lib/theme";
import { AuthScaffold } from "@/components/AuthScaffold";
import { ErrorText, Field, PrimaryButton } from "@/components/ui";

const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://10.244.44.212:8000";

export default function LoginScreen() {
  const { c } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onLogin() {
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient({ baseUrl: API_URL });
      const tokens = await client.login({ email: email.trim(), password });
      await setTokens(tokens.access_token, tokens.refresh_token);
      router.replace("/(tabs)/talk");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScaffold title="Welcome back" subtitle="Sign in to continue your conversations.">
      <Field label="Email" placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" autoComplete="email" value={email} onChangeText={setEmail} />
      <Field label="Password" placeholder="••••••••" secureTextEntry autoComplete="password" value={password} onChangeText={setPassword} />
      <ErrorText text={error} />
      <PrimaryButton title="Sign in" onPress={() => void onLogin()} loading={loading} disabled={!email || !password} />
      <Pressable
        onPress={() => {
          setEmail("demo@example.com");
          setPassword("password123");
        }}
        style={{ marginTop: 12, borderWidth: 1, borderStyle: "dashed", borderColor: c.border, borderRadius: 14, padding: 12, alignItems: "center" }}
      >
        <Text style={{ color: c.muted, fontSize: 13, fontWeight: "600" }}>Use demo account</Text>
      </Pressable>
      <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 26 }}>
        <Text style={{ color: c.muted }}>New to A.T.A.? </Text>
        <Link href="/register" style={{ color: c.accent, fontWeight: "700" }}>
          Create an account
        </Link>
      </View>
    </AuthScaffold>
  );
}
