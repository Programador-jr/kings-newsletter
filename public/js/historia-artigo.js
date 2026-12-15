/**
 * Páginas de história (/historia/<slug>): sumário recolhível no celular,
 * destaque da seção em leitura e barra de progresso.
 * O conteúdo funciona sem este script; ele só melhora a navegação.
 */
(function () {
  const wide = window.matchMedia("(min-width: 1101px)");
  const details = document.querySelector(".story-toc-details");
  if (details && !wide.matches) details.open = false;

  // No computador o sumário fica sempre aberto; no celular, escolher uma seção o fecha.
  details?.addEventListener("click", (event) => {
    if (wide.matches && event.target.closest("summary")) event.preventDefault();
    else if (event.target.closest("a") && !wide.matches) details.open = false;
  });
  wide.addEventListener("change", () => { if (details && wide.matches) details.open = true; });

  // Destaca no sumário a seção que está na tela.
  const links = new Map(
    [...document.querySelectorAll(".story-toc a[href^='#']")].map((link) => [decodeURIComponent(link.hash.slice(1)), link])
  );
  const headings = [...document.querySelectorAll(".story-body h2[id]")].filter((heading) => links.has(heading.id));
  if (headings.length && "IntersectionObserver" in window) {
    const visible = new Set();
    const mark = () => {
      const current = headings.filter((heading) => visible.has(heading)).at(0) ||
        headings.filter((heading) => heading.getBoundingClientRect().top < window.innerHeight * 0.35).at(-1);
      links.forEach((link) => link.removeAttribute("aria-current"));
      if (current) links.get(current.id).setAttribute("aria-current", "true");
    };
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => (entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target)));
      mark();
    }, { rootMargin: "-15% 0px -55% 0px" });
    headings.forEach((heading) => observer.observe(heading));
  }

  // Capa de livro que não carregou: volta a capa desenhada (título e autor).
  document.querySelectorAll(".story-book-cover.has-cover img").forEach((image) => {
    const fallback = () => {
      image.closest(".story-book-cover")?.classList.remove("has-cover");
      image.remove();
    };
    if (image.complete && !image.naturalWidth) fallback();
    else image.addEventListener("error", fallback, { once: true });
  });

  // Barra de progresso de leitura, medida sobre o corpo do texto.
  const bar = document.querySelector(".story-progress span");
  const body = document.querySelector(".story-body");
  if (bar && body) {
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = body.getBoundingClientRect();
      const total = rect.height - window.innerHeight * 0.6;
      const progress = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 1;
      bar.style.transform = "scaleX(" + progress.toFixed(4) + ")";
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    update();
  }
})();
