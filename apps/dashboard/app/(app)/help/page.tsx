import { CircleHelp, Keyboard } from 'lucide-react'

import { BRAND } from '@/lib/brand'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const HELP_LINKS = [
  {
    title: 'Getting started',
    description: 'First-time setup, adding servers, and configuring monitoring exporters.',
  },
  {
    title: 'Automation workflow',
    description: 'Propose → approve → execute remediations over SSH. Never auto-run.',
  },
  {
    title: 'AI explanations',
    description: 'Confidence scores, organizational Memory, and recommended fixes.',
  },
]

const SHORTCUTS = [
  { keys: 'G then O', action: 'Go to Overview' },
  { keys: 'G then S', action: 'Go to Servers' },
  { keys: 'G then A', action: 'Go to Alerts' },
  { keys: 'G then M', action: 'Go to Memory' },
]

export default function HelpPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Help</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Documentation and support for {BRAND.full}
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
            <CircleHelp className="size-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-base">Guides</CardTitle>
            <CardDescription>See INSTALL.md and docs/ in the repository</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {HELP_LINKS.map((link) => (
            <div key={link.title} className="rounded-lg border border-border p-4">
              <p className="font-medium">{link.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{link.description}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
            <Keyboard className="size-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-base">Keyboard shortcuts</CardTitle>
            <CardDescription>Planned command palette bindings</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            {SHORTCUTS.map((row) => (
              <li key={row.keys} className="flex justify-between border-b border-border py-2 last:border-0">
                <span className="text-muted-foreground">{row.action}</span>
                <kbd className="rounded border border-border bg-background px-2 py-0.5 font-mono text-xs">
                  {row.keys}
                </kbd>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
