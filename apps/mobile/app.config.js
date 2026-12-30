const pilot = process.env.APP_VARIANT === "pilot";
module.exports = {
  expo: {
    name: pilot ? "Дойду" : "Дойду Dev",
    slug: "doydu",
    scheme: "doydu",
    version: "0.1.0",
    orientation: "default",
    userInterfaceStyle: "automatic",
    ios: {
      bundleIdentifier: pilot ? "ru.doidu.mobile" : "ru.doidu.mobile.dev",
      infoPlist: {
        NSLocationWhenInUseUsageDescription:
          "Геопозиция помогает сопровождать вас по выбранному маршруту.",
        NSMicrophoneUsageDescription:
          "Микрофон используется для временной голосовой заметки.",
        NSAppTransportSecurity: {
          NSAllowsLocalNetworking: true,
          ...(!pilot ? { NSAllowsArbitraryLoads: true } : {}),
        },
      },
    },
    android: {
      package: pilot ? "ru.doidu.mobile" : "ru.doidu.mobile.dev",
      permissions: [
        "ACCESS_COARSE_LOCATION",
        "ACCESS_FINE_LOCATION",
        "RECORD_AUDIO",
      ],
    },
    plugins: [
      "expo-router",
      "expo-location",
      "expo-sqlite",
      "expo-secure-store",
      "expo-audio",
      ["expo-build-properties", { android: { usesCleartextTraffic: !pilot } }],
    ],
    web: { bundler: "metro" },
  },
};
