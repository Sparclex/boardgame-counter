export function Problems({ items }: { items: string[] }) {
  if (items.length === 0) return null
  return (
    <div role="alert" className="rounded-xl border border-danger bg-surface p-3 font-medium text-danger">
      {items.map((item) => (
        <p key={item}>{item}</p>
      ))}
    </div>
  )
}
