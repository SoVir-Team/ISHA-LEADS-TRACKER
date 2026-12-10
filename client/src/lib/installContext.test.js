import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detectInstallContext, runInstall } from './installContext.js'

const UA = {
  iphoneSafari26: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
  iphoneSafari17: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  ipadSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1',
  iphoneWhatsApp: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.25',
  androidChrome: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36',
  androidWebView: 'Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0 Mobile Safari/537.36',
  samsung: 'Mozilla/5.0 (Linux; Android 15; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0 Mobile Safari/537.36',
  winChrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
  winEdge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 Edg/140.0',
  macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
  winFirefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0',
}
const env = (ua, extra = {}) => ({ ua, maxTouchPoints: 0, standalone: false, hasPrompt: false, hasNativeInstall: false, ...extra })

// ── Detection ──
test('installed app is detected first', () => {
  assert.equal(detectInstallContext(env(UA.androidChrome, { standalone: true, hasPrompt: true })).kind, 'installed')
})
test('a ready browser install prompt means one-tap install', () => {
  assert.equal(detectInstallContext(env(UA.winChrome, { hasPrompt: true })).kind, 'prompt')
})
test('the Web Install API (navigator.install) also means one-tap install', () => {
  assert.equal(detectInstallContext(env(UA.winEdge, { hasNativeInstall: true })).kind, 'native')
})
test('iPhone Safari 26 gets the new ⋯ menu steps', () => {
  assert.deepEqual(detectInstallContext(env(UA.iphoneSafari26)), { kind: 'ios-safari', modern: true, iPad: false })
})
test('iPhone Safari 17 gets the classic Share button steps', () => {
  assert.equal(detectInstallContext(env(UA.iphoneSafari17)).modern, false)
})
test('iPad pretending to be a Mac is still treated as iPad', () => {
  assert.deepEqual(detectInstallContext(env(UA.ipadSafari, { maxTouchPoints: 5 })), { kind: 'ios-safari', modern: true, iPad: true })
})
test('Chrome on iPhone gets its own Share steps', () => {
  assert.deepEqual(detectInstallContext(env(UA.iphoneChrome)), { kind: 'ios-other', browser: 'Chrome' })
})
test('WhatsApp on iPhone must open Safari first', () => {
  assert.equal(detectInstallContext(env(UA.iphoneWhatsApp)).kind, 'in-app-ios')
})
test('Android in-app browser must open Chrome first', () => {
  assert.equal(detectInstallContext(env(UA.androidWebView)).kind, 'in-app-android')
})
test('Android Chrome without a ready prompt waits for one', () => {
  assert.deepEqual(detectInstallContext(env(UA.androidChrome)), { kind: 'android-manual', browser: 'Chrome', canPrompt: true })
})
test('Samsung Internet without a ready prompt shows its menu steps', () => {
  assert.equal(detectInstallContext(env(UA.samsung)).browser, 'Samsung Internet')
})
test('Desktop Edge without a ready prompt waits for one', () => {
  assert.deepEqual(detectInstallContext(env(UA.winEdge)), { kind: 'desktop-manual', browser: 'Edge', canPrompt: true })
})
test('Safari on Mac uses Add to Dock', () => {
  assert.equal(detectInstallContext(env(UA.macSafari)).kind, 'mac-safari')
})
test('Firefox on a computer is unsupported', () => {
  assert.equal(detectInstallContext(env(UA.winFirefox)).kind, 'unsupported')
})

// ── Install flow ──
const deps = (over = {}) => {
  const calls = []
  return {
    calls,
    context: { kind: 'ios-safari' },
    prompt: async () => { calls.push('prompt'); return true },
    waitForPrompt: async () => { calls.push('wait'); return false },
    nativeInstall: async () => { calls.push('native'); return true },
    openGuide: () => calls.push('guide'),
    ...over,
  }
}

test('one tap installs straight away when the prompt is ready', async () => {
  const d = deps({ context: { kind: 'prompt' } })
  assert.equal(await runInstall(d), 'installed')
  assert.deepEqual(d.calls, ['prompt'])
})
test('uses navigator.install when the browser offers it', async () => {
  const d = deps({ context: { kind: 'native' } })
  assert.equal(await runInstall(d), 'installed')
  assert.deepEqual(d.calls, ['native'])
})
test('waits briefly for Chrome/Edge to offer install, then installs in the same tap', async () => {
  const d = deps({ context: { kind: 'android-manual', canPrompt: true }, waitForPrompt: async () => { d.calls.push('wait'); return true } })
  assert.equal(await runInstall(d), 'installed')
  assert.deepEqual(d.calls, ['wait', 'prompt'])
})
test('falls back to the steps if Chrome/Edge never offers install', async () => {
  const d = deps({ context: { kind: 'desktop-manual', canPrompt: true } })
  assert.equal(await runInstall(d), 'guide')
  assert.deepEqual(d.calls, ['wait', 'guide'])
})
test('iPhone goes straight to the steps (Apple allows no automatic install)', async () => {
  const d = deps({ context: { kind: 'ios-safari', modern: true } })
  assert.equal(await runInstall(d), 'guide')
  assert.deepEqual(d.calls, ['guide'])
})
test('declining the browser prompt is reported, not shown as installed', async () => {
  const d = deps({ context: { kind: 'prompt' }, prompt: async () => false })
  assert.equal(await runInstall(d), 'dismissed')
})
test('if navigator.install fails, show the steps instead', async () => {
  const d = deps({ context: { kind: 'native' }, nativeInstall: async () => { throw new Error('blocked') } })
  assert.equal(await runInstall(d), 'guide')
})
