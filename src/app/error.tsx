"use client";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="card-glass max-w-sm p-6 text-center">
        <h1 className="font-display text-xl font-bold text-zinc-100">Algo deu errado</h1>
        <p className="mt-2 text-sm text-zinc-400">
          A página encontrou um erro inesperado. Tente recarregar.
        </p>
        <button
          type="button"
          onClick={reset}
          className="btn-gradient mt-5 px-5 py-2.5 text-sm font-semibold"
        >
          Tentar de novo
        </button>
      </div>
    </div>
  );
}
