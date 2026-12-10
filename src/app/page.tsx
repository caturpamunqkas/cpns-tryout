export default function Home() {
  return (
    <main className="flex-1 p-8">
      <div className="card max-w-md">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold">CPNS Tryout</h1>
          <span className="badge badge-ok">Siap</span>
        </div>
        <p className="mt-3 text-sm" style={{ color: "var(--muted)" }}>
          Platform latihan soal dan simulasi CAT SKD — TWK, TIU, TKP.
        </p>
      </div>
    </main>
  );
}
