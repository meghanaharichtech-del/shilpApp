import { REGISTER_API } from "../utils/ApiHelper";
import React, { useState } from "react";
import { Text, TouchableOpacity } from "react-native";
import AuthLayout, { Field, styles } from "../components/AuthLayout";
import { apiRequest, apiError } from "../utils/brokerApi";
import { StorageUtils } from "../utils/StorageUtils";
import AuthContactField, {
  AuthChannelToggle,
  contactBody,
  validContact,
} from "../components/AuthContactField";
export default function SignupScreen({ navigation }) {
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [phone, setPhone] = useState(""),
    [channel, setChannel] = useState("email"),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  async function submit() {
    if (loading) return;
    if (
      !name.trim() ||
      name.trim().length > 120 ||
      !validContact(channel, email, phone)
    ) {
      setError(
        "Enter your name and a valid email or Indian mobile number.",
      );
      return;
    }
    setLoading(true);
    setError("");
    if (__DEV__) console.log('[Signup request]', { url: REGISTER_API, channel, diagnosticVersion: 'signup-logs-v2' });
    try {
      const data = await apiRequest(REGISTER_API, "post", {
        name: name.trim(),
        ...contactBody(channel, email, phone),
      });
      await StorageUtils.setItem("pendingAuth", {
        ...data,
        authFlow: "signup",
        resendAt: Date.now() + (data.resendAfterSeconds ?? 0) * 1000,
      });
      
      navigation.replace("OtpScreen", {
        ...contactBody(channel, email, phone),
        authFlow: "signup",
      });
    } catch (e) {
      setError(apiError(e));
      if (__DEV__) console.log('[Signup failed]', {
        url: REGISTER_API,
        channel,
        contact: contactBody(channel, email, phone),
        status: e?.response?.status,
        code: e?.response?.data?.code,
        configuration: e?.response?.data?.configuration,
        message: apiError(e),
      });
    } finally {
      setLoading(false);
    }
  }
  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join Shilp as a channel partner"
      error={error}
      action="Sign Up"
      loading={loading}
      onSubmit={submit}
      footer={
        <TouchableOpacity
          onPress={() =>
            navigation.reset({ index: 0, routes: [{ name: "LoginScreen" }] })
          }
        >
          <Text style={styles.link}>Already have an account? Sign In</Text>
        </TouchableOpacity>
      }
    >
      <AuthChannelToggle
        channel={channel}
        setChannel={(value) => {
          setChannel(value);
          setError("");
        }}
        loading={loading}
      />
      <Field
        label="Full name"
        value={name}
        onChangeText={setName}
        maxLength={120}
        returnKeyType="next"
        blurOnSubmit={false}
      />
      <AuthContactField
        showToggle={false}
        channel={channel}
        setChannel={(value) => {
          setChannel(value);
          setError("");
        }}
        email={email}
        setEmail={setEmail}
        phone={phone}
        setPhone={setPhone}
        loading={loading}
        onSubmitEditing={submit}
      />
    </AuthLayout>
  );
}
