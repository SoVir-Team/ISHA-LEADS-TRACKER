'use client'
import toast from 'react-hot-toast'
import { getInstallContext, nativeInstall, promptInstall, waitForPrompt } from '@/lib/installPrompt'
import { runInstall } from '@/lib/installContext'
import Sheet from './Sheet'
import Icon from './Icon'

// A small "key" that shows the button to look for, e.g. [⋯] or [⬆︎].
function Key({ icon, children }) {
  return (
    <span className="mx-0.5 inline-flex h-7 min-w-7 items-center justify-center gap-1 rounded-lg bg-surface-2 px-1.5 align-middle text-[0.8125rem] font-semibold text-accent ring-1 ring-line">
      {icon && <Icon name={icon} className="h-4 w-4" />}
      {children}
    </span>
  )
}

function Steps({ steps }) {
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-3.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-[0.8125rem] font-semibold text-gold">{i + 1}</span>
          <span className="pt-0.5 text-[0.9375rem] leading-7">{s}</span>
        </li>
      ))}
    </ol>
  )
}

function Note({ children }) {
  return (
    <p className="mt-5 flex gap-2.5 rounded-2xl bg-gold-soft p-3.5 text-sm leading-relaxed">
      <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-gold-strong" />
      <span>{children}</span>
    </p>
  )
}

const signInNote = (
  <Note>After installing, open <b>Leads by Isha</b> from your home screen and sign in once. The app keeps you signed in after that.</Note>
)

function content(ctx, copyLink) {
  switch (ctx.kind) {
    case 'in-app-ios':
      return {
        title: 'Open in Safari first',
        description: "You're viewing this inside another app (like WhatsApp or Gmail), which can't install apps.",
        body: (
          <>
            <a href={`x-safari-${window.location.origin}/`} className="btn-primary mb-4 w-full">
              <Icon name="compass" /> Open in Safari
            </a>
            <Steps steps={[
              <>If the button doesn't work, tap <Key icon="more" /> or <Key icon="share" /> in this app's corner.</>,
              <>Choose <b>Open in Safari</b> (or <b>Open in browser</b>).</>,
              <>In Safari, tap <b>Install the app</b> again and follow the steps.</>,
            ]} />
            <button onClick={copyLink} className="btn-soft mt-5 w-full"><Icon name="copy" /> Copy link to paste in Safari</button>
          </>
        ),
      }
    case 'in-app-android':
      return {
        title: 'Open in Chrome first',
        description: "You're viewing this inside another app, which can't install apps.",
        body: (
          <>
            <a href={`intent://${window.location.host}/#Intent;scheme=https;package=com.android.chrome;end`} className="btn-primary mb-4 w-full">
              <Icon name="compass" /> Open in Chrome
            </a>
            <Steps steps={[
              <>Or tap <Key icon="moreV" /> in this app's corner and choose <b>Open in Chrome</b>.</>,
              <>In Chrome, tap <b>Install the app</b>.</>,
            ]} />
            <button onClick={copyLink} className="btn-soft mt-5 w-full"><Icon name="copy" /> Copy link</button>
          </>
        ),
      }
    case 'ios-safari':
      return {
        title: `Install on your ${ctx.iPad ? 'iPad' : 'iPhone'}`,
        description: 'Takes 10 seconds. The app then opens full-screen from your home screen.',
        body: (
          <>
            <Steps steps={ctx.modern ? [
              <>Tap <Key icon="more" /> at the bottom-right of Safari (next to the address bar).</>,
              <>Tap <Key icon="share">Share</Key>.</>,
              <>Scroll down and tap <Key icon="plusSquare">Add to Home Screen</Key>.</>,
              <>Keep <b>Open as Web App</b> switched on, then tap <b>Add</b>.</>,
            ] : [
              <>Tap the Share button <Key icon="share" /> {ctx.iPad ? 'at the top of Safari' : 'at the bottom of Safari'}.</>,
              <>Scroll down and tap <Key icon="plusSquare">Add to Home Screen</Key>.</>,
              <>Tap <b>Add</b> in the top-right corner.</>,
            ]} />
            <Note>Don't see <b>Add to Home Screen</b>? You may be in a preview window: tap the Safari compass <Key icon="compass" /> to open this page in Safari first.</Note>
            {signInNote}
          </>
        ),
      }
    case 'ios-other':
      return {
        title: 'Install on your iPhone',
        description: `${ctx.browser} on iPhone can add apps to your home screen too.`,
        body: (
          <>
            <Steps steps={[
              ctx.browser === 'Chrome'
                ? <>Tap the Share button <Key icon="share" /> at the top-right, in the address bar.</>
                : <>Tap the menu <Key icon={ctx.browser === 'Firefox' ? 'menu' : 'more'} /> and choose <Key icon="share">Share</Key>.</>,
              <>Scroll down and tap <Key icon="plusSquare">Add to Home Screen</Key>.</>,
              <>Tap <b>Add</b>.</>,
            ]} />
            <Note>Not in the list? Your iPhone may need iOS 16.4 or newer. Opening this page in <b>Safari</b> always works.</Note>
            <button onClick={copyLink} className="btn-soft mt-4 w-full"><Icon name="copy" /> Copy link to open in Safari</button>
            {signInNote}
          </>
        ),
      }
    case 'android-manual':
      return {
        title: 'Install on your phone',
        description: `Add Leads by Isha to your home screen from ${ctx.browser}.`,
        body: (
          <Steps steps={ctx.browser === 'Samsung Internet' ? [
            <>Tap the menu <Key icon="menu" /> at the bottom-right.</>,
            <>Tap <b>Add page to</b> → <b>Home screen</b>.</>,
            <>Tap <b>Add</b>.</>,
          ] : [
            <>Tap the menu <Key icon="moreV" /> at the top-right.</>,
            <>Tap <b>Install app</b> or <Key icon="plusSquare">Add to Home screen</Key>.</>,
            <>Tap <b>Install</b>.</>,
          ]} />
        ),
      }
    case 'mac-safari':
      return {
        title: 'Add to your Dock',
        description: 'Run Leads by Isha in its own window, like any Mac app.',
        body: (
          <Steps steps={[
            <>In the menu bar, click <b>File</b> (or the Share button <Key icon="share" />).</>,
            <>Click <b>Add to Dock</b>.</>,
            <>Click <b>Add</b>. The app now lives in your Dock and Launchpad.</>,
          ]} />
        ),
      }
    case 'desktop-manual':
      return {
        title: 'Install on this computer',
        description: `Run Leads by Isha in its own window from ${ctx.browser}.`,
        body: (
          <Steps steps={[
            <>Click the install icon <Key icon="install" /> at the right end of the address bar.</>,
            <>Or open the menu <Key icon="more" /> → <b>{ctx.browser === 'Edge' ? 'Apps → Install this site as an app' : 'Cast, save, and share → Install page as app'}</b>.</>,
            <>Click <b>Install</b>.</>,
          ]} />
        ),
      }
    case 'unsupported':
      return {
        title: 'Use Chrome, Edge or Safari',
        description: 'Firefox on computers cannot install web apps yet.',
        body: (
          <>
            <Steps steps={[
              <>Open this page in <b>Chrome</b>, <b>Edge</b> or <b>Safari</b>.</>,
              <>Click <b>Install the app</b> there.</>,
            ]} />
            <button onClick={copyLink} className="btn-soft mt-5 w-full"><Icon name="copy" /> Copy link</button>
          </>
        ),
      }
    default:
      return { title: 'Already installed', description: "You're using the installed app.", body: null }
  }
}

export default function InstallGuide({ open, onClose }) {
  const ctx = getInstallContext({ manual: true }) // worked out when shown
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin)
      toast.success('Link copied')
    } catch {
      toast(window.location.origin)
    }
  }
  const c = content(ctx, copyLink)
  return (
    <Sheet open={open} onClose={onClose} title={c.title} description={c.description}>
      {c.body}
    </Sheet>
  )
}

// One entry point for every "Install" button: one tap where the browser allows it, steps everywhere else.
export async function startInstall(openGuide) {
  const result = await runInstall({
    context: getInstallContext(),
    prompt: promptInstall,
    waitForPrompt,
    nativeInstall,
    openGuide,
  })
  if (result === 'installed') toast.success('Installed! Open Leads by Isha from your home screen')
  return result
}
