import { ChevronRight } from 'lucide-react'
import { Fragment, useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useScopedHref } from '@/components/shell/useScopedHref'

export type Crumb = { label: string; to?: string }

export function PageHeader({
  title,
  description,
  crumbs = [],
  actions,
  meta,
}: {
  title: string
  description?: ReactNode
  crumbs?: Crumb[]
  actions?: ReactNode
  meta?: ReactNode
}) {
  const scoped = useScopedHref()

  useEffect(() => {
    document.title = `${title} · XYZZ Admin`
  }, [title])

  return (
    <header className="mb-6 grid gap-3">
      {crumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-[13px] text-muted-foreground">
          {crumbs.map((crumb, index) => (
            <Fragment key={`${crumb.label}-${index}`}>
              {index > 0 && <ChevronRight className="size-3.5 opacity-60" aria-hidden />}
              {crumb.to ? (
                <Link to={scoped(crumb.to)} className="hover:text-foreground">{crumb.label}</Link>
              ) : (
                <span aria-current={index === crumbs.length - 1 ? 'page' : undefined} className="text-foreground/80">{crumb.label}</span>
              )}
            </Fragment>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-semibold leading-tight tracking-tight">{title}</h1>
            {meta}
          </div>
          {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}
