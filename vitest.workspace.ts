import { defineWorkspace } from "vitest/config";

export default defineWorkspace([
  {
    test: {
      name: "web",
      environment: "jsdom",
      include: ["apps/web/**/*.test.ts", "apps/web/**/*.test.tsx"],
    },
  },
  {
    test: {
      name: "api",
      environment: "node",
      include: ["apps/api/**/*.test.ts"],
    },
  },
  {
    test: {
      name: "worker",
      environment: "node",
      include: ["apps/worker/**/*.test.ts"],
    },
  },
  {
    test: {
      name: "packages",
      environment: "node",
      include: ["packages/**/*.test.ts"],
    },
  },
]);
