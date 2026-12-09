export default function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="pt-safe bg-leaf-700 text-white">
      <div className="px-5 pb-5 pt-4">
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-leaf-100">{subtitle}</p>}
      </div>
    </header>
  );
}
