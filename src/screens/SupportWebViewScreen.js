import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { ArrowLeft, RefreshCw } from "lucide-react-native";
import { HELP_URL, TERMS_URL, PRIVACY_URL } from "../utils/ApiHelper";
import { theme } from "../utils/theme";

const pages = {
  help: { title: "Help & partner support", url: HELP_URL },
  terms: { title: "Terms & conditions", url: TERMS_URL },
  privacy: { title: "Privacy policy", url: PRIVACY_URL },
};
export default function SupportWebViewScreen({ navigation, route }) {
  const page = pages[route?.params?.page] || pages.help;
  const webView = useRef(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [linkError, setLinkError] = useState("");
  const goBack = useCallback(() => {
    if (canGoBack && webView.current) webView.current.goBack();
    else navigation.goBack();
  }, [canGoBack, navigation]);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (!canGoBack) return false;
        webView.current?.goBack();
        return true;
      },
    );
    return () => subscription.remove();
  }, [canGoBack]);

  function reload() {
    setLinkError("");
    setCanGoBack(false);
    setReloadKey((value) => value + 1);
  }
  function allowNavigation({ url }) {
    if (/^https?:\/\//i.test(url) || url === "about:blank") return true;
    if (/^(mailto:|tel:)/i.test(url)) {
      Linking.openURL(url).catch(() =>
        setLinkError("Unable to open this link on your device."),
      );
    }
    return false;
  }
  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={goBack}
          style={styles.iconButton}
        >
          <ArrowLeft size={21} color="#191919" />
        </Pressable>
        <Text numberOfLines={1} style={styles.title}>
          {page.title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reload page"
          onPress={reload}
          style={styles.iconButton}
        >
          <RefreshCw size={20} color="#191919" />
        </Pressable>
      </View>
      {linkError ? (
        <Text accessibilityRole="alert" style={styles.linkError}>
          {linkError}
        </Text>
      ) : null}
      {Platform.OS === "web" ? (
        React.createElement("iframe", {
          key: reloadKey,
          title: page.title,
          src: page.url,
          style: {
            flex: 1,
            width: "100%",
            height: "100%",
            border: 0,
            backgroundColor: "white",
          },
        })
      ) : (
        <WebView
          key={`${route?.params?.page}:${reloadKey}`}
          ref={webView}
          source={{ uri: page.url }}
          style={styles.webView}
          originWhitelist={["*"]}
          onShouldStartLoadWithRequest={allowNavigation}
          onNavigationStateChange={(state) => setCanGoBack(state.canGoBack)}
          setSupportMultipleWindows={false}
          startInLoadingState
          renderLoading={() => (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#191919" />
              <Text style={styles.message}>Loading page…</Text>
            </View>
          )}
          renderError={() => (
            <View style={styles.center}>
              <Text style={styles.errorTitle}>Could not load this page</Text>
              <Text style={styles.message}>
                Check your connection and try again.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={reload}
                style={styles.retry}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "white" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#EBEBEB",
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    flex: 1,
    color: "#191919",
    fontFamily: theme.fonts.bold,
    fontSize: 17,
  },
  webView: { flex: 1, backgroundColor: "white" },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "white",
  },
  errorTitle: { fontFamily: theme.fonts.bold, fontSize: 18, color: "#191919" },
  message: {
    fontFamily: theme.fonts.regular,
    textAlign: "center",
    fontSize: 14,
    color: "#6B7280",
    marginTop: 12,
  },
  retry: {
    backgroundColor: "#111827",
    borderRadius: 10,
    paddingHorizontal: 24,
    paddingVertical: 12,
    marginTop: 20,
  },
  retryText: { color: "white", fontFamily: theme.fonts.semiBold, fontSize: 14 },
  linkError: { color: "#B42318", fontSize: 13, padding: 12 },
});
