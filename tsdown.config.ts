import { defineConfig } from "tsdown";

export default defineConfig({
  // The main entry is plain TypeScript; `react` holds the platform-neutral hooks, and `react-dom`
  // and `react-native` are their adapters. Only `react-native` imports React Native.
  entry: ["src/index.ts", "src/react.ts", "src/react-dom.ts", "src/react-native.ts"],
  format: "esm",
  platform: "neutral",
  external: ["react", "react/jsx-runtime", "react-native"],
  // One file per source module, so apps keep only the modules they import.
  unbundle: true,
  dts: true,
  sourcemap: true,
});
