export default function Home() {
  return (
    <main className="flex-1 flex items-center justify-center p-8">
      <div className="card max-w-md w-full">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold">CPNS Tryout</h1>
          <span className="badge badge-ok">Siap</span>
        </div>
        <p className="mt-3 text-sm" style={{ color: "var(--text-2)" }}>
          Platform latihan soal dan simulasi CAT SKD — TWK, TIU, TKP.
        </p>
        <a href="/login" className="btn btn-primary mt-5 w-full">Masuk</a>
      </div>
    </main>
  );
}
