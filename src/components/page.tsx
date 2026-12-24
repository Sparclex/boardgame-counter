import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { buttonVariants } from './ui/button'

interface PageProps {
  title: string
  subtitle?: string
  /** Ziel des Zurück-Links; fehlt auf der Startseite. */
  back?: string
  /** Rechts in der Kopfzeile. */
  action?: ReactNode
  children: ReactNode
}

export function Page({ title, subtitle, back, action, children }: PageProps) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <title>{`${title} · Punktezähler`}</title>
      <header className="mb-4 flex items-center gap-2">
        {back && (
          <Link
            to={back}
            replace
            aria-label="Zurück"
            className={buttonVariants({ variant: 'ghost', size: 'icon', className: '-ml-3' })}
          >
            <ArrowLeft className="size-6" />
          </Link>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold">{title}</h1>
          {subtitle && <p className="truncate text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </header>
      <main className="flex flex-1 flex-col gap-4">{children}</main>
    </div>
  )
}
