/**
 * Live readouts for the dev frame-rate meter (src/devFpsMeter.ts). Modules write a line under
 * their own key, guarded by `import.meta.env.DEV` so production builds drop the calls.
 */
export const devStats = new Map<string, string>();
