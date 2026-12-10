import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import Sidebar from './Sidebar'
import TabBar from './TabBar'

export default function Layout({ children }) {
  const { pathname } = useLocation()
  const isForm = pathname === '/leads/new' || pathname.endsWith('/edit')
  const navType = useNavigationType()

  // New screens open at the top (like a native app); Back keeps where you were.
  useEffect(() => {
    if (navType !== 'POP') window.scrollTo(0, 0)
  }, [pathname, navType])

  return (
    <div className="min-h-dvh lg:pl-72">
      <Sidebar />
      <main
        className={`mx-auto w-full max-w-[1100px] px-4 sm:px-6 lg:px-10 lg:pb-12 ${
          isForm ? 'pb-[calc(var(--safe-bottom)+7rem)]' : 'pb-[calc(var(--tabbar-h)+var(--safe-bottom)+2rem)]'
        }`}
      >
        {children}
      </main>
      <TabBar />
    </div>
  )
}
