// Swif.ai Service Worker — handles extension lifecycle events
// Currently a minimal stub; future versions can add real-time policy sync here.

chrome.runtime.onInstalled.addListener(() => {
  console.log("[Swif.ai] Extension installed. Guardrail active.");
});
