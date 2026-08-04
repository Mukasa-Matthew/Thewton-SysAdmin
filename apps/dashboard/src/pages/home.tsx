import { BRAND } from '@/lib/brand'

function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background">
      <div className="text-center">
        <h1 className="text-4xl font-semibold tracking-tight text-indigo-600">{BRAND.short}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{BRAND.full}</p>
      </div>
    </main>
  )
}

export default HomePage
