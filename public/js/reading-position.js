/*
 * Ponto de leitura: guarda onde o leitor parou nas páginas de notícias e o
 * devolve a esse ponto quando a página volta.
 *
 * O caso que motivou: o leitor toca em "Compartilhar", vai ao WhatsApp (ou
 * outro app) e, ao voltar, o navegador do celular já tirou a aba da memória e
 * recarrega a página. Como as notícias chegam por fetch, a restauração nativa
 * do navegador roda antes de existir conteúdo e o leitor cai no topo.
 *
 * Como funciona:
 * - Salva, por endereço (caminho + query), a notícia que está no topo da tela
 *   e o deslocamento dentro dela. Âncora em vez de pixel absoluto porque
 *   imagens e blocos carregados depois mudam a altura do que vem antes.
 * - Restaura ao recarregar ou voltar no histórico. Depois de compartilhar,
 *   restaura também quando o leitor fecha a aba e abre o mesmo endereço de novo.
 * - Enquanto o conteúdo chega, reaplica a posição a cada mudança de layout;
 *   para assim que o leitor rola, toca ou usa o teclado.
 */
(() => {
  const STORAGE_PREFIX = 'kn:reading:';
  // Recarregar ou voltar: o ponto vale por um dia. Fechar e reabrir depois de
  // compartilhar: só por algumas horas, para não prender quem volta outro dia.
  const MAX_AGE = 24 * 60 * 60 * 1000;
  const SHARED_MAX_AGE = 6 * 60 * 60 * 1000;
  // Tempo máximo esperando a âncora aparecer e o layout assentar.
  const SETTLE_TIMEOUT = 8000;
  // Sem mudanças de layout por este tempo, a restauração termina.
  const QUIET_TIME = 1200;
  const ANCHOR_SELECTOR = '[id^="noticia-"], [id^="materia-"], [id^="tema-"], [id^="secao-"]';

  const key = STORAGE_PREFIX + window.location.pathname.replace(/\.html$/, '') + window.location.search;

  const storage = (() => {
    try {
      const probe = STORAGE_PREFIX + 'probe';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return window.localStorage;
    } catch {
      return null;
    }
  })();

  const read = () => {
    if (!storage) return null;
    try {
      const value = JSON.parse(storage.getItem(key) || 'null');
      return value && typeof value === 'object' ? value : null;
    } catch {
      return null;
    }
  };

  const write = value => {
    if (!storage) return;
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch {
      // Armazenamento cheio ou bloqueado: a página segue funcionando sem memória.
    }
  };

  // Remove pontos antigos de outras páginas para o armazenamento não crescer.
  const prune = () => {
    if (!storage) return;
    try {
      const now = Date.now();
      for (let index = storage.length - 1; index >= 0; index -= 1) {
        const name = storage.key(index);
        if (!name || !name.startsWith(STORAGE_PREFIX) || name === key) continue;
        const value = JSON.parse(storage.getItem(name) || 'null');
        if (!value || !(now - value.t < MAX_AGE)) storage.removeItem(name);
      }
    } catch {
      // Ignora: limpeza é só manutenção.
    }
  };

  // Com um painel aberto (body.modal-open = position: fixed) o scrollY real é 0;
  // o deslocamento verdadeiro está na variável que trava a rolagem.
  const currentScrollY = () => {
    if (document.body?.classList.contains('modal-open')) {
      const locked = parseFloat(document.body.style.getPropertyValue('--history-scroll-lock-top'));
      if (Number.isFinite(locked)) return Math.abs(locked);
    }
    return window.scrollY;
  };

  const absoluteTop = element => element.getBoundingClientRect().top + window.scrollY;

  // Âncora: o último bloco de notícia cujo topo já passou do alto da tela.
  const findAnchor = scrollY => {
    const lockedOffset = scrollY - window.scrollY;
    let anchor = null;
    for (const element of document.querySelectorAll(ANCHOR_SELECTOR)) {
      if (!element.getClientRects().length) continue;
      const top = absoluteTop(element) + lockedOffset;
      // Guarda o deslocamento com fração: arredondar aqui tira o retorno do lugar em até 1 px.
      if (top <= scrollY + 1) anchor = { id: element.id, offset: Math.round((scrollY - top) * 100) / 100 };
      else break;
    }
    return anchor;
  };

  let restoring = false;
  let pendingShared = false;

  const save = () => {
    if (restoring) return;
    const y = Math.round(currentScrollY());
    const previous = read();
    if (y <= 0) {
      // No topo não há o que lembrar.
      if (previous) storage?.removeItem(key);
      return;
    }
    const anchor = findAnchor(y);
    write({
      y,
      anchor: anchor?.id || null,
      offset: anchor?.offset || 0,
      shared: pendingShared || Boolean(previous?.shared && Date.now() - previous.t < SHARED_MAX_AGE),
      t: Date.now()
    });
  };

  let saveTimer = null;
  const scheduleSave = () => {
    if (saveTimer) return;
    saveTimer = window.setTimeout(() => {
      saveTimer = null;
      save();
    }, 250);
  };

  const navigationType = () => {
    try {
      return window.performance.getEntriesByType('navigation')[0]?.type || 'navigate';
    } catch {
      return 'navigate';
    }
  };

  const shouldRestore = saved => {
    if (!saved || !Number.isFinite(saved.y) || saved.y <= 0) return false;
    const age = Date.now() - saved.t;
    const type = navigationType();
    if ((type === 'reload' || type === 'back_forward') && age < MAX_AGE) return true;
    // Nova visita ao mesmo endereço logo depois de compartilhar (aba fechada
    // pelo sistema ou pelo leitor). Um link com âncora (#noticia-3) manda.
    return type === 'navigate' && saved.shared && age < SHARED_MAX_AGE && !window.location.hash;
  };

  const targetY = saved => {
    if (saved.anchor) {
      const element = document.getElementById(saved.anchor);
      if (element && element.getClientRects().length) return Math.max(0, absoluteTop(element) + saved.offset);
    }
    return saved.y;
  };

  const restore = saved => {
    restoring = true;
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    // A marca de compartilhamento vale uma vez: a próxima visita nova começa no topo.
    if (saved.shared) write({ ...saved, shared: false });

    let done = false;
    let quietTimer = null;
    let observer = null;
    let resizeObserver = null;
    const stopEvents = ['wheel', 'touchstart', 'keydown', 'pointerdown'];

    const finish = () => {
      if (done) return;
      done = true;
      restoring = false;
      window.clearTimeout(quietTimer);
      window.clearTimeout(timeoutTimer);
      observer?.disconnect();
      resizeObserver?.disconnect();
      stopEvents.forEach(type => window.removeEventListener(type, finish, true));
      api.restoring = false;
    };

    const apply = () => {
      if (done) return;
      // A âncora ainda não existe (conteúdo carregando) e a página é curta
      // demais: espera a próxima mudança em vez de rolar para um lugar errado.
      const anchorReady = !saved.anchor || document.getElementById(saved.anchor);
      const y = targetY(saved);
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      if (anchorReady && maxY >= y - 2) {
        if (Math.abs(window.scrollY - y) > 1 && !document.body.classList.contains('modal-open')) {
          window.scrollTo({ top: y, left: 0, behavior: 'instant' });
        }
        window.clearTimeout(quietTimer);
        quietTimer = window.setTimeout(finish, QUIET_TIME);
      }
    };

    let applyQueued = false;
    const queueApply = () => {
      if (applyQueued) return;
      applyQueued = true;
      // Microtarefa: roda depois do código que inseriu o conteúdo (inclusive
      // o scrollIntoView de links com âncora) e antes de pintar.
      queueMicrotask(() => {
        applyQueued = false;
        apply();
      });
    };

    const timeoutTimer = window.setTimeout(() => {
      apply();
      finish();
    }, SETTLE_TIMEOUT);
    stopEvents.forEach(type => window.addEventListener(type, finish, { capture: true, passive: true }));
    observer = new MutationObserver(queueApply);
    observer.observe(document.body, { childList: true, subtree: true });
    if ('ResizeObserver' in window) {
      resizeObserver = new ResizeObserver(queueApply);
      resizeObserver.observe(document.body);
    }
    window.addEventListener('load', queueApply, { once: true });
    apply();
  };

  const api = {
    restoring: false,
    // Chamado pelo painel de compartilhamento ao abrir.
    markShared() {
      pendingShared = true;
      save();
    }
  };
  window.KingsReadingPosition = api;

  const saved = read();
  if (shouldRestore(saved)) {
    api.restoring = true;
    restore(saved);
  }
  prune();

  window.addEventListener('scroll', scheduleSave, { passive: true });
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') save();
  });
  // Voltar pelo cache (bfcache) já devolve a página no lugar; só limpa a marca.
  window.addEventListener('pageshow', event => {
    if (event.persisted) pendingShared = false;
  });
})();
