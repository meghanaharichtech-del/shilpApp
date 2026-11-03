import { PROFILE_API } from "../utils/ApiHelper";
import { useFavorites } from "../context/FavoritesContext";
import React, { useEffect, useRef, useState } from "react";
import { Keyboard, Text, TouchableOpacity, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import AuthLayout, { Field, styles } from "../components/AuthLayout";
import CustomDialog from "../components/CustomDialog";
import { apiError, apiRequest } from "../utils/brokerApi";
import { useNotifications } from "../context/NotificationContext";
export default function DeleteAccountScreen({ navigation }) {
  const { clearFavorites } = useFavorites();
  const { clearNotifications } = useNotifications();
  const [otp, setOtp] = useState("");
  const [channel, setChannel] = useState('email');
  const [profile, setProfile] = useState(null);
  const [codeSent, setCodeSent] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const busy = useRef(false);
  useEffect(() => {
    let active = true;
    apiRequest(PROFILE_API, 'get', undefined, true).then(data => {
      if (!active) return;
      setProfile(data.user);
      setChannel(data.user.email ? 'email' : 'phone');
    }).catch(e => { if (active) setError(apiError(e)); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);
  async function sendCode() {
    if (busy.current || !profile || seconds) return;
    busy.current = true; setLoading(true); setError('');
    try {
      const data = await apiRequest(`${PROFILE_API}/deactivate-otp`, 'post', { channel }, true);
      setCodeSent(true); setOtp('');
      setResendAt(Date.now() + (data.resendAfterSeconds || 60) * 1000);
    } catch (e) { setError(apiError(e)); }
    finally { busy.current = false; setLoading(false); }
  }
  function askToDelete() {
    if (busy.current) return;
    if (!codeSent || !/^\d{6}$/.test(otp)) {
      setError("Enter the six-digit code to confirm account deactivation.");
      return;
    }
    Keyboard.dismiss();
    setError("");
    setConfirming(true);
  }
  async function deleteAccount() {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setError("");
    try {
      await apiRequest(
        PROFILE_API,
        "delete",
        {
          channel, otp,
        },
        true,
        {
          keepSessionOnUnauthorized: true,
        },
      );
    } catch (requestError) {
      setError(apiError(requestError));
      busy.current = false;
      setLoading(false);
      return;
    }
    setOtp("");
    try {
      await AsyncStorage.multiRemove([
        "userData",
        "brokerProfile",
        "pendingAuth",
      ]);
      clearFavorites();
      clearNotifications();
      navigation.reset({
        index: 0,
        routes: [{ name: "LoginScreen", params: { accountDeactivated: true } }],
      });
    } catch {
      setError(
        "Your account was deactivated, but the saved session could not be cleared. Tap below to try again.",
      );
      setDeleted(true);
      busy.current = false;
      setLoading(false);
    }
  }
  const [deleted, setDeleted] = useState(false);
  async function clearDeletedSession() {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    try {
      await AsyncStorage.multiRemove([
        "userData",
        "brokerProfile",
        "pendingAuth",
      ]);
      clearFavorites();
      clearNotifications();
      navigation.reset({
        index: 0,
        routes: [{ name: "LoginScreen", params: { accountDeactivated: true } }],
      });
    } catch {
      setError("Unable to clear your saved session. Please try again.");
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }
  return (
    <>
      <AuthLayout
        title="Deactivate account"
        subtitle="Your account will be disabled. Your profile and company data will be retained. Only an administrator can reactivate your account. Request a verification code to continue."
        error={error}
        action={deleted ? "Clear saved session" : codeSent ? "Deactivate Account" : "Send verification code"}
        loading={loading || (!profile && !deleted)}
        onSubmit={deleted ? clearDeletedSession : codeSent ? askToDelete : sendCode}
        footer={
          !deleted && (
            <TouchableOpacity
              disabled={loading}
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.link}>Cancel</Text>
            </TouchableOpacity>
          )
        }
      >
        {!deleted && <View style={{ gap: 14 }}>
          <Text>Send the code to your account email or WhatsApp number.</Text>
          <View style={{ flexDirection: 'row', gap: 20 }}>
            {['email', 'phone'].filter(option => option === 'email' ? profile?.email : profile?.phoneNumber).map(option => <TouchableOpacity key={option} disabled={loading} onPress={() => { setChannel(option); setCodeSent(false); setOtp(''); setError(''); }} accessibilityRole="radio" accessibilityState={{ checked: channel === option }}><Text style={styles.link}>{channel === option ? '● ' : '○ '}{option === 'email' ? 'Email' : 'WhatsApp'}</Text></TouchableOpacity>)}
          </View>
          <Text>{channel === 'email' ? profile?.email : profile?.phoneNumber}</Text>
          {codeSent && <><Field label="Verification code" value={otp} onChangeText={value => setOtp(value.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" editable={!loading} /><TouchableOpacity disabled={loading || seconds > 0} onPress={sendCode}><Text style={styles.link}>{seconds ? `Resend in ${seconds}s` : 'Resend code'}</Text></TouchableOpacity></>}
        </View>}
      </AuthLayout>
      <CustomDialog
        visible={confirming}
        title="Delete your account?"
        message="You will be signed out and cannot log in until an administrator reactivates your account. Your data will be retained. Contact the administrator when you want access again."
        confirmLabel="Delete Account"
        cancelLabel="Cancel"
        onClose={() => setConfirming(false)}
        onConfirm={deleteAccount}
      />
    </>
  );
}
