// Main destinations, shared by the phone tab bar and the desktop sidebar.
export function navItems(role) {
  const items = [
    { to: '/', label: 'Home', icon: 'home', end: true },
    { to: '/leads/mine', label: 'My Leads', icon: 'list' },
    { to: '/leads/new', label: 'New Lead', icon: 'plus', primary: true },
  ]
  if (role === 'admin') {
    items.push({ to: '/admin/leads', label: 'All Leads', icon: 'stack' })
    items.push({ to: '/admin/staff', label: 'Team', icon: 'users', desktopOnly: true },
    { to: '/admin/bin', label: 'Bin', icon: 'trash', desktopOnly: true })
  }
  items.push({ to: '/account', label: 'Account', icon: 'user' })
  return items
}
