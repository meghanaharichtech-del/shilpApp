import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Field } from './AuthLayout';
import { theme } from '../utils/theme';

// Demo phone for Google Play review; the server must accept OTP 123456 for it.
export const DEMO_PHONE = '1234567890';
export const validPhone = phone => phone === DEMO_PHONE || /^[6-9][0-9]{9}$/.test(phone);
export const validContact = (channel, email, phone) => channel === 'phone'
  ? validPhone(phone)
  : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
export const contactBody = (channel, email, phone) => ({ channel,
  ...(channel === 'phone' ? { phoneNumber: phone } : { email: email.trim().toLowerCase() }) });

export function AuthChannelToggle({ channel, setChannel, loading }) {
  return <View style={local.toggle} accessibilityRole="radiogroup" accessibilityLabel="Verification method">
      {['email', 'phone'].map(option => <TouchableOpacity key={option} disabled={loading} accessibilityRole="radio" accessibilityState={{ checked: channel === option }} onPress={() => setChannel(option)} style={[local.option, channel === option && local.selected]}>
        <Text style={[local.label, channel === option && local.selectedLabel]}>{option === 'email' ? 'Email' : 'Phone number'}</Text>
      </TouchableOpacity>)}
    </View>;
}

export default function AuthContactField({ channel, setChannel, email, setEmail, phone, setPhone, loading, onSubmitEditing, showToggle = true }) {
  return <View style={local.container}>
    {showToggle && <AuthChannelToggle channel={channel} setChannel={setChannel} loading={loading} />}
    {channel === 'email'
      ? <Field key="email" label="Email address" placeholder="Enter your email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" editable={!loading} returnKeyType="done" onSubmitEditing={onSubmitEditing} />
      : <Field key="phone" label="Phone number (+91)" placeholder="Enter 10-digit mobile number" value={phone} onChangeText={value => setPhone(value.replace(/\D/g, '').slice(0, 10))} keyboardType="phone-pad" autoComplete="tel-national" maxLength={10} editable={!loading} returnKeyType="done" onSubmitEditing={onSubmitEditing} />}
    <Text style={local.hint}>{channel === 'email' ? 'Receive your verification code by email.' : 'Receive your verification code on WhatsApp.'}</Text>
  </View>;
}
const local = StyleSheet.create({
  container: { width: '100%', gap: 12 },
  toggle: { width: '100%', flexDirection: 'row', padding: 2, backgroundColor: '#F2F2F2', borderWidth: 1, borderColor: '#E5E5E5', borderRadius: 9 },
  option: { flex: 1, minHeight: 34, justifyContent: 'center', alignItems: 'center', borderRadius: 6 },
  selected: { backgroundColor: '#121212' },
  label: { fontFamily: theme.fonts.semiBold, fontSize: 14, color: '#666666' },
  selectedLabel: { color: '#FFFFFF' },
  hint: { fontFamily: theme.fonts.regular, fontSize: 13, color: '#666666' },
});
