import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { fetchModelos, SIZES, type Modelo } from "@/lib/catalog";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AMME SHOES - Catálogo de Calçados" },
      { name: "description", content: "Veja os modelos de calçados AMME SHOES disponíveis em cada numeração, do 34 ao 47." },
      { property: "og:title", content: "AMME SHOES - Catálogo de Calçados" },
      { property: "og:description", content: "Modelos disponíveis por numeração, do 34 ao 47." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [size, setSize] = useState<number>(34);
  const [open, setOpen] = useState<number | null>(null);
  const q = useQuery({ queryKey: ["modelos", size], queryFn: () => fetchModelos(size), staleTime: 5 * 60_000 });

  return (
    <div className="min-h-screen bg-background text-foreground" style={{ fontFamily: "var(--font-body)" }}>
      <header className="border-b border-border bg-gradient-to-b from-secondary to-background">
        <div className="mx-auto max-w-6xl px-4 py-10 text-center sm:py-14">
          <p className="text-xs font-medium uppercase tracking-[0.3em] text-primary">Catálogo de Calçados</p>
          <h1 className="mt-3 text-4xl font-bold sm:text-6xl" style={{ fontFamily: "var(--font-display)" }}>
            AMME SHOES
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">Escolha a numeração para ver os modelos disponíveis.</p>
        </div>
      </header>

      <nav aria-label="Numerações" className="sticky top-0 z-10 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-3 sm:flex-wrap sm:justify-center">
          {SIZES.map((s) => (
            <button
              key={s}
              onClick={() => setSize(s)}
              aria-pressed={s === size}
              className={`h-11 min-w-11 shrink-0 rounded-full border px-3 text-sm font-medium transition-colors ${
                s === size
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card hover:border-primary hover:text-primary"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 flex items-baseline justify-between">
          <h2 className="text-2xl font-semibold" style={{ fontFamily: "var(--font-display)" }}>
            Numeração {size}
          </h2>
          {q.data && (
            <span className="text-sm text-muted-foreground">
              {q.data.length} {q.data.length === 1 ? "modelo disponível" : "modelos disponíveis"}
            </span>
          )}
        </div>

        {q.isPending && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Carregando">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-square animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        )}

        {q.isError && (
          <div className="rounded-xl border border-destructive/30 bg-card p-8 text-center">
            <p className="font-medium">Não foi possível carregar os modelos.</p>
            <button onClick={() => q.refetch()} className="mt-4 rounded-full bg-primary px-5 py-2 text-sm text-primary-foreground">
              Tentar novamente
            </button>
          </div>
        )}

        {q.data && q.data.length === 0 && (
          <div className="rounded-xl border border-border bg-card p-10 text-center">
            <p className="font-medium">Nenhum modelo disponível na numeração {size} no momento.</p>
            <p className="mt-1 text-sm text-muted-foreground">Novidades aparecem aqui automaticamente. Confira outra numeração.</p>
          </div>
        )}

        {q.data && q.data.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {q.data.map((m, i) => (
              <li key={m.id}>
                <button
                  onClick={() => setOpen(i)}
                  className="group block w-full overflow-hidden rounded-xl border border-border bg-card focus-visible:outline-2 focus-visible:outline-ring"
                  aria-label={`Ampliar modelo ${i + 1}`}
                >
                  <Thumb src={m.url} alt={`Modelo ${i + 1}, numeração ${size}`} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">AMME SHOES</footer>

      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-3xl p-2">
          <DialogTitle className="sr-only">Modelos da numeração {size}</DialogTitle>
          {open !== null && q.data && q.data[open] && (
            <Carousel items={q.data} index={open} onIndex={setOpen} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Carousel({ items, index, onIndex }: { items: Modelo[]; index: number; onIndex: (i: number) => void }) {
  const [touchX, setTouchX] = useState<number | null>(null);
  const first = index === 0;
  const last = index === items.length - 1;
  const prev = () => !first && onIndex(index - 1);
  const next = () => !last && onIndex(index + 1);
  const item = items[index]!;

  return (
    <div
      className="relative"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") prev();
        if (e.key === "ArrowRight") next();
      }}
      onTouchStart={(e) => setTouchX(e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        const end = e.changedTouches[0]?.clientX;
        if (touchX !== null && end !== undefined) {
          if (end - touchX > 50) prev();
          if (touchX - end > 50) next();
        }
        setTouchX(null);
      }}
    >
      <img
        key={item.id}
        src={item.url}
        alt={`Modelo ${index + 1} de ${items.length}`}
        className="max-h-[80vh] w-full select-none rounded-lg object-contain"
      />
      <button
        onClick={prev}
        disabled={first}
        aria-label="Modelo anterior"
        className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 text-xl text-foreground shadow disabled:opacity-30"
      >
        ‹
      </button>
      <button
        onClick={next}
        disabled={last}
        aria-label="Próximo modelo"
        className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 text-xl text-foreground shadow disabled:opacity-30"
      >
        ›
      </button>
      <p className="mt-2 text-center text-sm text-muted-foreground">
        {index + 1} de {items.length}
      </p>
      {index + 1 < items.length && <link rel="prefetch" href={items[index + 1]!.url} />}
    </div>
  );
}

function Thumb({ src, alt }: { src: string; alt: string }) {
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  return (
    <div className="relative aspect-square bg-muted">
      {state === "loading" && <div className="absolute inset-0 animate-pulse bg-muted" />}
      {state === "error" ? (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">Imagem indisponível</div>
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setState("ok")}
          onError={() => setState("error")}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      )}
    </div>
  );
}
