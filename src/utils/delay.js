/** Simulated network latency so loading states are visible in the demo. */
export const DEMO_LATENCY_MS = 350
export const wait = (ms = DEMO_LATENCY_MS) => new Promise((resolve) => setTimeout(resolve, ms))
