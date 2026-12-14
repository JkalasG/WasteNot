/** Demo accounts and one-click login exist only when DEMO_MODE is on. */
export function isDemoMode() {
  return process.env.DEMO_MODE === "true";
}

export const demoPassword = "demo1234";
