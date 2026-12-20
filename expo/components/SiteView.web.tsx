import { createElement } from "react";
import { View } from "react-native";

import { SITE_URL } from "@/lib/site";

/** Quick view shows the trip program in a frame; the phone uses its own page viewer. */
export function SiteView() {
  return (
    <View className="flex-1 bg-background">
      {createElement("iframe", {
        src: SITE_URL,
        title: "تتبع الرحلات",
        allow: "camera",
        style: { flex: 1, width: "100%", height: "100%", border: "none" },
      })}
    </View>
  );
}
