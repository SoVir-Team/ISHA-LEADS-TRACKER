// Pure install logic (no window access) so it can be tested in Node.

// Apps that open links in their own built-in browser, where installing is impossible.
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|LinkedInApp|Snapchat|Telegram|MicroMessenger|GSA\/|Twitter|Pinterest|; wv\)/i

/**
 * How can this person install the app on this device/browser?
 *  installed      already running as the app
 *  prompt         Chrome / Edge / Samsung have an install prompt ready: one tap
 *  native         browser supports the Web Install API (navigator.install): one tap
 *  in-app-ios     inside WhatsApp, Gmail, Instagram… on iPhone: open in Safari first
 *  in-app-android same on Android: open in Chrome first
 *  ios-safari     Safari on iPhone/iPad: Share → Add to Home Screen (modern = iOS 26 "⋯" layout)
 *  ios-other      Chrome / Edge / Firefox on iPhone: Share → Add to Home Screen
 *  android-manual Android browser menu steps (canPrompt: Chrome-based, a prompt may still arrive)
 *  mac-safari     Safari on Mac: File → Add to Dock
 *  desktop-manual Chrome / Edge on a computer (canPrompt: a prompt may still arrive)
 *  unsupported    Firefox on a computer
 */
export function detectInstallContext({ ua, maxTouchPoints = 0, standalone, hasPrompt, hasNativeInstall }) {
  if (standalone) return { kind: 'installed' }
  if (hasPrompt) return { kind: 'prompt' }
  if (hasNativeInstall) return { kind: 'native' }

  const iOS = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)
  if (iOS) {
    if (IN_APP.test(ua) || !/Safari\//.test(ua)) return { kind: 'in-app-ios' }
    if (/CriOS/.test(ua)) return { kind: 'ios-other', browser: 'Chrome' }
    if (/EdgiOS/.test(ua)) return { kind: 'ios-other', browser: 'Edge' }
    if (/FxiOS/.test(ua)) return { kind: 'ios-other', browser: 'Firefox' }
    if (/OPiOS|OPT\//.test(ua)) return { kind: 'ios-other', browser: 'Opera' }
    const safari = Number(ua.match(/Version\/(\d+)/)?.[1] || 0)
    return { kind: 'ios-safari', modern: safari >= 26, iPad: !/iphone|ipod/i.test(ua) }
  }

  if (/android/i.test(ua)) {
    if (IN_APP.test(ua)) return { kind: 'in-app-android' }
    if (/SamsungBrowser/.test(ua)) return { kind: 'android-manual', browser: 'Samsung Internet', canPrompt: true }
    if (/Firefox/.test(ua)) return { kind: 'android-manual', browser: 'Firefox', canPrompt: false }
    return { kind: 'android-manual', browser: 'Chrome', canPrompt: true }
  }

  if (/Firefox/.test(ua)) return { kind: 'unsupported' }
  if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg\//.test(ua)) return { kind: 'mac-safari' }
  return { kind: 'desktop-manual', browser: /Edg\//.test(ua) ? 'Edge' : 'Chrome', canPrompt: true }
}

/**
 * What happens when "Install" is tapped. Returns 'installed', 'dismissed' or 'guide'.
 * One tap wherever the browser allows it; step-by-step guide everywhere else (iPhone, Mac Safari, Firefox).
 */
export async function runInstall({ context, prompt, waitForPrompt, nativeInstall, openGuide }) {
  const viaPrompt = async () => ((await prompt()) ? 'installed' : 'dismissed')

  if (context.kind === 'prompt') return viaPrompt()

  if (context.kind === 'native') {
    try {
      await nativeInstall()
      return 'installed'
    } catch {
      openGuide()
      return 'guide'
    }
  }

  // Chrome/Edge/Samsung sometimes offer install a moment after the page loads: wait briefly.
  if (context.canPrompt && (await waitForPrompt())) return viaPrompt()

  openGuide()
  return 'guide'
}
