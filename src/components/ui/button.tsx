import type { ButtonHTMLAttributes } from 'react'

const VARIANTS = {
  primary: 'bg-primary text-on-primary',
  secondary: 'border border-control bg-surface text-ink',
  danger: 'border border-danger bg-surface text-danger',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS
}

export function buttonClass(variant: keyof typeof VARIANTS = 'primary') {
  return `inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-2 text-center font-semibold transition-transform active:scale-[0.98] disabled:opacity-50 ${VARIANTS[variant]}`
}

export function Button({ variant, className = '', type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={`${buttonClass(variant)} ${className}`} {...props} />
}
