/* global legisLink, loadDeputies -- definidos em gastos-parlamentares.js, carregado antes */
(() => {
  const yearSelect = document.getElementById('pix-year');
  const stateSelect = document.getElementById('pix-uf');
  const parliamentarianSelect = document.getElementById('pix-parliamentarian');
  const termInput = document.getElementById('pix-search-term');
  const searchButton = document.getElementById('pix-search');
  const status = document.getElementById('pix-status');
  const results = document.getElementById('pix-results');
  const resultsSummary = document.getElementById('pix-results-summary');
  const list = document.getElementById('pix-list');
  const pagination = document.getElementById('pix-pagination');
  const previousButton = document.getElementById('pix-previous');
  const nextButton = document.getElementById('pix-next');
  const pageLabel = document.getElementById('pix-page-label');

  if (!yearSelect || !searchButton || !status || !list) return;

  const currency = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
  const PAGE_SIZE = 10;
  let currentPage = 1;
  let latestRequest = 0;
  let availableParliamentarians = [];

  // Linha de status com ícone (info, loading, done, error).
  const STATUS_ICONS = { info: 'fa-circle-info', loading: 'fa-clock', done: 'fa-check', error: 'fa-circle-exclamation' };
  const setStatus = (text, state = 'info') => {
    status.dataset.state = state;
    const icon = status.querySelector('i');
    const label = status.querySelector('span');
    if (icon) icon.className = `fas ${STATUS_ICONS[state] || STATUS_ICONS.info}`;
    if (label) label.textContent = text;
    else status.textContent = text;
  };

  const updateParliamentarians = names => {
    if (!parliamentarianSelect) return;
    const selected = parliamentarianSelect.value;
    availableParliamentarians = Array.isArray(names) ? names : [];
    parliamentarianSelect.replaceChildren(new Option('Todos os parlamentares', ''));
    availableParliamentarians.forEach(name => {
      parliamentarianSelect.add(new Option(name, name));
    });
    parliamentarianSelect.disabled = availableParliamentarians.length === 0;
    parliamentarianSelect.value = availableParliamentarians.includes(selected) ? selected : '';
  };

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);

  // A base publica quase tudo em maiúsculas e sem acento em "município".
  const LOWERCASE_WORDS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
  const placeName = value => String(value || 'Beneficiário não informado').toLocaleLowerCase('pt-BR')
    .split(/\s+/)
    .map((word, index) => index && LOWERCASE_WORDS.has(word) ? word : word.charAt(0).toLocaleUpperCase('pt-BR') + word.slice(1))
    .join(' ')
    .replace(/^Municipio\b/, 'Município');

  const situationLabel = value => {
    const text = String(value || 'Situação não informada').trim();
    return text === text.toLocaleUpperCase('pt-BR') ? text.charAt(0) + text.slice(1).toLocaleLowerCase('pt-BR') : text;
  };

  const formatCnpj = value => String(value || '').replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');

  // O Transferegov só traz o nome do autor; o código da Câmara vem da lista de
  // deputados. Senadores e nomes repetidos ficam sem link.
  const normalizeName = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  const deputyIds = async () => {
    try {
      const ids = new Map();
      (await loadDeputies()).forEach(deputy => {
        const key = normalizeName(deputy.nome);
        ids.set(key, ids.has(key) ? null : deputy.id);
      });
      return ids;
    } catch {
      return new Map();
    }
  };

  const splitText = row => [['Investimento', row.investimento], ['Custeio', row.custeio]]
    .filter(([, value]) => Number(value) > 0)
    .map(([label, value]) => Number(value) === Number(row.totalPrevisto) ? `Tudo em ${label.toLowerCase()}` : `${label}: ${currency.format(Number(value))}`)
    .join(' · ');

  const renderRows = (rows, ids) => {
    list.innerHTML = rows.map(row => {
      const blocked = /impedid|rejei/i.test(row.situacao || '');
      const split = splitText(row);
      return `<li class="pix-card">
        <div class="pix-card-top"><strong class="pix-card-value">${currency.format(Number(row.totalPrevisto) || 0)}</strong>${split ? `<span class="pix-card-split">${escapeHtml(split)}</span>` : ''}</div>
        <h4>${escapeHtml(placeName(row.beneficiario))}${row.uf ? ` <span>${escapeHtml(row.uf)}</span>` : ''}</h4>
        <p class="pix-card-purpose">${escapeHtml(row.objeto || 'Finalidade não informada')}</p>
        <p class="pix-card-author">Indicada por ${legisLink(row.parlamentar || 'autor não informado', ids.get(normalizeName(row.parlamentar)), 'emendas-pix')}</p>
        <p class="pix-card-situation${blocked ? ' is-blocked' : ''}"><i class="fas ${blocked ? 'fa-circle-exclamation' : 'fa-circle-info'}" aria-hidden="true"></i><span><span class="sr-only">Situação: </span>${escapeHtml(situationLabel(row.situacao))}</span></p>
        <p class="pix-card-codes">Emenda ${escapeHtml(row.numero || row.codigo || 'sem número')}${row.cnpj ? `<br>CNPJ ${escapeHtml(formatCnpj(row.cnpj))}` : ''}</p>
      </li>`;
    }).join('');
  };

  const search = async (page = 1, paging = false) => {
    const requestId = ++latestRequest;
    currentPage = page;
    searchButton.disabled = true;
    setStatus('Consultando a base pública do Transferegov…', 'loading');
    window.searchFeedback?.loading('pix', 'Buscando planos de ação no Transferegov.');
    // Na troca de página a lista fica no lugar até a próxima chegar, sem a tela pular.
    if (!paging) results.hidden = true;
    results.setAttribute('aria-busy', 'true');
    previousButton.disabled = true;
    nextButton.disabled = true;

    const params = new URLSearchParams({
      ano: yearSelect.value,
      pagina: String(page),
      limite: String(PAGE_SIZE)
    });
    if (stateSelect?.value) params.set('uf', stateSelect.value);
    if (parliamentarianSelect?.value) params.set('parlamentar', parliamentarianSelect.value);
    if (termInput?.value.trim()) params.set('busca', termInput.value.trim());

    try {
      const [response, ids] = await Promise.all([fetch(`/api/transferegov-emendas?${params}`), deputyIds()]);
      const data = await response.json();
      if (!response.ok) throw new Error(data.erro || 'Falha ao consultar as emendas Pix.');
      if (requestId !== latestRequest) return;

      const rows = Array.isArray(data.dados) ? data.dados : [];
      const found = Number(data.total) || 0;
      const totalPages = Number(data.totalPaginas) || 0;
      updateParliamentarians(data.parlamentares);
      renderRows(rows, ids);
      resultsSummary.innerHTML = `<strong>${found.toLocaleString('pt-BR')}</strong> ${found === 1 ? 'plano' : 'planos'} · <strong>${currency.format(Number(data.totalPrevisto) || 0)}</strong> previstos`;
      const first = (data.pagina - 1) * data.limite + 1;
      pageLabel.textContent = totalPages > 1
        ? `Fim da página ${data.pagina} de ${totalPages.toLocaleString('pt-BR')} · itens ${first.toLocaleString('pt-BR')} a ${(first + rows.length - 1).toLocaleString('pt-BR')}`
        : 'Fim dos resultados';
      list.start = first;
      pagination.hidden = totalPages <= 1;
      results.hidden = !rows.length;
      previousButton.disabled = data.pagina <= 1;
      nextButton.disabled = data.pagina >= totalPages;
      if (paging) results.scrollIntoView({ block: 'start' });
      if (paging) results.focus({ preventScroll: true });
      setStatus(data.total
        ? 'Resultados ordenados pelo maior valor previsto no plano.'
        : 'A consulta não encontrou registros para os filtros selecionados.', 'done');
      window.searchFeedback?.clear('pix');
    } catch (error) {
      if (requestId !== latestRequest) return;
      const message = error.message || 'Não foi possível consultar os dados agora.';
      setStatus(message, 'error');
      window.searchFeedback?.error('pix', message);
      results.hidden = true;
    } finally {
      if (requestId === latestRequest) {
        searchButton.disabled = false;
        results.removeAttribute('aria-busy');
      }
    }
  };

  searchButton.addEventListener('click', () => search(1));
  stateSelect?.addEventListener('change', () => {
    updateParliamentarians([]);
    search(1);
  });
  yearSelect.addEventListener('change', () => {
    updateParliamentarians([]);
    search(1);
  });
  termInput?.addEventListener('keydown', event => {
    if (event.key === 'Enter') search(1);
  });
  previousButton?.addEventListener('click', () => {
    if (currentPage > 1) search(currentPage - 1, true);
  });
  nextButton?.addEventListener('click', () => search(currentPage + 1, true));
})();
