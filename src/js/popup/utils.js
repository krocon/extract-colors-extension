const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'ftp:', 'file:']);

const DISALLOWED_HOST_PATTERNS = [
  /^chrome\.google\.com$/i,
  /^chromewebstore\.google\.com$/i,
  /^microsoftedge\.microsoft\.com$/i,
  /^addons\.mozilla\.org$/i,
  /^addons\.opera\.com$/i
];

/**
 * Checks whether the extension is allowed to inspect and inject scripts into a URL.
 *
 * @param {string} url
 * @returns {boolean}
 */
export function isUrlAllowed(url) {
  if (!url || typeof url !== 'string') {
    return false;
  }
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    return false;
  }
  if (parsed.protocol === 'file:') {
    return true;
  }
  return !DISALLOWED_HOST_PATTERNS.some((pattern) => pattern.test(parsed.hostname));
}

/**
 * Escapes HTML special characters for safe interpolation in generated HTML exports.
 *
 * @param {string} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Updates the popup status banner safely using textContent (never innerHTML).
 *
 * @param {string} message
 * @param {object} [options]
 * @param {boolean} [options.isError=false]
 * @param {boolean} [options.animate=true]
 */
export function setStatusMessage(message, { isError = false, animate = true } = {}) {
  const divText = document.querySelector('.text-div');
  if (!divText) {
    return;
  }

  divText.textContent = message || '';
  divText.classList.toggle('ge-error-color', Boolean(isError));
  divText.classList.remove('animate__animated', 'animate__flash');

  if (message && animate) {
    void divText.offsetWidth;
    divText.classList.add('animate__animated', 'animate__flash');
  }
}

/**
 * Copies text to the clipboard and displays status feedback.
 *
 * @param {string} text
 * @param {string} successMessage
 * @returns {Promise<boolean>}
 */
export async function copyTextWithFeedback(text, successMessage) {
  try {
    await navigator.clipboard.writeText(text);
    setStatusMessage(successMessage);
    return true;
  } catch (err) {
    console.error('Clipboard write failed:', err);
    setStatusMessage('Could not copy to clipboard.', { isError: true });
    return false;
  }
}

/**
 * Async delay helper.
 *
 * @param {number} ms
 * @returns {Promise<void>}
 */
export function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
