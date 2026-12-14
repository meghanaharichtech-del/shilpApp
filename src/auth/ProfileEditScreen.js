import { resolveMediaUrl } from "../utils/mediaUrl";
import { PROFILE_API, COMPANY_API } from "../utils/ApiHelper";
import React, { useEffect, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import AuthLayout, { Field, styles } from "../components/AuthLayout";
import CompanyFields, { validCompany } from "../components/CompanyFields";
import { validPhone } from "../components/AuthContactField";
import { apiRequest, apiError, saveSession } from "../utils/brokerApi";
export default function ProfileEditScreen({ navigation }) {
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [phone, setPhone] = useState(""),
    [verifiedEmail, setVerifiedEmail] = useState(""),
    [verifiedPhone, setVerifiedPhone] = useState(""),
    [contactChannel, setContactChannel] = useState(null),
    [contactValue, setContactValue] = useState(""),
    [contactOtp, setContactOtp] = useState(""),
    [contactBusy, setContactBusy] = useState(false),
    [resendAt, setResendAt] = useState(0),
    [message, setMessage] = useState(""),
    [company, setCompany] = useState(""),
    [logo, setLogo] = useState(""),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [loaded, setLoaded] = useState(false);
  useEffect(() => {
    Promise.all([
      apiRequest(PROFILE_API, "get", undefined, true),
      apiRequest(COMPANY_API, "get", undefined, true),
    ])
      .then(([data, business]) => {
        setName(data.user.name || "");
        setEmail(data.user.email || "");
        setVerifiedEmail(data.user.email || "");
        setVerifiedPhone(data.user.phoneNumber || "");
        setPhone(data.user.phoneNumber || "");
        setCompany(business.company?.companyName || "");
        setLogo(resolveMediaUrl(business.company?.logo) || "");
        setLoaded(true);
      })
      .catch((e) => setError(apiError(e)))
      .finally(() => setLoading(false));
  }, []);
  async function verifyContact(channel, code) {
    if (loading || contactBusy || !loaded) return;
    const value = channel === 'email' ? email.trim().toLowerCase() : phone;
    if (channel === 'email' ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) : !validPhone(value)) {
      setError('Enter a valid email or 10-digit Indian mobile number.'); return;
    }
    if (code && (contactChannel !== channel || contactValue !== value || !/^\d{6}$/.test(code))) {
      setError('Enter the six-digit code for the contact you requested.'); return;
    }
    if (!code && contactChannel === channel && contactValue === value && Date.now() < resendAt) {
      setError('Wait 60 seconds before requesting another code.'); return;
    }
    setContactBusy(true); setError(''); setMessage('');
    try {
      const data = await apiRequest(`${PROFILE_API}/contact`, 'post', {
        channel, ...(channel === 'email' ? { email: value } : { phoneNumber: value }), ...(code ? { otp: code } : {}),
      }, true);
      if (code) {
        await saveSession(data);
        if (channel === 'email') { setEmail(data.user.email || ''); setVerifiedEmail(data.user.email || ''); }
        else { setPhone(data.user.phoneNumber || ''); setVerifiedPhone(data.user.phoneNumber || ''); }
        setContactChannel(null); setContactOtp(''); setMessage('Contact verified and saved.');
      } else {
        setContactChannel(channel); setContactValue(value); setContactOtp('');
        setResendAt(Date.now() + (data.resendAfterSeconds || 60) * 1000);
        setMessage(channel === 'phone' ? 'Code sent on WhatsApp.' : 'Code sent by email.');
      }
    } catch (e) { setError(apiError(e)); } finally { setContactBusy(false); }
  }
  async function save() {
    if (loading || contactBusy || !loaded) return;
    if (email !== verifiedEmail || phone !== verifiedPhone) { setError("Verify the changed email and phone before saving."); return; }
    if (
      !name.trim() ||
      name.trim().length > 120 ||
      (phone && !/^\d{10}$/.test(phone)) ||
      !validCompany(company, logo)
    ) {
      setError(
        "Enter your name, optional 10-digit phone, company name and choose a valid logo.",
      );
      return;
    }
    setLoading(true);
    setError("");
    try {
      const user = await apiRequest(PROFILE_API,
        "patch",
        {
          name: name.trim(),
        },
        true,
      );
      await saveSession(user);
      const data = await apiRequest(COMPANY_API,
        "put",
        {
          companyName: company.trim(),
          logo: logo.trim(),
        },
        true,
      );
      await saveSession(data);
      navigation.popTo("BottomTab", { screen: "ProfileScreen" });
    } catch (e) {
      setError(`Some changes may already be saved. ${apiError(e)}`);
    } finally {
      setLoading(false);
    }
  }
  return (
    <AuthLayout
      title="Edit profile"
      subtitle="Update your broker and company details"
      action="Save Changes"
      onSubmit={save}
      onBack={() => navigation.goBack()}
      loading={loading || contactBusy || !loaded}
      error={error}
    >
      <Field
        label="Full name"
        value={name}
        onChangeText={setName}
        maxLength={120}
      />
      <Field label="Email address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" editable={!loading && !contactBusy} />
      <TouchableOpacity disabled={loading || contactBusy} onPress={() => verifyContact('email')}><Text style={styles.link}>Verify email address</Text></TouchableOpacity>
      <Field label="Phone number (+91)" placeholder="10-digit mobile number" value={phone} onChangeText={value => setPhone(value.replace(/\D/g, '').slice(0, 10))} keyboardType="phone-pad" maxLength={10} editable={!loading && !contactBusy} />
      <TouchableOpacity disabled={loading || contactBusy} onPress={() => verifyContact('phone')}><Text style={styles.link}>Verify phone on WhatsApp</Text></TouchableOpacity>
      <Text>Both verified contacts can be used to log in. Verify each new or changed contact before saving.</Text>
      {message ? <Text accessibilityLiveRegion="polite">{message}</Text> : null}
      {contactChannel ? <View style={{ gap: 12 }}>
        <Text>Verification code for {contactValue}</Text>
        <Field label="Six-digit code" value={contactOtp} onChangeText={value => setContactOtp(value.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" />
        <TouchableOpacity disabled={contactBusy || contactOtp.length !== 6} onPress={() => verifyContact(contactChannel, contactOtp)}><Text style={styles.link}>Confirm contact</Text></TouchableOpacity>
        <TouchableOpacity disabled={contactBusy} onPress={() => verifyContact(contactChannel)}><Text style={styles.link}>Resend code (after 60 seconds)</Text></TouchableOpacity>
      </View> : null}
      <CompanyFields
        name={company}
        setName={setCompany}
        logo={logo}
        setLogo={setLogo}
        onError={setError}
      />
    </AuthLayout>
  );
}
