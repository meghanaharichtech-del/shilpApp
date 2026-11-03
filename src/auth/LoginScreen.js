import { LOGIN_API } from "../utils/ApiHelper";
import React, { useState } from 'react';
import { Text, TouchableOpacity } from 'react-native';
import AuthLayout, { styles } from '../components/AuthLayout';
import { apiRequest, apiError } from '../utils/brokerApi';
import { isDebug, StorageUtils } from '../utils/StorageUtils';
import AuthContactField, { contactBody, validContact } from '../components/AuthContactField';
export default function LoginScreen({ navigation, route }) {
  const [email, setEmail] = useState(''),
    [phone, setPhone] = useState(''),
    [channel, setChannel] = useState('email'),
    [error, setError] = useState(route?.params?.sessionMessage || (route?.params?.accountDeactivated ? 'Your account is deactivated. Contact the administrator to reactivate your account.' : '')),
    [loading, setLoading] = useState(false);
  async function submit() {
    if (loading) return;
    if (!validContact(channel, email, phone)) {
      setError(channel === 'email' ? 'Enter a valid email address.' : 'Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(LOGIN_API, 'post', contactBody(channel, email, phone));
     isDebug && console.log("----- login url", LOGIN_API);
      
     isDebug && console.log("------- login", data);
      
      await StorageUtils.setItem('pendingAuth', {
        ...data,
        authFlow: 'login',
        resendAt: Date.now() + (data.resendAfterSeconds ?? 0) * 1000
      });
      navigation.replace('OtpScreen', { ...contactBody(channel, email, phone), authFlow: 'login' });
    } catch (e) {
      setError(apiError(e));
    } finally {
      setLoading(false);
    }
  }
  return <AuthLayout title="Welcome back" subtitle="Choose email or phone to receive a login code" error={error} action="Send OTP" loading={loading} onSubmit={submit} footer={<TouchableOpacity onPress={() => navigation.navigate('SignupScreen')}><Text style={styles.link}>Don&apos;t have an account? Sign Up</Text></TouchableOpacity>}><AuthContactField channel={channel} setChannel={value => { setChannel(value); setError(''); }} email={email} setEmail={setEmail} phone={phone} setPhone={setPhone} loading={loading} onSubmitEditing={submit} /></AuthLayout>;
}
