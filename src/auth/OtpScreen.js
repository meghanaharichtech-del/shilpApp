import { VERIFY_OTP_API, RESEND_OTP_API } from "../utils/ApiHelper";
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import AuthLayout, { styles as authStyles } from '../components/AuthLayout';
import { apiRequest, apiError, saveSession, authDestination } from '../utils/brokerApi';
import { StorageUtils } from '../utils/StorageUtils';
import { useNotifications } from '../context/NotificationContext';
import { theme } from '../utils/theme';
import { showToastMSGNormal } from '../utils/ToastMessages';
export default function OtpScreen({ navigation, route }) {
  const inputRef = useRef(null);
  const focusTimer = useRef(null);
  const requestBusy = useRef(false);
  const lastAutomaticCode = useRef(null);
  const { refreshUnreadCount } = useNotifications();
  const params = route.params || {};
  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : ''),
    [phoneNumber, setPhoneNumber] = useState(params.phoneNumber || ''),
    [channel, setChannel] = useState(params.channel === 'phone' ? 'phone' : 'email'),
    [authFlow, setAuthFlow] = useState(params.authFlow === 'signup' ? 'signup' : 'login'),
    [otp, setOtp] = useState(''),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(false),
    [resending, setResending] = useState(false),
    [until, setUntil] = useState(() => Date.now()),
    [seconds, setSeconds] = useState(0);
  const focusOtpInput = useCallback(() => {
    clearTimeout(focusTimer.current);
    if (requestBusy.current || !navigation.isFocused()) return;
    // Android may keep input focus while hiding the IME after an app switch.
    inputRef.current?.blur();
    focusTimer.current = setTimeout(() => {
      if (navigation.isFocused() && AppState.currentState === 'active' && !requestBusy.current) {
        inputRef.current?.focus();
      }
    }, 200);
  }, [navigation]);

  useFocusEffect(useCallback(() => {
    focusOtpInput();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') focusOtpInput();
      else { clearTimeout(focusTimer.current); inputRef.current?.blur(); }
    });
    return () => {
      subscription.remove();
      clearTimeout(focusTimer.current);
      inputRef.current?.blur();
    };
  }, [focusOtpInput]));

  useEffect(() => {
    StorageUtils.getItem('pendingAuth').then(data => {
      if (data) {
        setEmail(data.email || '');
        setPhoneNumber(data.phoneNumber || '');
        setChannel(data.channel === 'phone' ? 'phone' : 'email');
        setAuthFlow(data.authFlow === 'signup' ? 'signup' : 'login');
        setUntil(data.resendAt || Date.now());
      }
    });
  }, []);
  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [until]);
  const contact = channel === 'phone' ? { channel, phoneNumber } : { channel, email };
  const destination = channel === 'phone' ? phoneNumber : email;
  async function verify(code = otp) {
    if (requestBusy.current || loading || resending) return;
    if (!destination || !/^\d{6}$/.test(code)) {
      setError('Enter the six-digit code sent to your selected contact.');
      return;
    }
    requestBusy.current = true;
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(VERIFY_OTP_API, 'post', {
        ...contact,
        otp: code
      });
      if (!data.token) throw new Error('Verification did not return a session. Please sign in again.');
      const session = await saveSession(data);
      await refreshUnreadCount().catch(() => {});
      await StorageUtils.removeItem('pendingAuth');
      showToastMSGNormal(authFlow === 'signup' ? 'Account created successfully' : 'Logged in successfully');
      navigation.reset({ index: 0, routes: [{ name: authDestination(session) }] });
    } catch (e) {
      setError(apiError(e));
    } finally {
      requestBusy.current = false;
      setLoading(false);
    }
  }
  function handleOtpChange(text) {
    if (requestBusy.current) return;
    const code = text.replace(/\D/g, '').slice(0, 6);
    setOtp(code);
    setError('');
    if (code.length < 6) lastAutomaticCode.current = null;
    if (code.length === 6 && lastAutomaticCode.current !== code) {
      lastAutomaticCode.current = code;
      void verify(code);
    }
  }
  async function resend() {
    if (requestBusy.current || seconds || resending || loading) return;
    requestBusy.current = true;
    setResending(true);
    setError('');
    try {
      const data = await apiRequest(RESEND_OTP_API, 'post', contact);
      const resendAt = Date.now() + (data.resendAfterSeconds ?? 60) * 1000;
      await StorageUtils.setItem('pendingAuth', {
        ...data,
        authFlow,
        resendAt
      });
      setUntil(resendAt);
      setOtp('');
      lastAutomaticCode.current = null;
    } catch (e) {
      setError(apiError(e));
    } finally {
      requestBusy.current = false;
      setResending(false);
    }
  }
  return <AuthLayout title={channel === 'phone' ? "Verify your phone" : "Verify your email"} subtitle={`Enter the six-digit code sent ${channel === 'phone' ? 'on WhatsApp to ' : 'to '}${destination || 'your selected contact'}`} action="Verify OTP" onSubmit={() => verify()} loading={loading || resending} error={error} footer={<TouchableOpacity onPress={() => navigation.reset({ index: 0, routes: [{ name: 'LoginScreen' }] })}><Text style={authStyles.link}>Back to Sign In</Text></TouchableOpacity>}>
    <View style={localStyles.codeSection}>
      <Text style={localStyles.label}>Verification code</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Enter six-digit verification code" onPress={focusOtpInput} style={localStyles.cells}>
        {Array.from({ length: 6 }, (_, index) => {
          const digit = otp[index] || '';
          const active = index === Math.min(otp.length, 5) && otp.length < 6;
          return <View key={index} style={[localStyles.cell, active && localStyles.cellActive, digit && localStyles.cellFilled]}><Text style={localStyles.digit}>{digit}</Text>{active && !digit ? <View style={localStyles.cursor} /> : null}</View>;
        })}
        <TextInput ref={inputRef} showSoftInputOnFocus value={otp} onChangeText={handleOtpChange} editable={!loading && !resending} keyboardType="number-pad" maxLength={6} textContentType="oneTimeCode" autoComplete="one-time-code" returnKeyType="done" onSubmitEditing={() => verify()} caretHidden style={localStyles.hiddenInput} />
      </Pressable>
    </View>
    <TouchableOpacity disabled={seconds > 0 || resending || loading || !destination} onPress={resend} style={localStyles.resendButton}><Text style={[authStyles.link, (seconds > 0 || resending || loading || !destination) && localStyles.resendDisabled]}>{resending ? 'Sending…' : seconds ? `Resend OTP in ${seconds}s` : 'Resend OTP'}</Text></TouchableOpacity>
  </AuthLayout>;
}

const localStyles = StyleSheet.create({
  codeSection: { gap: 9 },
  label: { color: theme.colors.blackText, fontFamily: theme.fonts.semiBold, fontSize: 14 },
  cells: { flexDirection: 'row', gap: 8, justifyContent: 'space-between', position: 'relative', width: '100%' },
  cell: { alignItems: 'center', aspectRatio: 0.86, backgroundColor: '#F8F8F8', borderColor: theme.colors.borderColor, borderRadius: 8, borderWidth: 1, flex: 1, justifyContent: 'center', maxWidth: 52, minWidth: 40 },
  cellActive: { backgroundColor:theme.colors.borderlightgraycolour, borderColor: theme.colors.blackText, borderWidth: 1.5 },
  cellFilled: { backgroundColor: '#FFFFFF', borderColor: '#CFCFCF' },
  digit: { color: theme.colors.blackText, fontFamily: theme.fonts.bold, fontSize: 21 },
  cursor: { backgroundColor: theme.colors.blackText, height: 22, position: 'absolute', width: 1.5 },
  hiddenInput: { height: 1, left: 0, opacity: 0, position: 'absolute', top: 0, width: 1 },
  resendButton: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' },
  resendDisabled: { color: '#999999' },
});
