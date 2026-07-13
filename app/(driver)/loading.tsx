/**
 * Skeleton mostrato istantaneamente durante le navigazioni dell'area
 * autista, mentre il server prepara la pagina.
 */
export default function DriverLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Caricamento…">
      <div className="h-7 w-40 animate-pulse rounded-lg bg-gray-200" />
      <div className="h-16 animate-pulse rounded-xl bg-gray-200" />
      <div className="space-y-2">
        <div className="h-24 animate-pulse rounded-xl bg-gray-100" />
        <div className="h-24 animate-pulse rounded-xl bg-gray-100" />
        <div className="h-24 animate-pulse rounded-xl bg-gray-100" />
      </div>
    </div>
  );
}
