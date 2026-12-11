// app/layout.tsx
// The real <html> is rendered per language in app/[locale]/layout.tsx and for the admin in
// app/admin/layout.tsx. This root layout only passes the page through.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children
}
