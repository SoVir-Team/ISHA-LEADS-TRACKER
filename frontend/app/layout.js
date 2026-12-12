import AppProviders from '@/components/AppProviders'
import { splashScreens } from '@/lib/splashScreens'
import './globals.css'

export const metadata = {
  title: { default: 'Leads by Isha', template: '%s · Leads by Isha' },
  description: 'Leads by Isha: field lead collection for the ISHA sales team',
  applicationName: 'Leads by Isha',
  formatDetection: { telephone: false },
  icons: { icon: '/favicon-64.png', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Leads by Isha', statusBarStyle: 'default' },
  other: { 'mobile-web-app-capable': 'yes' },
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#faf7f0' },
    { media: '(prefers-color-scheme: dark)', color: '#0b1220' },
  ],
}

export default function RootLayout({ children }) {
  return (
    <html lang="en-IN">
      <head>
        {splashScreens.map(([href, media]) => (
          <link key={href} rel="apple-touch-startup-image" href={href} media={media} />
        ))}
      </head>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
