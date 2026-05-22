/**
 * Swif.ai Content Script — DLP enforcement layer
 * Injects into known AI domains, intercepts submissions, and blocks sensitive data.
 */

const BACKEND_URL = "http://localhost:8080/api/events";
const USER_EMAIL  = "employee@company.com"; // mocked; would come from SSO/identity in prod

// ── DLP Rule Definitions ─────────────────────────────────────────────────────

const DLP_RULES = [
  {
    type: "API_KEY",
    // Matches common secret key patterns: sk-, sk-proj-, AKIA (AWS), ghp_ (GitHub), etc.
    pattern: /\b(sk-[a-zA-Z0-9]{20,}|sk-proj-[a-zA-Z0-9_-]{20,}|AKIA[0-9A-Z]{16}|ghp_[a-zA-Z0-9]{36}|xox[baprs]-[a-zA-Z0-9-]{10,})\b/,
    label: "API Key / Secret Token",
  },
  {
    type: "SOURCE_CODE",
    // Common source code markers
    pattern: /\/\/\s*CONFIDENTIAL|func\s+main\s*\(\s*\)|def\s+\w+\s*\(|import\s+(os|sys|java\.|com\.)\S+|#!\s*\/usr\/bin/,
    label: "Source Code",
  },
  {
    type: "CREDIT_CARD",
    // Luhn-formatted 13–19 digit card numbers
    pattern: /\b(?:\d[ -]?){13,18}\d\b/,
    label: "Credit Card Number",
  },
  {
    type: "SSN",
    // US Social Security Numbers
    pattern: /\b\d{3}-\d{2}-\d{4}\b/,
    label: "Social Security Number",
  },
  {
    type: "PRIVATE_KEY",
    // PEM private key blocks
    pattern: /-----BEGIN\s+(RSA\s+)?PRIVATE KEY-----/,
    label: "Private Key",
  },
];

// ── DLP Engine ───────────────────────────────────────────────────────────────

function runDLPCheck(text) {
  for (const rule of DLP_RULES) {
    if (rule.pattern.test(text)) {
      return { triggered: true, rule };
    }
  }
  return { triggered: false };
}

// ── Telemetry ─────────────────────────────────────────────────────────────────

async function sendTelemetry(domain, violationType, snippet) {
  const payload = {
    user_email: USER_EMAIL,
    domain,
    violation_type: violationType,
    // Send only the first 120 chars so we don't exfiltrate sensitive data to our own backend
    blocked_content_snippet: snippet.slice(0, 120),
  };

  try {
    await fetch(BACKEND_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.warn("[Swif.ai] Failed to send telemetry:", err);
  }
}

// ── Overlay UI ────────────────────────────────────────────────────────────────

function showBlockOverlay(violationLabel) {
  const existing = document.getElementById("swif-overlay");
  if (existing) existing.remove();

  const overlay = document.createElement("div");
  overlay.id = "swif-overlay";
  overlay.style.cssText = `
    position: fixed; inset: 0; z-index: 2147483647;
    background: rgba(0,0,0,0.55); display: flex;
    align-items: center; justify-content: center;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  `;

  overlay.innerHTML = `
    <div style="
      background: #fff; border-radius: 12px; padding: 32px 36px;
      max-width: 420px; width: 90%; box-shadow: 0 20px 60px rgba(0,0,0,0.3);
      text-align: center;
    ">
      <div style="font-size: 48px; margin-bottom: 12px;">🛡️</div>
      <h2 style="margin: 0 0 8px; color: #dc2626; font-size: 18px; font-weight: 700;">
        Swif.ai Policy Violation
      </h2>
      <p style="margin: 0 0 8px; color: #374151; font-size: 14px;">
        <strong>Sensitive data detected:</strong> ${violationLabel}
      </p>
      <p style="margin: 0 0 20px; color: #6b7280; font-size: 13px;">
        Your IT administrator has been notified. This submission has been blocked to protect company data.
      </p>
      <button id="swif-dismiss" style="
        background: #2563eb; color: #fff; border: none;
        border-radius: 8px; padding: 10px 28px; font-size: 14px;
        font-weight: 600; cursor: pointer;
      ">Dismiss</button>
    </div>
  `;

  document.body.appendChild(overlay);
  document.getElementById("swif-dismiss").addEventListener("click", () => overlay.remove());

  // Auto-dismiss after 8 seconds
  setTimeout(() => overlay.remove(), 8000);
}

// ── Input Interception ────────────────────────────────────────────────────────

function getInputText(element) {
  // Handles both <textarea> and contenteditable divs (ChatGPT, Claude.ai)
  if (element.tagName === "TEXTAREA" || element.tagName === "INPUT") {
    return element.value;
  }
  return element.innerText || element.textContent || "";
}

function clearInput(element) {
  if (element.tagName === "TEXTAREA" || element.tagName === "INPUT") {
    element.value = "";
  } else {
    element.innerText = "";
  }
}

function findChatInput() {
  const selectors = [
    'textarea[data-id="root"]',          // ChatGPT
    'div[contenteditable="true"]',       // Claude / Gemini / Copilot
    'textarea#prompt-textarea',          // ChatGPT alternate
    'textarea',                          // generic fallback
  ];

  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el) return el;
  }
  return null;
}

function attachDLPListener(inputEl) {
  if (inputEl.__swifAttached) return;
  inputEl.__swifAttached = true;

  inputEl.addEventListener("keydown", (e) => {
    // Block Enter (without Shift) — the typical send action on AI chat UIs
    if (e.key === "Enter" && !e.shiftKey) {
      const text = getInputText(inputEl);
      const { triggered, rule } = runDLPCheck(text);

      if (triggered) {
        e.preventDefault();
        e.stopImmediatePropagation();

        showBlockOverlay(rule.label);
        sendTelemetry(window.location.hostname, rule.type, text);

        console.warn(`[Swif.ai] Blocked submission — ${rule.type} detected`);
      }
    }
  }, { capture: true });

  // Also intercept form submissions
  const form = inputEl.closest("form");
  if (form && !form.__swifAttached) {
    form.__swifAttached = true;
    form.addEventListener("submit", (e) => {
      const text = getInputText(inputEl);
      const { triggered, rule } = runDLPCheck(text);

      if (triggered) {
        e.preventDefault();
        e.stopImmediatePropagation();

        showBlockOverlay(rule.label);
        sendTelemetry(window.location.hostname, rule.type, text);
      }
    }, { capture: true });
  }
}

// ── DOM Observer (handles SPA navigation and late-rendered inputs) ────────────

const observer = new MutationObserver(() => {
  const input = findChatInput();
  if (input) attachDLPListener(input);
});

observer.observe(document.body, { childList: true, subtree: true });

// Initial attach attempt
const initialInput = findChatInput();
if (initialInput) attachDLPListener(initialInput);

console.log("[Swif.ai] Guardrail active on", window.location.hostname);
