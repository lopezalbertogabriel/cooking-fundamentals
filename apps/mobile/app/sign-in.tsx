import { useState } from "react";
import { TextInput, View, type TextStyle } from "react-native";

import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { colors, radius, space } from "@/src/shared/theme";
import { supabase } from "@/src/shared/db/supabase";
import { getAuthRedirectUrl } from "@/src/features/auth/redirectUrl";

type Status = "idle" | "sending" | "sent" | "verifying";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const sendLink = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      setErrorMessage("Enter your email.");
      return;
    }
    setStatus("sending");
    setErrorMessage(null);

    const { error } = await supabase.auth.signInWithOtp({
      email: trimmed,
      options: { emailRedirectTo: getAuthRedirectUrl() },
    });

    if (error) {
      setStatus("idle");
      setErrorMessage(error.message);
      return;
    }
    setStatus("sent");
  };

  const verifyCode = async () => {
    const trimmedEmail = email.trim();
    const trimmedCode = code.trim();
    if (!trimmedEmail || !trimmedCode) {
      setErrorMessage("Enter the code from your email.");
      return;
    }
    setStatus("verifying");
    setErrorMessage(null);

    const { error } = await supabase.auth.verifyOtp({
      email: trimmedEmail,
      token: trimmedCode,
      type: "email",
    });

    if (error) {
      setStatus("sent");
      setErrorMessage(error.message);
      return;
    }
    // Success — onAuthStateChange fires; AuthGate redirects to /.
  };

  const sent = status === "sent" || status === "verifying";
  const inFlight = status === "sending" || status === "verifying";

  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: "center", gap: space.xl }}>
        <View style={{ alignItems: "center", gap: space.xs }}>
          <Text variant="h1">Cooking Fundamentals</Text>
          <Text variant="body" muted style={{ textAlign: "center" }}>
            Sign in with your email — we’ll send a magic link.
          </Text>
        </View>

        <Card>
          <View style={{ gap: space.md }}>
            <TextInput
              accessibilityLabel="Email address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              editable={!inFlight}
              keyboardType="email-address"
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={colors.fgMuted}
              returnKeyType={sent ? "done" : "send"}
              value={email}
              onSubmitEditing={sent ? undefined : sendLink}
              style={inputStyle}
            />

            {!sent ? (
              <Button
                label="Send magic link"
                onPress={sendLink}
                loading={status === "sending"}
                fullWidth
              />
            ) : (
              <>
                <Text variant="small" style={{ color: colors.success }}>
                  Check your inbox. Tap the link — or paste the code below.
                </Text>
                <TextInput
                  accessibilityLabel="Magic link code"
                  autoComplete="one-time-code"
                  autoFocus
                  editable={!inFlight}
                  keyboardType="number-pad"
                  maxLength={10}
                  onChangeText={setCode}
                  placeholder="code"
                  placeholderTextColor={colors.fgMuted}
                  returnKeyType="done"
                  value={code}
                  onSubmitEditing={verifyCode}
                  style={inputStyle}
                />
                <Button
                  label="Verify code"
                  onPress={verifyCode}
                  loading={status === "verifying"}
                  fullWidth
                />
              </>
            )}

            {errorMessage ? (
              <Text variant="small" style={{ color: colors.danger }}>
                {errorMessage}
              </Text>
            ) : null}
          </View>
        </Card>
      </View>
    </Screen>
  );
}

const inputStyle: TextStyle = {
  borderWidth: 1,
  borderColor: colors.border,
  borderRadius: radius.md,
  paddingHorizontal: space.md,
  paddingVertical: space.sm,
  fontSize: 16,
  color: colors.fg,
  minHeight: 44,
};
