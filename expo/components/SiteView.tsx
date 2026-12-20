import { requireOptionalNativeModule } from "expo";
import { File, Paths } from "expo-file-system";
import { type ComponentType, type Ref, useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Linking, Platform, TurboModuleRegistry, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { WebView as WebViewType, WebViewMessageEvent, WebViewProps } from "react-native-webview";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { base64ToBytes, isSiteUrl, safeFileName, SITE_URL } from "@/lib/site";

// A phone build made before these parts were added lacks them; importing them unguarded would close the app.
type WebViewComponent = ComponentType<WebViewProps & { ref?: Ref<WebViewType> }>;
const WebView: WebViewComponent | null =
  TurboModuleRegistry.get("RNCWebViewModule") != null
    ? ((require("react-native-webview") as { WebView: unknown }).WebView as WebViewComponent)
    : null;
const Sharing =
  requireOptionalNativeModule("ExpoSharing") != null
    ? (require("expo-sharing") as typeof import("expo-sharing"))
    : null;

// The program saves Excel and ZIP files through browser downloads, which the page viewer ignores:
// hand each one to the phone so it can be saved or shared.
const DOWNLOAD_BRIDGE = `(function () {
  if (window.__tripDownloads) return;
  window.__tripDownloads = true;
  function post(message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); }
  function send(anchor) {
    var href = anchor.href || "";
    if (href.indexOf("blob:") !== 0 && href.indexOf("data:") !== 0) return false;
    var name = anchor.getAttribute("download") || "file";
    fetch(href)
      .then(function (response) { return response.blob(); })
      .then(function (blob) {
        var reader = new FileReader();
        reader.onloadend = function () {
          var text = String(reader.result || "");
          post({ type: "download", name: name, data: text.slice(text.indexOf(",") + 1) });
        };
        reader.onerror = function () { post({ type: "download-error" }); };
        reader.readAsDataURL(blob);
      })
      .catch(function () { post({ type: "download-error" }); });
    return true;
  }
  var nativeClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.hasAttribute("download") && send(this)) return;
    return nativeClick.call(this);
  };
  document.addEventListener("click", function (event) {
    var target = event.target;
    var anchor = target && target.closest ? target.closest("a[download]") : null;
    if (anchor && send(anchor)) event.preventDefault();
  }, true);
})();
true;`;

function Waiting() {
  return (
    <View className="absolute inset-0 gap-item bg-background px-margin pt-group" accessibilityLabel="جارٍ فتح البرنامج">
      <View className="h-[44px] w-2/3 self-end rounded-control bg-muted" />
      <View className="h-[120px] rounded-card bg-muted" />
      <View className="h-[64px] rounded-card bg-muted" />
      <View className="h-[64px] rounded-card bg-muted" />
      <Text variant="caption" className="pt-item text-center">
        جارٍ فتح البرنامج…
      </Text>
    </View>
  );
}

function Problem({ title, detail, onRetry }: { title: string; detail: string; onRetry?: () => void }) {
  return (
    <View className="absolute inset-0 items-center justify-center gap-item bg-background px-margin">
      <Text variant="subtitle" className="text-center">
        {title}
      </Text>
      <Text className="text-center text-muted-foreground">{detail}</Text>
      {onRetry ? (
        <Button className="mt-item min-h-[52px] self-stretch" onPress={onRetry}>
          إعادة المحاولة
        </Button>
      ) : undefined}
    </View>
  );
}

/** Shows the published trip program full screen, with the phone's back button, camera, gallery and file saving. */
export function SiteView() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const ref = useRef<WebViewType>(null);
  const canGoBack = useRef(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!canGoBack.current) return false;
      ref.current?.goBack();
      return true;
    });
    return () => subscription.remove();
  }, []);

  const onMessage = useCallback(
    async (event: WebViewMessageEvent) => {
      let message: { type?: string; name?: string; data?: string };
      try {
        message = JSON.parse(event.nativeEvent.data) as typeof message;
      } catch {
        return;
      }
      if (message.type === "download-error") {
        toast.show({ message: "تعذر تجهيز الملف للحفظ، أعد المحاولة" });
        return;
      }
      if (message.type !== "download" || typeof message.data !== "string") return;
      if (!Sharing) {
        toast.show({ message: "حفظ الملفات يحتاج تحديث نسخة التطبيق على الهاتف" });
        return;
      }
      try {
        const file = new File(Paths.cache, safeFileName(message.name ?? "file"));
        if (file.exists) file.delete();
        file.create();
        file.write(base64ToBytes(message.data));
        await Sharing.shareAsync(file.uri, { dialogTitle: "حفظ الملف أو مشاركته" });
      } catch {
        toast.show({ message: "تعذر حفظ الملف على الهاتف، تأكد من وجود مساحة كافية" });
      }
    },
    [toast],
  );

  if (!WebView) {
    return (
      <Problem
        title="نسخة التطبيق تحتاج تحديثًا"
        detail="هذه النسخة لا تحتوي عارض صفحات البرنامج. ثبّت أحدث نسخة من التطبيق ثم افتحه مجددًا."
      />
    );
  }

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <WebView
        key={attempt}
        ref={ref}
        source={{ uri: SITE_URL }}
        style={{ flex: 1 }}
        javaScriptEnabled
        domStorageEnabled
        cacheEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        allowFileAccess
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grant"
        setSupportMultipleWindows={false}
        textZoom={100}
        overScrollMode="never"
        injectedJavaScriptBeforeContentLoaded={DOWNLOAD_BRIDGE}
        onMessage={onMessage}
        onNavigationStateChange={(state) => {
          canGoBack.current = state.canGoBack;
        }}
        onShouldStartLoadWithRequest={(request) => {
          if (isSiteUrl(request.url)) return true;
          Linking.openURL(request.url).catch(() => {
            toast.show({ message: "تعذر فتح الرابط على هذا الهاتف" });
          });
          return false;
        }}
        startInLoadingState
        renderLoading={() => <Waiting />}
        renderError={() => (
          <Problem
            title="تعذر فتح البرنامج"
            detail="لم يصل الهاتف إلى البرنامج. تأكد من اتصال الإنترنت ثم أعد المحاولة."
            onRetry={() => setAttempt((n) => n + 1)}
          />
        )}
      />
    </View>
  );
}
