/**
 * Catálogo político — base unificada em 12 eixos.
 *
 * Cada categoria tem página própria e independente: /catalogo-politico
 * (ideologias e valores), /personalidades, /paises e /partidos. A página
 * declara a sua categoria em <body data-catalog-default> e só monta essa
 * listagem. Fichas de outras categorias abrem sobre a página atual, sem
 * trocar o catálogo de fundo. Os cartões, a impressão digital e a ficha
 * reutilizam a linguagem visual do atlas político.
 */
document.addEventListener("DOMContentLoaded", () => {
  const main = document.getElementById("catalog-main");
  const profileDialog = document.getElementById("catalog-dialog");
  if (!main && !profileDialog) return;

  const CATALOG_PATHS = {
    ideologias: "/catalogo-politico",
    personalidades: "/personalidades",
    paises: "/paises",
    partidos: "/partidos"
  };
  const PAGE_TAB = CATALOG_PATHS[document.body.dataset.catalogDefault]
    ? document.body.dataset.catalogDefault
    : "ideologias";
  const resolveMediaPath = (value) => typeof globalThis.mediaUrl === "function" ? globalThis.mediaUrl(value) : value;

  // Old /catalogo-politico?catalogo=<categoria> URLs now live on dedicated pages.
  if (main && PAGE_TAB === "ideologias") {
    const legacyTab = new URLSearchParams(window.location.search).get("catalogo");
    if (legacyTab && legacyTab !== "ideologias" && CATALOG_PATHS[legacyTab]) {
      window.location.replace(CATALOG_PATHS[legacyTab] + window.location.hash);
      return;
    }
  }

  const PAGE_SIZE = 36;
  const VALUE_ID_PREFIX = "valor-";
  const STRONG_THRESHOLD = 60;
  const RELATED_PROFILE_THRESHOLD = 72;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const REGION_COLORS = {
    "América do Sul": "#3f7c5a",
    "América do Norte": "#35608f",
    Europa: "#5b4b84",
    Eurásia: "#7a4090",
    Ásia: "#a84f26",
    "Oriente Médio": "#a07a24",
    África: "#8f5a2e",
    Oceania: "#2f7ca3"
  };
  const VALUE_GROUP_COLORS = {
    politicos: "#35608f",
    externa: "#3f7c5a",
    economicos: "#8a6522",
    imigracao: "#6852a0",
    sociedade: "#a33a57",
    tecnologicos: "#2f7ca3"
  };
  const VALUE_GROUP_DESCRIPTIONS = {
    politicos: "Regime, representação e organização do poder.",
    externa: "Diplomacia, soberania e relação com o mundo.",
    economicos: "Propriedade, mercado, trabalho e distribuição.",
    imigracao: "Fronteiras, pertencimento e diversidade cultural.",
    sociedade: "Costumes, religião, moral e direitos.",
    tecnologicos: "Ciência, inovação e limites da transformação."
  };
  const IDEOLOGY_PLACE_FALLBACKS = {
    marxismo: ["marxismo-leninismo", "comunismo"]
  };
  const IDEA_TITLE = "Ideologias e valores em doze dimensões.";
  const IDEA_DESCRIPTION =
    "Correntes e conceitos que disputam o poder, a economia e os costumes. Cada ficha reúne contexto e uma impressão digital de doze eixos independentes.";

  const state = {
    tab: "ideologias",
    scope: "tudo",
    family: "",
    familyType: "",
    query: "",
    queryText: "",
    filters: {},
    axes: {},
    intensity: "any",
    sort: "curadoria",
    visible: PAGE_SIZE,
    filtered: [],
    filteredIdeas: []
  };

  let DATA;
  let MAPS;
  let TABS;
  let AXIS_INDEX;
  let lastFocus = null;

  const normalize = (value) =>
    String(value == null ? "" : value)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const periodBucket = (item) => {
    if (item.tipo === "pais" && !item.historico) return "Países atuais";
    const period = String(item.periodo || "");
    if (!period) return "Séculos XX e XXI";
    if (/a\.C\.|a\. e\. c\./i.test(period)) return "Antiguidade";
    const year = Number(period.match(/\d{3,4}/)?.[0] || 2000);
    if (year < 500) return "Antiguidade";
    if (year < 1500) return "Idade Média";
    if (year < 1800) return "Idade Moderna";
    if (year < 1900) return "Século XIX";
    return "Séculos XX e XXI";
  };

  const el = (tag, attrs, ...children) => {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [key, value] of Object.entries(attrs)) {
        if (value == null || value === false) continue;
        if (key === "class") node.className = value;
        else if (key === "text") node.textContent = value;
        else if (key === "style") {
          for (const [property, propertyValue] of Object.entries(value)) {
            node.style.setProperty(property, propertyValue);
          }
        } else if (value === true) node.setAttribute(key, "");
        else if (tag === "img" && key === "src") node.setAttribute(key, resolveMediaPath(value));
        else node.setAttribute(key, value);
      }
    }
    for (const child of children.flat()) {
      if (child == null || child === false) continue;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return node;
  };

  const icon = (name, extraClass) =>
    el("i", { class: "fas " + name + (extraClass ? " " + extraClass : ""), "aria-hidden": "true" });

  const initials = (name) => {
    const words = String(name || "")
      .replace(/[^\p{L}\s-]/gu, " ")
      .split(/[\s-]+/)
      .filter(Boolean);
    if (words.length === 0) return "?";
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
  };

  const isUnverifiedImage = (item) =>
    Boolean(item.imageLicenseUnverified) ||
    /não verificada|deve ser conferida/i.test(`${item.imageNote || ""} ${item.logoNote || ""}`);

  const matchScore = (vectorA, vectorB) => {
    if (!Array.isArray(vectorA) || !Array.isArray(vectorB) || vectorA.length !== 12 || vectorB.length !== 12) return 0;
    const total = vectorA.reduce((sum, value, index) => sum + Math.abs(value - vectorB[index]), 0);
    return Math.max(0, Math.round(100 - total / 12));
  };

  const itemKind = (item) => (item.tipo === "valor" ? "valor" : "ideologia");

  const compareUrlFor = (item) => {
    let group = "ideologias";
    let id = item.valueId || item.id;
    if (itemKind(item) === "valor") {
      group = "valores";
      id = item.valueId || String(item.id).replace(/^valor-/, "");
    } else if (state.tab === "paises") {
      group = MAPS.regimes.has(item.id) ? "regimes" : "paises";
    } else if (state.tab === "personalidades") {
      group = "personalidades";
    } else if (state.tab === "partidos") {
      group = "partidos";
    }
    return `/comparar?perfis=${group}:${encodeURIComponent(id)}`;
  };

  const compareProfileAction = (item) =>
    el(
      "div",
      { class: "catalog-profile-actions" },
      el(
        "a",
        { class: "atlas-button", href: compareUrlFor(item) },
        el("span", { text: "Comparar com…" }),
        icon("fa-code-compare")
      )
    );

  const buildIdeaItems = (data) => {
    const ideologies = data.profiles.ideologies || [];
    const values = (data.profiles.values || []).map((item) => ({
      ...item,
      id: `${VALUE_ID_PREFIX}${item.id}`,
      valueId: item.id
    }));
    return [...ideologies, ...values];
  };

  const buildMaps = (data, ideaItems) => {
    const byId = (list) => new Map((list || []).map((item) => [item.id, item]));
    const places = [...(data.profiles.countries || []), ...(data.profiles.regimes || [])];
    const maps = {
      families: byId(data.families),
      areas: byId(data.areas),
      ideologies: byId(data.profiles.ideologies),
      figures: byId(data.profiles.figures),
      countries: byId(data.profiles.countries),
      regimes: byId(data.profiles.regimes),
      places: byId(places),
      parties: byId(data.profiles.parties),
      values: byId(data.profiles.values),
      books: byId(data.books),
      valueGroups: new Map((data.valueGroups || []).map((group) => [group.id, group])),
      byTab: {
        ideologias: byId(ideaItems),
        personalidades: byId(data.profiles.figures),
        paises: byId(places),
        partidos: byId(data.profiles.parties)
      },
      placeList: places,
      figureList: data.profiles.figures || [],
      partyList: data.profiles.parties || []
    };
    maps.ideologyPlaces = new Map();
    places.forEach((place) => {
      (place.ideologias || []).forEach((id) => {
        if (!maps.ideologyPlaces.has(id)) maps.ideologyPlaces.set(id, []);
        maps.ideologyPlaces.get(id).push(place.id);
      });
    });
    maps.ideologyParties = new Map();
    maps.partyList.forEach((party) => {
      if (!party.ideologia) return;
      if (!maps.ideologyParties.has(party.ideologia)) maps.ideologyParties.set(party.ideologia, []);
      maps.ideologyParties.get(party.ideologia).push(party.id);
    });
    maps.ideologyFigures = new Map();
    maps.figureList.forEach((figure) => {
      if (!figure.ideologia) return;
      if (!maps.ideologyFigures.has(figure.ideologia)) maps.ideologyFigures.set(figure.ideologia, []);
      maps.ideologyFigures.get(figure.ideologia).push(figure.id);
    });
    maps.countryParties = new Map();
    maps.partyList.forEach((party) => {
      if (!party.paisId) return;
      if (!maps.countryParties.has(party.paisId)) maps.countryParties.set(party.paisId, []);
      maps.countryParties.get(party.paisId).push(party.id);
    });
    return maps;
  };

  const familyOf = (item) => MAPS.families.get(item.familia);
  const areaOf = (item) => MAPS.areas.get(item.area);
  const placeName = (id) => MAPS.places.get(id)?.nome || "";
  const partyName = (id) => MAPS.parties.get(id)?.nome || "";
  const ideologyName = (id) => MAPS.ideologies.get(id)?.nome || "";
  const figureName = (id) => MAPS.figures.get(id)?.nome || "";
  const bookName = (id) => MAPS.books.get(id)?.titulo || "";

  const groupMeta = (id) => {
    const group = MAPS.valueGroups.get(id);
    if (!group) return null;
    return {
      id: group.id,
      rotulo: group.label,
      cor: VALUE_GROUP_COLORS[group.id] || "var(--primary)",
      descricao: VALUE_GROUP_DESCRIPTIONS[group.id] || "Conceitos transversais do catálogo."
    };
  };

  const familyMeta = (id) => MAPS.families.get(id) || groupMeta(id);

  const familyIdForItem = (item) => (itemKind(item) === "valor" ? item.groupId : item.familia);


  const relatedNames = (ids, getName) => (ids || []).map(getName).filter(Boolean).join(" ");

  const placeIdsForIdeology = (ideologyId) => {
    const relatedIds = [ideologyId, ...(IDEOLOGY_PLACE_FALLBACKS[ideologyId] || [])];
    const indexed = relatedIds.flatMap((id) => MAPS.ideologyPlaces.get(id) || []);
    const discovered = MAPS.placeList
      .filter((place) => Array.isArray(place.ideologias) && place.ideologias.some((id) => relatedIds.includes(id)))
      .map((place) => place.id);
    return [...new Set([...indexed, ...discovered])];
  };

  const nearestByVector = (item, entries) =>
    entries
      .filter((entry) => Array.isArray(entry.vetor) && entry.vetor.length === 12)
      .map((entry) => ({ entry, score: matchScore(item.vetor, entry.vetor) }))
      .sort((first, second) => second.score - first.score)
      .map(({ entry }) => entry);

  const nearestByVectorAbove = (item, entries, threshold = RELATED_PROFILE_THRESHOLD, limit = 6) =>
    entries
      .filter((entry) => Array.isArray(entry.vetor) && entry.vetor.length === 12)
      .map((entry) => ({ entry, score: matchScore(item.vetor, entry.vetor) }))
      .filter(({ score }) => score >= threshold)
      .sort((first, second) => second.score - first.score)
      .slice(0, limit)
      .map(({ entry }) => entry);

  const referenceFiguresFor = (item) => {
    const related = unique([...(item.pensadores || []), ...(MAPS.ideologyFigures.get(item.id) || [])])
      .map((id) => MAPS.figures.get(id))
      .filter(Boolean);
    return related.length ? related : nearestByVector(item, MAPS.figureList).slice(0, 1);
  };

  const referencePlacesFor = (item) => {
    const related = placeIdsForIdeology(item.id).map((id) => MAPS.places.get(id)).filter(Boolean);
    return related.length ? related : nearestByVector(item, MAPS.placeList).slice(0, 1);
  };

  const colorFor = (item, tab) => {
    if (tab === "ideologias" || tab === "valores") {
      if (itemKind(item) === "valor") return groupMeta(item.groupId)?.cor || "var(--primary)";
      return familyOf(item)?.cor || "var(--primary)";
    }
    if (tab === "personalidades") return areaOf(item)?.cor || "var(--primary)";
    if (tab === "paises") return REGION_COLORS[item.regiao] || (item.historico ? "#8a4b3a" : "#35608f");
    if (tab === "partidos") {
      return (
        MAPS.families.get(item.espectro)?.cor ||
        MAPS.families.get(MAPS.ideologies.get(item.ideologia)?.familia)?.cor ||
        "#8f5a2e"
      );
    }
    return VALUE_GROUP_COLORS[item.groupId] || "var(--primary)";
  };

  const markFor = (item, tab) => {
    if (tab === "personalidades") return initials(item.nome);
    if (tab === "paises") return item.sigla || initials(item.nome);
    if (tab === "partidos") return item.sigla || initials(item.nome);
    return initials(item.nome);
  };

  const mediaFor = (item, tab) => {
    if (tab === "personalidades" && item.imagePath) {
      return { path: item.imagePath, kind: "portrait", alt: `Retrato de ${item.nome}` };
    }
    if (tab === "paises" && item.imagePath) {
      return { path: item.imagePath, kind: "flag", alt: `Bandeira ou símbolo de ${item.nome}` };
    }
    if (tab === "partidos" && (item.logoPath || item.imagePath)) {
      return {
        path: item.logoPath || item.imagePath,
        kind: "logo",
        alt: `Símbolo de ${item.nome}`
      };
    }
    return null;
  };

  const buildTabs = (ideaItems) => ({
    ideologias: {
      key: "ideologias",
      label: "Ideologias e valores",
      singular: "item",
      plural: "itens",
      eyebrow: "Catálogo político · Ideologias e valores",
      title: IDEA_TITLE,
      description: IDEA_DESCRIPTION,
      items: ideaItems,
      featured: [
        ...((DATA.featured && DATA.featured.ideologias) || []),
        ...(((DATA.featured && DATA.featured.valores) || []).map((id) => `${VALUE_ID_PREFIX}${id}`))
      ],
      featuredLabel: "Seleção editorial de ideologias e valores",
      searchPlaceholder: "Buscar ideologia, valor, ideia ou pensador...",
      colorOf: (item) => colorFor(item, "ideologias"),
      mark: (item) => markFor(item, "ideologias"),
      markClass: "",
      tags: (item) =>
        itemKind(item) === "valor"
          ? [item.group, "Valor"]
          : [familyOf(item)?.rotulo, item.periodo],
      subtitle: (item) =>
        itemKind(item) === "valor"
          ? [item.group, `${(item.knownAxes || []).length} de 12 eixos definidos`].filter(Boolean).join(" · ")
          : item.ideia || item.detail || familyOf(item)?.descricao,
      kindLabel: (item) => (itemKind(item) === "valor" ? "Conceito" : null),
      summary: (item) => item.resumo || item.summary || item.description,
      descriptionText: (item) =>
        itemKind(item) === "valor"
          ? item.description || item.resumo
          : item.longDescription || item.description || item.resumo,
      searchText: (item) =>
        [
          item.nome,
          item.resumo,
          item.summary,
          item.ideia,
          item.detail,
          item.periodo,
          item.group,
          familyOf(item)?.rotulo,
          itemKind(item) === "valor" ? groupMeta(item.groupId)?.rotulo : "",
          relatedNames(item.pensadores, figureName),
          relatedNames(item.partidos, partyName)
        ].join(" "),
      filters: [],
      catalogCta: (item) => (itemKind(item) === "valor" ? "Ler a definição" : "Ler a ficha")
    },
    personalidades: {
      key: "personalidades",
      label: "Personalidades",
      singular: "personalidade",
      plural: "personalidades",
      eyebrow: "Política · Personalidades",
      title: "Trajetórias em doze dimensões.",
      description:
        "Pensadores, líderes e militantes que marcaram a política. A ficha contextualiza a trajetória, mostra o retrato com crédito e compara o perfil em doze eixos.",
      items: DATA.profiles.figures,
      featured: DATA.featured.personalidades,
      searchPlaceholder: "Buscar nome, área, país ou corrente...",
      colorOf: (item) => colorFor(item, "personalidades"),
      mark: (item) => markFor(item, "personalidades"),
      markClass: "",
      tags: (item) => [item.areaLabel || areaOf(item)?.rotulo, item.periodo],
      subtitle: (item) => [item.papel || item.role, item.pais].filter(Boolean).join(" · "),
      summary: (item) => item.resumo || item.summary,
      descriptionText: (item) => item.longDescription || item.description || item.resumo,
      searchText: (item) =>
        [
          item.id,
          item.nome,
          item.papel,
          item.role,
          item.areaLabel,
          item.pais,
          item.periodo,
          item.resumo,
          item.summary,
          areaOf(item)?.rotulo,
          ideologyName(item.ideologia),
          relatedNames(item.obras, bookName)
        ].join(" "),
      filters: [
        {
          key: "area",
          label: "Área",
          options: DATA.areas.map((area) => ({ value: area.id, label: area.rotulo })),
          get: (item) => item.area
        },
        {
          key: "ideologia",
          label: "Ideologia",
          options: [...new Set(DATA.profiles.figures.map((item) => item.ideologia).filter(Boolean))]
            .map((id) => ({ value: id, label: ideologyName(id) || id })),
          get: (item) => item.ideologia
        }
      ],
      catalogCta: "Ver trajetória"
    },
    paises: {
      key: "paises",
      label: "Países e regimes",
      singular: "perfil",
      plural: "perfis",
      eyebrow: "Política · Países e regimes",
      title: "Países e regimes em doze dimensões.",
      description:
        "Estados contemporâneos e experiências históricas. Bandeiras, período, instituições e correntes associadas ajudam a ler cada configuração política sem reduzir tudo a um rótulo.",
      items: [...DATA.profiles.countries, ...DATA.profiles.regimes],
      featured: DATA.featured.paises,
      searchPlaceholder: "Buscar país, regime, região ou corrente...",
      colorOf: (item) => colorFor(item, "paises"),
      mark: (item) => markFor(item, "paises"),
      markClass: "atlas-mark-sigla",
      tags: (item) => [
        item.tipo === "regime" ? "Regime" : "País",
        item.regiao || item.periodo
      ],
      subtitle: (item) => [item.periodo, item.regiao, item.categoria].filter(Boolean).join(" · "),
      summary: (item) => item.resumo || item.summary,
      descriptionText: (item) => item.longDescription || item.description || item.resumo,
      searchText: (item) =>
        [
          item.nome,
          item.periodo,
          item.regiao,
          item.categoria,
          item.resumo,
          relatedNames(item.ideologias, ideologyName),
          relatedNames(item.partidos, partyName)
        ].join(" "),
      filters: [
        {
          key: "tipo",
          label: "Tipo",
          options: [
            { value: "pais", label: "Países" },
            { value: "regime", label: "Regimes" }
          ],
          get: (item) => item.tipo
        },
        {
          key: "regiao",
          label: "Período",
          options: ["Antiguidade", "Idade Média", "Idade Moderna", "Século XIX", "Séculos XX e XXI"].map((period) => ({ value: period, label: period })),
          get: (item) => periodBucket(item)
        },
        {
          key: "ideologia",
          label: "Ideologia",
          options: [...new Set(DATA.profiles.countries.concat(DATA.profiles.regimes).flatMap((item) => item.ideologias || []).filter(Boolean))]
            .map((id) => ({ value: id, label: ideologyName(id) || id })),
          get: (item) => item.ideologias || []
        }
      ],
      catalogCta: "Ver perfil do país"
    },
    partidos: {
      key: "partidos",
      label: "Partidos",
      singular: "partido",
      plural: "partidos",
      eyebrow: "Política · Partidos",
      title: "Partidos e movimentos em doze dimensões.",
      description:
        "Organizações que disputam eleições, constroem bases e ocupam instituições. A ficha reúne trajetória, país, corrente associada e o vetor de doze eixos.",
      items: DATA.profiles.parties,
      featured: DATA.featured.partidos,
      searchPlaceholder: "Buscar partido, sigla, país ou corrente...",
      colorOf: (item) => colorFor(item, "partidos"),
      mark: (item) => markFor(item, "partidos"),
      markClass: "atlas-mark-sigla",
      tags: (item) => [
        item.category || "Partido",
        placeName(item.paisId),
        item.periodo
      ],
      subtitle: (item) => [item.orientacao, item.periodo].filter(Boolean).join(" · "),
      summary: (item) => item.resumo || item.summary,
      descriptionText: (item) => item.longDescription || item.description || item.resumo,
      searchText: (item) =>
        [
          item.id,
          item.nome,
          item.sigla,
          item.orientacao,
          item.periodo,
          item.resumo,
          placeName(item.paisId),
          ideologyName(item.ideologia),
          (item.marcos || []).join(" ")
        ].join(" "),
      filters: [
        {
          key: "tipo",
          label: "Tipo",
          options: [
            { value: "atual", label: "Atuais" },
            { value: "historico", label: "Históricos" }
          ],
          get: (item) => (item.historico ? "historico" : "atual")
        },
        {
          key: "categoria",
          label: "Categoria",
          options: [
            ...new Set(DATA.profiles.parties.map((item) => item.category).filter(Boolean))
          ].map((category) => ({ value: category, label: category })),
          get: (item) => item.category
        },
        {
          key: "ideologia",
          label: "Ideologia",
          options: [...new Set(DATA.profiles.parties.map((item) => item.ideologia).filter(Boolean))]
            .map((id) => ({ value: id, label: ideologyName(id) || id })),
          get: (item) => item.ideologia
        }
      ],
      catalogCta: "Ver trajetória"
    }
  });

  const currentConfig = () => TABS[state.tab];

  // Each page owns exactly one catalog: the page tab never changes at runtime.
  const locationState = () => {
    if (PAGE_TAB !== "ideologias") return { tab: PAGE_TAB, scope: "tudo" };
    const requested = new URLSearchParams(window.location.search).get("catalogo");
    if (requested === "valores") return { tab: "ideologias", scope: "valores" };
    if (requested === "ideologias") return { tab: "ideologias", scope: "ideologias" };
    return { tab: "ideologias", scope: "tudo" };
  };

  const buildUrl = (tab, hash, scope) => {
    const url = new URL(window.location.href);
    url.pathname = CATALOG_PATHS[tab] || CATALOG_PATHS.ideologias;
    url.search = "";
    if (tab === "ideologias" && (scope === "valores" || scope === "ideologias")) {
      url.searchParams.set("catalogo", scope);
    }
    url.hash = hash ? encodeURIComponent(hash) : "";
    return url.pathname + url.search + url.hash;
  };

  const tabFromCatalogUrl = (url) => {
    const pathTab = Object.keys(CATALOG_PATHS).find((tab) => CATALOG_PATHS[tab] === url.pathname);
    if (!pathTab) return null;
    if (pathTab !== "ideologias") return pathTab;
    // Legacy /catalogo-politico?catalogo=<categoria> links still resolve.
    const requested = url.searchParams.get("catalogo");
    return requested && requested !== "valores" && CATALOG_PATHS[requested] ? requested : "ideologias";
  };

  const hashId = () => {
    try {
      return decodeURIComponent(window.location.hash.replace(/^#/, ""));
    } catch {
      return "";
    }
  };

  const notifyCatalogChange = () => {
    window.dispatchEvent(new CustomEvent("site:catalog-change"));
  };

  const syncCatalogUrl = () => {
    if (state.tab !== "ideologias") return;
    window.history.replaceState(null, "", buildUrl("ideologias", null, state.scope));
    notifyCatalogChange();
  };

  const scopeLabel = () => {
    if (state.scope === "valores") return "Valores";
    if (state.scope === "ideologias") return "Ideologias";
    return "Ideologias e valores";
  };

  const renderHero = () => {
    const isIdeologies = state.tab === "ideologias";
    const config = currentConfig();
    const isCountries = state.tab === "paises";
    const eyebrow = document.getElementById("catalog-eyebrow");
    const title = document.getElementById("catalog-title");
    const description = document.getElementById("catalog-description");
    const crumb = document.getElementById("catalog-breadcrumb-current");
    if (eyebrow) {
      eyebrow.textContent = isIdeologies ? `Catálogo político · ${scopeLabel()}` : config.eyebrow;
    }
    if (title) title.textContent = isIdeologies ? IDEA_TITLE : config.title;
    if (description) description.textContent = isIdeologies ? IDEA_DESCRIPTION : config.description;
    if (crumb) crumb.textContent = isIdeologies ? scopeLabel() : config.label;
    document.title = isIdeologies
      ? `${scopeLabel()} · Catálogo político | King's Newsletter`
      : `${config.label} | King's Newsletter`;
    const genericSearch = document.getElementById("catalog-generic-search");
    if (genericSearch && config.searchPlaceholder) genericSearch.placeholder = isCountries ? "Buscar país ou regime..." : config.searchPlaceholder;
    const genericTitle = document.getElementById("catalog-generic-grid-title");
    if (genericTitle) genericTitle.textContent = isCountries ? "Países e regimes" : state.tab === "partidos" ? "Partidos e organizações" : "Explore as fichas";
  };

  const poleName = (axis, pole) => (pole === "a" ? axis.a : axis.b);

  const axisSvg = (axis, pole, size) => globalThis.AxisIcons.create(axis.id, pole, size);

  const refreshScopeControls = () => {
    renderHero();
    renderChips();
  };

  const clearFamilyState = () => {
    state.family = "";
    state.familyType = "";
  };

  const toggleFamily = (id, kind) => {
    if (state.family === id && state.familyType === kind) {
      clearFamilyState();
    } else {
      state.family = id;
      state.familyType = kind;
      state.scope = kind === "valor" ? "valores" : "ideologias";
    }
    syncCatalogUrl();
    refreshScopeControls();
    applyIdeaFilters(true);
  };

  const applyScope = (scope) => {
    if (state.scope === scope) return;
    state.scope = scope;
    if (state.familyType === "ideologia" && scope === "valores") clearFamilyState();
    if (state.familyType === "valor" && scope === "ideologias") clearFamilyState();
    syncCatalogUrl();
    refreshScopeControls();
    applyIdeaFilters(true);
  };

  // Painel de filtros das ideias, com a mesma marcação dos outros catálogos.
  const renderChips = () => {
    const container = document.getElementById("catalog-filters");
    if (!container || !DATA) return;
    const focused = container.contains(document.activeElement) ? document.activeElement.dataset.key : "";

    const makeChip = (key, label, pressed, onClick) => {
      const chip = el("button", {
        class: "atlas-chip",
        type: "button",
        "aria-pressed": String(pressed),
        "data-key": key
      });
      chip.textContent = label;
      chip.addEventListener("click", onClick);
      return chip;
    };
    const makeGroup = (label, id, chips) =>
      el(
        "div",
        { class: "atlas-filter-group", id },
        el("span", { class: "atlas-filter-label", text: label }),
        el("div", { class: "atlas-chips-row" }, ...chips)
      );
    const familyChips = (metas, kind) => [
      makeChip(`${kind}:`, "Todas", state.familyType !== kind, () => {
        if (state.familyType === kind) toggleFamily(state.family, kind);
      }),
      ...metas
        .filter(Boolean)
        .map((meta) =>
          makeChip(
            `${kind}:${meta.id}`,
            meta.rotulo,
            state.family === meta.id && state.familyType === kind,
            () => toggleFamily(meta.id, kind)
          )
        )
    ];

    const groups = [
      makeGroup("Mostrar", "catalog-scope", [
        makeChip("tudo", "Tudo", state.scope === "tudo", () => applyScope("tudo")),
        makeChip("ideologias", "Ideologias", state.scope === "ideologias", () => applyScope("ideologias")),
        makeChip("valores", "Valores", state.scope === "valores", () => applyScope("valores"))
      ])
    ];
    if (state.scope !== "valores") {
      groups.push(makeGroup("Família", "catalog-families", familyChips(DATA.families, "ideologia")));
    }
    if (state.scope !== "ideologias") {
      groups.push(
        makeGroup(
          "Valores",
          "catalog-value-groups",
          familyChips((DATA.valueGroups || []).map((group) => groupMeta(group.id)), "valor")
        )
      );
    }

    const clear = el("button", { class: "atlas-clear", type: "button", id: "catalog-clear", hidden: true, text: "Limpar filtros" });
    clear.addEventListener("click", () => {
      clearIdeaFilters();
      document.getElementById("catalog-search")?.focus();
    });
    container.replaceChildren(
      ...groups,
      clear,
      el("p", { class: "atlas-filters-count", id: "catalog-filter-count" })
    );
    if (focused) container.querySelector(`[data-key="${focused}"]`)?.focus();
  };

  const isAxisKnown = (item, axisId) => {
    if (itemKind(item) !== "valor") return true;
    if (!Array.isArray(item.knownAxes)) return true;
    return item.knownAxes.includes(axisId);
  };

  const axisValue = (item, axisId) => {
    if (!isAxisKnown(item, axisId)) return null;
    const index = AXIS_INDEX.get(axisId);
    if (index == null) return null;
    const value = Number(item.vetor?.[index]);
    if (!Number.isFinite(value)) return null;
    return Math.max(0, Math.min(100, value));
  };

  const buildDna = (item) => {
    const wrap = el("span", {
      class: "catalog-dna",
      role: "img",
      "aria-label": `Impressão digital em doze eixos de ${item.nome}`
    });
    DATA.axes.forEach((axis) => {
      const value = axisValue(item, axis.id);
      if (value == null) {
        wrap.append(
          el("span", {
            class: "catalog-dna-dot",
            title: `${axis.name}: sem posição definida`,
            "aria-hidden": "true"
          })
        );
        return;
      }
      const pole = value >= 50 ? "a" : "b";
      const strength = Math.max(value, 100 - value);
      const svg = axisSvg(axis, pole, 14);
      svg.style.opacity = (0.35 + (strength / 100) * 0.65).toFixed(2);
      const title = document.createElementNS(SVG_NS, "title");
      title.textContent = `${axis.name}: ${Math.round(strength)}% ${poleName(axis, pole)}`;
      svg.prepend(title);
      wrap.append(svg);
    });
    return wrap;
  };

  const makeIdeaCard = (item) => {
    const kind = itemKind(item);
    const color = colorFor(item, "ideologias");
    const card = el("li", { class: "catalog-idea-card", style: { "--c": color } });
    const link = el("a", {
      href: "#" + encodeURIComponent(item.id),
      "aria-label": `Abrir ficha de ${item.nome}`
    });
    const summary = currentConfig().summary(item);
    const foot = el("span", { class: "catalog-idea-foot" });
    foot.append(
      buildDna(item),
      el(
        "span",
        { class: "catalog-idea-go" },
        el("span", { text: kind === "valor" ? "Ler definição" : "Ler ficha" }),
        icon("fa-arrow-right")
      )
    );
    link.append(
      el("span", { class: "catalog-idea-kind", text: kind === "valor" ? "Valor" : "Ideologia" }),
      el("h3", { text: item.nome }),
      el("p", { class: "catalog-idea-summary", text: summary || "" }),
      foot
    );
    link.addEventListener("click", (event) => {
      event.preventDefault();
      openItem(item, "ideologias");
    });
    card.append(link);
    return card;
  };

  const groupFilteredIdeas = () => {
    const buckets = new Map();
    state.filteredIdeas.forEach((item) => {
      const id = familyIdForItem(item);
      if (!buckets.has(id)) buckets.set(id, []);
      buckets.get(id).push(item);
    });
    const groups = [];
    if (state.sort !== "curadoria") {
      const direction = state.sort === "za" ? "Z a A" : "A a Z";
      [["ideologia", "Ideologias"], ["valor", "Valores"]].forEach(([kind, rotulo]) => {
        const items = sortItems(state.filteredIdeas.filter((item) => itemKind(item) === kind));
        if (!items.length) return;
        groups.push({ meta: { id: `lista-${kind}`, rotulo, descricao: `Em ordem alfabética, de ${direction}.`, cor: "var(--primary)" }, kind, items });
      });
      return groups;
    }
    if (state.scope !== "valores") {
      DATA.families.forEach((meta) => {
        const items = buckets.get(meta.id);
        if (items && items.length) groups.push({ meta, kind: "ideologia", items });
      });
    }
    if (state.scope !== "ideologias") {
      (DATA.valueGroups || []).forEach((group) => {
        const items = buckets.get(group.id);
        if (items && items.length) {
          const meta = groupMeta(group.id);
          if (meta) groups.push({ meta, kind: "valor", items });
        }
      });
    }
    return groups;
  };

  const valuesPartHead = () =>
    el(
      "div",
      { class: "catalog-part-head" },
      el("span", { class: "eyebrow", text: "Valores" }),
      el("h2", { text: "Conceitos transversais" }),
      el("p", {
        text: "Definições que atravessam as famílias ideológicas e ajudam a comparar posições em temas específicos."
      })
    );

  const makeGroupSection = ({ meta, kind, items }) => {
    const sectionId = `catalog-group-${meta.id}`;
    const headingId = `${sectionId}-title`;
    const noun =
      kind === "valor"
        ? items.length === 1
          ? "conceito"
          : "conceitos"
        : items.length === 1
          ? "corrente"
          : "correntes";
    const section = el("section", {
      class: "catalog-group",
      id: sectionId,
      style: { "--c": meta.cor },
      "aria-labelledby": headingId
    });
    const heading = el(
      "header",
      { class: "catalog-group-head" },
      el(
        "div",
        { class: "catalog-group-title" },
        el("span", { class: "catalog-group-mark", "aria-hidden": "true" }),
        el(
          "div",
          {},
          el("h2", { id: headingId, text: meta.rotulo }),
          el("p", { text: meta.descricao })
        )
      ),
      el("span", { class: "catalog-group-count" }, el("b", { text: String(items.length) }), ` ${noun}`)
    );
    section.append(heading, el("ul", { class: "catalog-ideas-grid" }, ...items.map(makeIdeaCard)));
    return section;
  };

  const hasIdeaFilters = () =>
    Boolean(state.query || state.family || Object.keys(state.axes).length || state.intensity === "strong");

  const renderResultCount = () => {
    const node = document.getElementById("catalog-result-count");
    if (!node) return;
    const total = state.filteredIdeas.length;
    const all = TABS.ideologias.items.length;
    const filterCount = document.getElementById("catalog-filter-count");
    if (filterCount) filterCount.textContent = total === all ? `${all} fichas` : `${total} de ${all} fichas`;
    const clear = document.getElementById("catalog-clear");
    if (clear) clear.hidden = !hasIdeaFilters() && state.scope === "tudo";
    if (!total) {
      node.textContent = "Nenhum resultado encontrado.";
      return;
    }
    const values = state.filteredIdeas.filter((item) => itemKind(item) === "valor").length;
    const ideologies = total - values;
    const parts = [];
    if (ideologies) parts.push(`${ideologies} ${ideologies === 1 ? "ideologia" : "ideologias"}`);
    if (values) parts.push(`${values} ${values === 1 ? "valor" : "valores"}`);
    const prefix = hasIdeaFilters()
      ? `${total} ${total === 1 ? "resultado" : "resultados"}`
      : `${total} fichas`;
    node.textContent = `${prefix}: ${parts.join(" e ")}.`;
  };

  const renderSections = () => {
    const container = document.getElementById("catalog-sections");
    if (!container) return;
    if (!state.filteredIdeas.length) {
      const clear = el("button", {
        class: "atlas-button",
        type: "button",
        text: "Limpar filtros"
      });
      clear.addEventListener("click", clearIdeaFilters);
      container.replaceChildren(
        el(
          "div",
          { class: "catalog-empty" },
          icon("fa-magnifying-glass"),
          el("strong", { text: "Nenhum item encontrado" }),
          el("p", { text: "Tente outro termo, outro recorte ou remova um filtro." }),
          clear
        )
      );
      container.setAttribute("aria-busy", "false");
      renderResultCount();
      return;
    }
    const groups = groupFilteredIdeas();
    const nodes = [];
    let partAdded = false;
    groups.forEach((group) => {
      if (state.scope === "tudo" && state.sort === "curadoria" && group.kind === "valor" && !partAdded) {
        nodes.push(valuesPartHead());
        partAdded = true;
      }
      nodes.push(makeGroupSection(group));
    });
    container.replaceChildren(...nodes);
    container.setAttribute("aria-busy", "false");
    renderResultCount();
  };

  const matchesIdea = (item) => {
    const kind = itemKind(item);
    if (state.scope === "ideologias" && kind === "valor") return false;
    if (state.scope === "valores" && kind !== "valor") return false;
    if (state.family && familyIdForItem(item) !== state.family) return false;
    if (state.familyType && kind !== state.familyType) return false;
    if (state.query && !normalize(TABS.ideologias.searchText(item)).includes(state.query)) return false;
    const axes = Object.entries(state.axes);
    for (const [axisId, pole] of axes) {
      const value = axisValue(item, axisId);
      if (value == null) return false;
      if ((value >= 50 ? "a" : "b") !== pole) return false;
      if (state.intensity === "strong" && Math.max(value, 100 - value) < STRONG_THRESHOLD) return false;
    }
    return true;
  };

  const applyIdeaFilters = () => {
    state.filteredIdeas = TABS.ideologias.items.filter(matchesIdea);
    renderSections();
    renderActiveFilters();
  };

  const renderActiveFilters = () => {
    const wrap = document.getElementById("catalog-active-filters");
    const pills = document.getElementById("catalog-active-pills");
    if (!wrap || !pills) return;
    const entries = [];
    const removeFamily = () => {
      clearFamilyState();
      syncCatalogUrl();
      refreshScopeControls();
      applyIdeaFilters();
    };
    if (state.query) {
      entries.push({
        label: `Busca: “${state.queryText || state.query}”`,
        color: "var(--primary)",
        onRemove: () => {
          state.query = "";
          state.queryText = "";
          const search = document.getElementById("catalog-search");
          if (search) search.value = "";
          applyIdeaFilters();
        }
      });
    }
    if (state.family) {
      const meta = familyMeta(state.family);
      entries.push({
        label: meta?.rotulo || state.family,
        color: meta?.cor || "var(--primary)",
        onRemove: removeFamily
      });
    }
    if (state.intensity === "strong") {
      entries.push({
        label: "Posição forte",
        color: "var(--primary)",
        onRemove: () => {
          state.intensity = "any";
          document.querySelectorAll('input[name="catalog-intensity"]').forEach((input) => {
            input.checked = input.value === "any";
          });
          applyIdeaFilters();
        }
      });
    }
    Object.entries(state.axes).forEach(([axisId, pole]) => {
      const axis = DATA.axes.find((entry) => entry.id === axisId);
      if (!axis) return;
      entries.push({
        label: `${axis.name}: ${poleName(axis, pole)}`,
        color: `var(--ax-${axisId}-${pole})`,
        onRemove: () => {
          delete state.axes[axisId];
          applyIdeaFilters();
        }
      });
    });
    wrap.hidden = entries.length === 0;
    pills.replaceChildren(
      ...entries.map((entry) => {
        const pill = el("span", { class: "catalog-active-pill", style: { "--c": entry.color } });
        const remove = el("button", {
          type: "button",
          "aria-label": `Remover filtro ${entry.label}`
        }, icon("fa-xmark"));
        remove.addEventListener("click", entry.onRemove);
        pill.append(document.createTextNode(entry.label), remove);
        return pill;
      })
    );
  };

  const clearIdeaFilters = () => {
    state.query = "";
    state.queryText = "";
    state.family = "";
    state.familyType = "";
    state.axes = {};
    state.intensity = "any";
    state.scope = "tudo";
    state.sort = "curadoria";
    setGenericSortValue("curadoria", { apply: false });
    syncCatalogUrl();
    const search = document.getElementById("catalog-search");
    if (search) search.value = "";
    refreshScopeControls();
    applyIdeaFilters();
  };

  const renderNotice = () => {
    const notice = document.getElementById("catalog-generic-notice");
    if (!notice) return;
    if (state.tab === "personalidades") {
      const hidden = DATA.profiles.figures.filter(isUnverifiedImage).length;
      if (hidden > 0) {
        notice.hidden = false;
        notice.textContent = `${hidden} retratos com licença não verificada não são exibidos.`;
        return;
      }
    }
    notice.hidden = true;
    notice.textContent = "";
  };

  let closeGenericSortMenu = () => {};

  const setGenericSortValue = (value, { apply = true, close = false } = {}) => {
    const sorts = [
      { value: "curadoria", label: "Ordem editorial" },
      { value: "az", label: "Nome (A–Z)" },
      { value: "za", label: "Nome (Z–A)" }
    ];
    const sort = sorts.find((entry) => entry.value === value) || sorts[0];
    if (!sort) return;
    state.sort = sort.value;
    const valueNode = document.getElementById("catalog-generic-sort-value");
    if (valueNode) valueNode.textContent = sort.label;
    document.querySelectorAll("#catalog-generic-sort-menu .atlas-sort-option").forEach((option) => {
      const selected = option.dataset.value === sort.value;
      option.setAttribute("aria-selected", String(selected));
      option.tabIndex = selected ? 0 : -1;
    });
    // Antes de os dados chegarem, a escolha só fica guardada para a primeira lista.
    if (apply && TABS) {
      if (state.tab === "ideologias") applyIdeaFilters();
      else applyFilters(true);
    }
    if (close) closeGenericSortMenu({ restoreFocus: true });
  };

  const renderSort = () => {
    const control = document.getElementById("catalog-generic-sort");
    const trigger = document.getElementById("catalog-generic-sort-trigger");
    const menu = document.getElementById("catalog-generic-sort-menu");
    if (!control || !trigger || !menu) return;

    menu.replaceChildren(
      ...[
        { value: "curadoria", label: "Ordem editorial" },
        { value: "az", label: "Nome (A–Z)" },
        { value: "za", label: "Nome (Z–A)" }
      ].map((sort) =>
        el(
          "li",
          { role: "presentation" },
          el(
            "button",
            {
              class: "atlas-sort-option",
              type: "button",
              role: "option",
              "data-value": sort.value,
              "aria-selected": String(sort.value === state.sort),
              tabindex: sort.value === state.sort ? "0" : "-1"
            },
            el("span", { text: sort.label }),
            icon("fa-check")
          )
        )
      )
    );

    const setOpen = (open, { focusOption = false } = {}) => {
      menu.hidden = !open;
      trigger.setAttribute("aria-expanded", String(open));
      control.dataset.open = String(open);
      if (!open || !focusOption) return;
      const selected = menu.querySelector('[aria-selected="true"]') || menu.querySelector(".atlas-sort-option");
      selected?.focus();
    };

    closeGenericSortMenu = ({ restoreFocus = false } = {}) => {
      if (menu.hidden) return;
      setOpen(false);
      if (restoreFocus) trigger.focus();
    };

    const options = () => [...menu.querySelectorAll(".atlas-sort-option")];

    trigger.addEventListener("click", () => {
      if (menu.hidden) setOpen(true, { focusOption: true });
      else setOpen(false);
    });

    trigger.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      if (menu.hidden) {
        setOpen(true, { focusOption: true });
        return;
      }
      const list = options();
      const target = event.key === "ArrowDown" ? list[0] : list[list.length - 1];
      target?.focus();
    });

    menu.addEventListener("click", (event) => {
      const option = event.target instanceof Element ? event.target.closest(".atlas-sort-option") : null;
      if (!option) return;
      setGenericSortValue(option.dataset.value, { close: true });
    });

    menu.addEventListener("keydown", (event) => {
      const list = options();
      if (list.length === 0) return;
      const index = list.indexOf(document.activeElement);
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        list[(index + step + list.length) % list.length]?.focus();
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        list[event.key === "Home" ? 0 : list.length - 1]?.focus();
      } else if (event.key === "Escape") {
        event.preventDefault();
        closeGenericSortMenu({ restoreFocus: true });
      } else if (event.key === "Tab") {
        closeGenericSortMenu();
      }
    });

    document.addEventListener("click", (event) => {
      if (!control.contains(event.target)) closeGenericSortMenu();
    });
    document.addEventListener("focusin", (event) => {
      if (!control.contains(event.target)) closeGenericSortMenu();
    });

    setGenericSortValue(state.sort, { apply: false });
  };

  const renderFilters = () => {
    const container = document.getElementById("catalog-generic-filters");
    if (!container) return;
    container.replaceChildren();
    currentConfig().filters.forEach((filter) => {
      const group = el("div", { class: "atlas-filter-group" });
      group.append(el("span", { class: "atlas-filter-label", text: filter.label }));
      const chipRow = el("div", { class: "atlas-chips-row" });
      const options = [{ value: "", label: "Todas" }, ...filter.options.filter((option) => option.value)];
      options.forEach((option) => {
        const chip = el("button", {
          class: "atlas-chip",
          type: "button",
          "aria-pressed": String((state.filters[filter.key] || "") === option.value),
          "data-filter": filter.key,
          "data-value": option.value
        });
        chip.textContent = option.label;
        chip.addEventListener("click", () => {
          state.filters[filter.key] = option.value;
          group.querySelectorAll(".atlas-chip").forEach((button) => {
            button.setAttribute("aria-pressed", String(button.dataset.value === option.value));
          });
          applyFilters(true);
        });
        chipRow.append(chip);
      });
      group.append(chipRow);
      container.append(group);
    });

    const clear = el("button", { class: "atlas-clear", type: "button", id: "catalog-generic-clear", hidden: true, text: "Limpar filtros" });
    clear.addEventListener("click", () => {
      state.query = "";
      state.queryText = "";
      state.filters = {};
      state.sort = "curadoria";
      const search = document.getElementById("catalog-generic-search");
      if (search) search.value = "";
      setGenericSortValue("curadoria", { apply: false });
      renderFilters();
      applyFilters(true);
      search?.focus();
    });
    container.append(clear);
    container.append(el("p", { class: "atlas-filters-count", id: "catalog-generic-filter-count", "aria-live": "polite" }));
  };

  const sortItems = (items) => {
    const list = items.slice();
    if (state.sort === "az" || state.sort === "za") {
      list.sort((first, second) =>
        String(first.nome || "").localeCompare(String(second.nome || ""), "pt-BR", { sensitivity: "base" })
      );
      if (state.sort === "za") list.reverse();
    }
    return list;
  };

  const matches = (item) => {
    const config = currentConfig();
    if (state.query) {
      const haystack = normalize(config.searchText(item));
      if (!haystack.includes(state.query)) return false;
    }
    return config.filters.every((filter) => {
      const active = state.filters[filter.key];
      if (!active) return true;
      const value = filter.get(item);
      return Array.isArray(value)
        ? value.some((entry) => normalize(entry) === normalize(active))
        : normalize(value) === normalize(active);
    });
  };

  const makeTag = (text, color) => {
    const tag = el("span", { class: "atlas-tag atlas-tag-fam" });
    if (color) tag.style.setProperty("--fam", color);
    tag.textContent = text;
    return tag;
  };

  const buildFingerprint = (item) => {
    if (!Array.isArray(item.vetor) || item.vetor.length !== 12) return null;
    const wrap = el("div", {
      class: "atlas-fp",
      role: "img",
      "aria-label": `Impressão digital em doze eixos de ${item.nome}`
    });
    DATA.axes.forEach((axis, index) => {
      const value = Number(item.vetor[index]) || 0;
      const pole = value >= 50 ? axis.a : axis.b;
      const column = el("span", {
        class: "atlas-fp-col " + (value >= 50 ? "is-a" : "is-b"),
        title: `${axis.name}: ${Math.round(Math.max(value, 100 - value))}% ${pole}`
      });
      column.style.setProperty("--h", Math.max(1, (Math.abs(value - 50) / 50) * 14).toFixed(1) + "px");
      column.style.setProperty("--ca", `var(--ax-${axis.id}-a)`);
      column.style.setProperty("--cb", `var(--ax-${axis.id}-b)`);
      wrap.append(column);
    });
    return wrap;
  };

  const cardInitials = (item, config) =>
    el("span", {
      class: ["catalog-card-initials", config.markClass].filter(Boolean).join(" "),
      text: config.mark(item)
    });

  const buildCardMedia = (item, config) => {
    const media = mediaFor(item, state.tab);
    const unverified = isUnverifiedImage(item);
    const thumb = el("span", { class: "catalog-card-thumb" });
    const showImage = Boolean(media && media.path && !unverified);
    if (showImage) {
      thumb.classList.add(`is-${media.kind}`);
      const image = el("img", {
        src: media.path,
        alt: media.alt,
        loading: "lazy",
        decoding: "async"
      });
      image.addEventListener(
        "error",
        () => {
          image.remove();
          thumb.classList.add("is-empty");
          thumb.append(cardInitials(item, config));
        },
        { once: true }
      );
      thumb.append(image);
    } else {
      thumb.classList.add("is-empty");
      thumb.append(cardInitials(item, config));
    }
    return thumb;
  };

  const makeCard = (item, config, featured) => {
    const color = config.colorOf(item);
    const card = el("a", {
      class: "atlas-card catalog-card" + (featured ? " catalog-card-featured" : ""),
      href: "#" + encodeURIComponent(item.id),
      "aria-label": `Abrir ficha de ${item.nome}`
    });
    card.style.setProperty("--fam", color);
    if (featured) card.dataset.featured = "true";

    const meta = el("p", { class: "catalog-card-meta" });
    const kindLabel = typeof config.kindLabel === "function" ? config.kindLabel(item) : null;
    if (kindLabel) meta.append(el("span", { class: "catalog-card-kind", text: kindLabel }), " · ");
    const subtitle = config.subtitle(item);
    if (subtitle) meta.append(subtitle);
    const heading = el("div", { class: "catalog-card-heading" }, el("h3", { text: item.nome }), meta);
    card.append(el("div", { class: "catalog-card-top" }, buildCardMedia(item, config), heading));
    if (isUnverifiedImage(item)) {
      card.append(
        el(
          "span",
          { class: "catalog-card-placeholder" },
          icon("fa-eye-slash"),
          el("span", { class: "catalog-credit-warning", text: "Imagem não exibida: licença não verificada." })
        )
      );
    }
    card.append(el("p", { class: "atlas-card-summary catalog-card-summary", text: config.summary(item) }));

    const foot = el("div", { class: "catalog-card-foot" });
    const fingerprint = buildFingerprint(item);
    if (fingerprint) foot.append(fingerprint);
    const ctaLabel = typeof config.catalogCta === "function" ? config.catalogCta(item) : config.catalogCta;
    foot.append(el("span", { class: "catalog-card-cta" }, el("span", { text: ctaLabel }), icon("fa-arrow-right")));
    card.append(foot);

    card.addEventListener("click", (event) => {
      event.preventDefault();
      openItem(item, state.tab);
    });
    return card;
  };

  const makeCountryCard = (item) => {
    const color = colorFor(item, "paises");
    const card = el("a", {
      class: "atlas-card catalog-card catalog-country-card",
      href: "#" + encodeURIComponent(item.id),
      "aria-label": `Abrir ficha de ${item.nome}`
    });
    card.style.setProperty("--fam", color);
    const media = mediaFor(item, "paises");
    const thumb = el("div", { class: "catalog-country-flag" });
    if (media?.path) {
      const image = el("img", { src: media.path, alt: media.alt, loading: "lazy", decoding: "async" });
      image.addEventListener("error", () => { image.remove(); thumb.textContent = item.sigla || initials(item.nome); }, { once: true });
      thumb.append(image);
    } else {
      thumb.textContent = item.sigla || initials(item.nome);
    }
    const tags = el("div", { class: "catalog-country-tags" }, makeTag(item.tipo === "regime" ? "Regime histórico" : "País atual", color), item.periodo ? makeTag(item.periodo) : null);
    const foot = el("div", { class: "catalog-card-foot" }, buildFingerprint(item), el("span", { class: "catalog-card-cta" }, el("span", { text: "Ver perfil" }), icon("fa-arrow-right")));
    card.append(thumb, tags, el("h3", { text: item.nome }), el("p", { class: "atlas-card-summary catalog-card-summary", text: item.summary || item.resumo || item.description }), foot);
    card.addEventListener("click", (event) => { event.preventDefault(); openItem(item, "paises"); });
    return card;
  };

  const makePersonalityCard = (item) => {
    const color = colorFor(item, "personalidades");
    const card = el("a", {
      class: "atlas-card catalog-card catalog-personality-card",
      href: "#" + encodeURIComponent(item.id),
      "aria-label": `Abrir ficha de ${item.nome}`
    });
    card.style.setProperty("--fam", color);
    const media = mediaFor(item, "personalidades");
    const portrait = el("div", { class: "catalog-personality-portrait" });
    if (media?.path && !isUnverifiedImage(item)) {
      const image = el("img", { src: media.path, alt: media.alt, loading: "lazy", decoding: "async" });
      image.addEventListener("error", () => {
        image.remove();
        portrait.replaceChildren(el("span", { text: initials(item.nome) }));
        portrait.classList.add("is-fallback");
      }, { once: true });
      portrait.append(image);
    } else {
      portrait.classList.add("is-fallback");
      portrait.append(el("span", { text: initials(item.nome) }));
    }
    const tags = el("div", { class: "catalog-country-tags" }, makeTag(item.areaLabel || areaOf(item)?.rotulo || "Personalidade", color), item.periodo ? makeTag(item.periodo) : null);
    const foot = el("div", { class: "catalog-card-foot" }, buildFingerprint(item), el("span", { class: "catalog-card-cta" }, el("span", { text: "Ver perfil" }), icon("fa-arrow-right")));
    card.append(portrait, tags, el("h3", { text: item.nome }), el("p", { class: "atlas-card-summary catalog-card-summary", text: item.summary || item.resumo || item.description }), foot);
    card.addEventListener("click", (event) => { event.preventDefault(); openItem(item, "personalidades"); });
    return card;
  };

  const makePartyCard = (item) => {
    const color = colorFor(item, "partidos");
    const card = el("a", {
      class: "atlas-card catalog-card catalog-party-card",
      href: "#" + encodeURIComponent(item.id),
      "aria-label": `Abrir ficha de ${item.nome}`
    });
    card.style.setProperty("--fam", color);
    const media = mediaFor(item, "partidos");
    const logo = el("div", { class: "catalog-party-logo" });
    if (media?.path && !isUnverifiedImage(item)) {
      const image = el("img", { src: media.path, alt: media.alt, loading: "lazy", decoding: "async" });
      image.addEventListener("error", () => { image.remove(); logo.textContent = item.sigla || initials(item.nome); }, { once: true });
      logo.append(image);
    } else {
      logo.textContent = item.sigla || initials(item.nome);
    }
    const tags = el("div", { class: "catalog-country-tags" }, makeTag(item.category || "Partido", color), item.historico ? makeTag("Histórico") : makeTag("Atual"), item.periodo ? makeTag(item.periodo) : null);
    const foot = el("div", { class: "catalog-card-foot" }, buildFingerprint(item), el("span", { class: "catalog-card-cta" }, el("span", { text: "Ver perfil" }), icon("fa-arrow-right")));
    card.append(logo, tags, el("h3", { text: item.nome }), el("p", { class: "atlas-card-summary catalog-card-summary", text: item.summary || item.resumo || item.description }), foot);
    card.addEventListener("click", (event) => { event.preventDefault(); openItem(item, "partidos"); });
    return card;
  };

  const renderFeatured = () => {
    const section = document.getElementById("catalog-featured");
    const grid = document.getElementById("catalog-featured-grid");
    if (!section || !grid) return;
    if (state.tab === "ideologias" || state.tab === "paises") {
      section.hidden = true;
      return;
    }
    const config = currentConfig();
    const items = (config.featured || [])
      .map((id) => MAPS.byTab[state.tab].get(id))
      .filter(Boolean);
    if (!items.length) {
      section.hidden = true;
      return;
    }
    section.hidden = false;
    grid.replaceChildren(...items.map((item) => {
      if (state.tab === "personalidades") return makePersonalityCard(item);
      if (state.tab === "partidos") return makePartyCard(item);
      return makeCard(item, config, true);
    }));
    const label = section.querySelector("[data-catalog-featured-label]");
    if (label) label.textContent = config.featuredLabel || `Seleção editorial de ${config.plural}`;
    const note = section.querySelector("[data-catalog-featured-note]");
    if (note) {
      const count = ["", "Um recorte", "Dois recortes", "Três recortes", "Quatro recortes", "Cinco recortes", "Seis recortes"][items.length] || `${items.length} recortes`;
      note.textContent = `${count} para começar.`;
    }
  };

  const renderGrid = () => {
    const config = currentConfig();
    const grid = document.getElementById("catalog-generic-grid");
    if (!grid) return;
    const shown = state.filtered.slice(0, state.visible);
    grid.replaceChildren(...shown.map((item) => state.tab === "paises" ? makeCountryCard(item) : state.tab === "personalidades" ? makePersonalityCard(item) : state.tab === "partidos" ? makePartyCard(item) : makeCard(item, config, false)));
    if (shown.length === 0) {
      grid.append(
        el(
          "div",
          { class: "atlas-empty" },
          icon("fa-magnifying-glass"),
          el("strong", { text: "Nenhum item encontrado" }),
          el("p", { text: "Tente outro termo ou remova um dos filtros." })
        )
      );
    }
    const count = document.getElementById("catalog-generic-count");
    if (count) {
      count.textContent = state.filtered.length
        ? `Exibindo ${shown.length} de ${state.filtered.length} ${config.plural}.`
        : "Nenhum resultado encontrado.";
    }
    const filterCount = document.getElementById("catalog-generic-filter-count");
    if (filterCount) {
      const total = config.items.length;
      filterCount.textContent = state.filtered.length === total
        ? `${total} ${config.plural}`
        : `${state.filtered.length} de ${total} ${config.plural}`;
    }
    const loadMore = document.getElementById("catalog-generic-load-more");
    if (loadMore) {
      loadMore.hidden = shown.length >= state.filtered.length;
      loadMore.textContent = "Carregar mais perfis";
    }
    const clear = document.getElementById("catalog-generic-clear");
    if (clear) {
      clear.hidden = !state.query && !Object.values(state.filters).some(Boolean);
    }
  };

  const applyFilters = (reset) => {
    if (reset) state.visible = PAGE_SIZE;
    state.filtered = sortItems(currentConfig().items.filter(matches));
    renderNotice();
    renderGrid();
  };

  const addSection = (body, title, iconName, content) => {
    if (!content) return;
    const section = el("section", { class: "atlas-dialog-section" });
    section.append(el("h3", {}, icon(iconName), el("span", { text: title })));
    section.append(content);
    body.append(section);
  };

  const bulletList = (items) => {
    if (!Array.isArray(items) || items.length === 0) return null;
    return el("ul", { class: "atlas-dialog-list" }, items.filter(Boolean).map((item) => el("li", { text: item })));
  };

  const buildAxes = (item) => {
    if (!Array.isArray(item.vetor) || item.vetor.length !== 12) return null;
    return el("ul", { class: "axis-rows" }, DATA.axes.map((axis) => profileAxisRow(item, axis)));
  };

  // Fichas relacionadas abrem sobre a página atual (ver openItem). O href
  // aponta para a página própria da categoria, para abrir em nova aba.
  const profileHref = (tab, id) =>
    main && tab === state.tab ? buildUrl(state.tab, id, state.scope) : buildUrl(tab, id);

  // Cartões relacionados das fichas (abas Ideologias, Personalidades, Países e
  // Partidos e seções de perfis próximos): miniatura, contexto e proximidade.
  const RELATED_FALLBACK_ICONS = {
    ideologias: "fa-scale-balanced",
    personalidades: "fa-user",
    paises: "fa-flag",
    partidos: "fa-landmark-flag"
  };

  const relatedContext = (target, tab) => {
    if (tab === "ideologias") {
      if (itemKind(target) === "valor") return ["Valor", groupMeta(target.groupId)?.rotulo];
      return ["Ideologia", familyOf(target)?.rotulo];
    }
    if (tab === "personalidades") return [target.areaLabel || areaOf(target)?.rotulo || "Personalidade", target.periodo];
    if (tab === "paises") return [target.tipo === "regime" ? "Regime histórico" : "País", target.tipo === "regime" ? target.periodo : target.regiao];
    if (tab === "partidos") return [target.sigla || "Partido", placeName(target.paisId)];
    return [];
  };

  const relatedThumb = (target, tab) => {
    const media = mediaFor(target, tab);
    const fallback = () =>
      el(
        "span",
        { class: "catalog-related-thumb is-mark", "aria-hidden": "true" },
        tab === "ideologias" ? el("span", { text: initials(target.nome) }) : icon(RELATED_FALLBACK_ICONS[tab] || "fa-circle")
      );
    if (!media?.path || isUnverifiedImage(target)) return fallback();
    const image = el("img", { src: media.path, alt: "", loading: "lazy", decoding: "async" });
    const thumb = el("span", { class: `catalog-related-thumb is-${media.kind}`, "aria-hidden": "true" }, image);
    image.addEventListener("error", () => thumb.replaceWith(fallback()), { once: true });
    return thumb;
  };

  const relatedCard = (tab, target, source) => {
    const score = source && source.id !== target.id ? matchScore(source.vetor, target.vetor) : 0;
    const [kind, detail] = relatedContext(target, tab);
    const link = el(
      "a",
      {
        class: "catalog-related-card",
        href: profileHref(tab, target.id),
        style: { "--related-color": colorFor(target, tab) }
      },
      relatedThumb(target, tab),
      el(
        "span",
        { class: "catalog-related-body" },
        el("small", { class: "catalog-related-kind", text: [kind, detail].filter(Boolean).join(" · ") }),
        el("b", { class: "catalog-related-name", text: target.nome }),
        score
          ? el(
              "span",
              { class: "catalog-related-score" },
              el("span", { class: "catalog-related-meter", "aria-hidden": "true" }, el("span", { style: { "--score": `${score}%` } })),
              el("span", { text: `${score}% de proximidade` })
            )
          : null
      ),
      icon("fa-arrow-right", "catalog-related-go")
    );
    link.addEventListener("click", (event) => {
      event.preventDefault();
      openItem(target, tab);
    });
    return el("li", {}, link);
  };

  const relatedCards = (tab, ids, source) => {
    if (!Array.isArray(ids) || ids.length === 0) return null;
    const cards = [...new Set(ids)]
      .map((id) => MAPS.byTab[tab]?.get(id))
      .filter(Boolean)
      .map((target) => relatedCard(tab, target, source));
    return cards.length ? el("ul", { class: "catalog-related-grid" }, cards) : null;
  };

  const unique = (values) => [...new Set((values || []).filter(Boolean))];

  const buildNearby = (item, tab) => {
    const isValue = itemKind(item) === "valor";
    const items = MAPS.byTab[tab];
    const matchesList = [...items.values()]
      .filter(
        (entry) =>
          entry.id !== item.id &&
          Array.isArray(entry.vetor) &&
          (itemKind(entry) === "valor") === isValue
      )
      .map((entry) => ({ item: entry, score: matchScore(item.vetor, entry.vetor) }))
      .sort((first, second) => second.score - first.score)
      .slice(0, 4);
    return relatedCards(tab, matchesList.map(({ item: entry }) => entry.id), item);
  };

  const dialogMedia = (item, config, tab) => {
    const media = mediaFor(item, tab);
    if (!media || !media.path || isUnverifiedImage(item)) {
      return el("div", { class: "catalog-dialog-media is-empty" }, el("span", { text: config.mark(item) }));
    }
    return el(
      "div",
      { class: `catalog-dialog-media is-${media.kind}` },
      el("img", { src: media.path, alt: media.alt, loading: "eager", decoding: "async" })
    );
  };

  // Mesma régua do resultado do teste (ver /js/axis-row.js).
  const profileAxisRow = (item, axis) => globalThis.AxisRow.create({
    axis,
    tag: "li",
    points: [{ name: item.nome, value: axisValue(item, axis.id) }]
  });

  const profileReference = (item, tab, label) => {
    if (!item) return null;
    const media = mediaFor(item, tab);
    const image = media && media.path && !isUnverifiedImage(item)
      ? el("img", { src: media.path, alt: media.alt, loading: "lazy", decoding: "async" })
      : el("span", { class: "catalog-profile-ref-initials", text: initials(item.nome) });
    const link = el("a", { class: "catalog-profile-reference", href: profileHref(tab, item.id) });
    link.append(
      image,
      el(
        "span",
        {},
        el("small", { text: label }),
        el("b", { text: item.nome }),
        el("em", { text: [item.papel || item.role || item.periodo, item.regiao].filter(Boolean).join(" · ") })
      )
    );
    link.addEventListener("click", (event) => {
      event.preventDefault();
      openItem(item, tab);
    });
    return link;
  };

  const buildProfileView = (item) => {
    const config = TABS.ideologias;
    const color = config.colorOf(item);
    const family = familyOf(item);
    const figures = referenceFiguresFor(item);
    const places = referencePlacesFor(item);
    const shell = el("div", { class: "atlas-dialog-shell catalog-profile-shell", style: { "--profile-color": color } });
    const close = el("button", { class: "atlas-dialog-close catalog-profile-close", type: "button", "aria-label": "Fechar ficha" }, icon("fa-xmark"));
    close.addEventListener("click", () => closeDialog());
    const back = el("button", { class: "catalog-profile-back", type: "button" }, icon("fa-arrow-left"), el("span", { text: "Voltar ao catálogo" }));
    back.addEventListener("click", () => closeDialog());
    const hero = el(
      "section",
      { class: "catalog-profile-hero" },
      el(
        "div",
        { class: "catalog-profile-hero-copy" },
        el("div", { class: "catalog-profile-tags" }, makeTag(family?.rotulo || item.categoria, color), makeTag("Ideologia")),
        el("h1", { id: "catalog-dialog-title", text: item.nome }),
        el("p", { class: "catalog-profile-lead", text: item.descriptionText || item.longDescription || item.description || item.resumo }),
        compareProfileAction(item)
      ),
      el(
        "aside",
        { class: "catalog-profile-references" },
        profileReference(figures[0], "personalidades", "Personalidade de referência"),
        profileReference(places[0], "paises", "País de referência")
      )
    );
    const phrase = item.phrase
      ? el("figure", { class: "catalog-profile-phrase" }, el("span", { class: "catalog-profile-quote", text: "“" }), el("div", {}, el("span", { class: "eyebrow", text: "Em uma frase" }), el("blockquote", { text: item.phrase }), el("figcaption", {}, "É assim que alguém do ", el("b", { text: item.nome }), " resumiria a sociedade que quer.")))
      : null;
    const tabs = el("div", { class: "catalog-profile-tabs", role: "tablist", "aria-label": "Seções da ideologia" });
    ["Eixos", "Personalidades", "Países", "Ideologias"].forEach((label, index) => {
      const tab = el("button", { type: "button", role: "tab", "aria-selected": String(index === 0), text: label });
      tab.addEventListener("click", () => {
        tabs.querySelectorAll("button").forEach((button) => button.setAttribute("aria-selected", String(button === tab)));
        const panelId = normalize(label);
        shell.querySelectorAll(".catalog-profile-tab-panel").forEach((panel) => { panel.hidden = panel.dataset.panel !== panelId; });
      });
      tabs.append(tab);
    });
    const axesPanel = el("section", { class: "catalog-profile-tab-panel", "data-panel": "eixos" }, el("span", { class: "eyebrow", text: "Eixos políticos" }), el("h2", { text: "Perfil nos 12 eixos" }), el("ul", { class: "axis-rows catalog-profile-axis-list" }, DATA.axes.map((axis) => profileAxisRow(item, axis))));
    const figureIds = figures.map((figure) => figure.id);
    const placeIds = places.map((place) => place.id);
    const peoplePanel = el("section", { class: "catalog-profile-tab-panel", "data-panel": "personalidades", hidden: true }, el("h2", { text: "Personalidades" }), relatedCards("personalidades", figureIds, item) || el("p", { class: "catalog-profile-muted", text: "Nenhuma personalidade de referência foi encontrada." }));
    const placesPanel = el("section", { class: "catalog-profile-tab-panel", "data-panel": "paises", hidden: true }, el("h2", { text: "Países" }), relatedCards("paises", placeIds, item) || el("p", { class: "catalog-profile-muted", text: "Nenhum país de referência foi encontrado." }));
    const ideologyPanel = el("section", { class: "catalog-profile-tab-panel", "data-panel": "ideologias", hidden: true }, el("h2", { text: "Ideologias relacionadas" }), buildNearby(item, "ideologias") || el("p", { class: "catalog-profile-muted", text: "Nenhuma ideologia próxima disponível." }));
    const distinctions = el("section", { class: "catalog-profile-distinction" }, el("h2", { text: "O que distingue esta ideologia" }), el("div", { class: "catalog-profile-distinction-grid" }, el("article", {}, el("span", { class: "catalog-profile-badge", text: "Posições mais fortes" }), el("h3", { text: DATA.axes.slice().sort((a, b) => (Math.max(...[axisValue(item, b.id) || 50, 100 - (axisValue(item, b.id) || 50)]) - 50) - (Math.max(...[axisValue(item, a.id) || 50, 100 - (axisValue(item, a.id) || 50)]) - 50))[0]?.name || "Perfil" }), el("p", { text: "Os eixos mais distantes do centro mostram onde esta corrente assume posições mais definidas." })), el("article", {}, el("span", { class: "catalog-profile-badge is-neutral", text: "Leitura do perfil" }), el("h3", { text: family?.rotulo || "Ideologia" }), el("p", { text: item.ideia || item.resumo || "Uma síntese editorial do perfil político." }))));
    const cta = el("section", { class: "catalog-profile-cta" }, el("div", {}, el("span", { class: "eyebrow", text: "Teste político" }), el("h2", { text: "E você, onde está no espectro?" }), el("p", { text: `Responda ao quiz e veja sua compatibilidade com ${item.nome} e outras ideologias nos 12 eixos.` })), el("a", { class: "atlas-button", href: "/teste-politico" }, el("span", { text: "Fazer o teste" }), icon("fa-arrow-right")));
    shell.append(el("div", { class: "catalog-profile-sticky-head" }, back, close), hero, el("div", { class: "atlas-dialog-body catalog-profile-content" }, phrase, tabs, axesPanel, peoplePanel, placesPanel, ideologyPanel, distinctions, cta));
    return shell;
  };

  const buildCountryProfileView = (item) => {
    const config = TABS.paises;
    const color = config.colorOf(item);
    const relatedIdeologies = (item.ideologias || []).map((id) => MAPS.ideologies.get(id)).filter(Boolean);
    const nearestIdeologies = relatedIdeologies.length ? relatedIdeologies : nearestByVector(item, DATA.profiles.ideologies).slice(0, 3);
    const nearestFigures = nearestByVector(item, MAPS.figureList).slice(0, 1);
    const nearbyCountries = nearestByVector(item, MAPS.placeList.filter((entry) => entry.id !== item.id)).slice(0, 6);
    const shell = el("div", { class: "atlas-dialog-shell catalog-profile-shell", style: { "--profile-color": color } });
    const close = el("button", { class: "atlas-dialog-close catalog-profile-close", type: "button", "aria-label": "Fechar ficha" }, icon("fa-xmark"));
    close.addEventListener("click", () => closeDialog());
    const back = el("button", { class: "catalog-profile-back", type: "button" }, icon("fa-arrow-left"), el("span", { text: "Voltar ao catálogo" }));
    back.addEventListener("click", () => closeDialog());
    const media = mediaFor(item, "paises");
    const image = media?.path ? el("img", { src: media.path, alt: media.alt, loading: "lazy", decoding: "async" }) : el("span", { class: "catalog-profile-ref-initials", text: item.sigla || initials(item.nome) });
    const hero = el("section", { class: "catalog-profile-hero catalog-country-profile-hero" },
      el("div", { class: "catalog-profile-hero-copy" },
        el("div", { class: "catalog-profile-tags" }, makeTag(item.tipo === "regime" ? "Regime histórico" : "País atual", color), item.periodo ? makeTag(item.periodo) : null),
        el("h1", { id: "catalog-dialog-title", text: item.nome }),
        el("p", { class: "catalog-profile-lead", text: item.description || item.longDescription || item.resumo }),
        el("div", { class: "catalog-country-kpis" }, el("span", {}, el("b", { text: item.regiao || "—" }), el("small", { text: "região" })), el("span", {}, el("b", { text: item.categoria || "—" }), el("small", { text: "configuração" }))),
        compareProfileAction(item)
      ),
      el("aside", { class: "catalog-country-profile-media" }, image)
    );
    const tabs = el("div", { class: "catalog-profile-tabs", role: "tablist", "aria-label": "Seções do país ou regime" });
    ["Eixos", "Ideologias", "Personalidades", "Países"].forEach((label, index) => {
      const tab = el("button", { type: "button", role: "tab", "aria-selected": String(index === 0), text: label });
      tab.addEventListener("click", () => {
        const panelId = normalize(label);
        tabs.querySelectorAll("button").forEach((button) => button.setAttribute("aria-selected", String(button === tab)));
        shell.querySelectorAll(".catalog-profile-tab-panel").forEach((panel) => { panel.hidden = panel.dataset.panel !== panelId; });
      });
      tabs.append(tab);
    });
    const axesPanel = el("section", { class: "catalog-profile-tab-panel", "data-panel": "eixos" }, el("span", { class: "eyebrow", text: "Eixos políticos" }), el("h2", { text: "Perfil nos 12 eixos" }), el("ul", { class: "axis-rows catalog-profile-axis-list" }, DATA.axes.map((axis) => profileAxisRow(item, axis))));
    const ideologyPanel = el("section", { class: "catalog-profile-tab-panel", "data-panel": "ideologias", hidden: true }, el("h2", { text: "Proximidade ideológica" }), relatedCards("ideologias", nearestIdeologies.map((entry) => entry.id), item) || el("p", { class: "catalog-profile-muted", text: "Nenhuma ideologia relacionada foi encontrada." }));
    const peoplePanel = el("section", { class: "catalog-profile-tab-panel", "data-panel": "personalidades", hidden: true }, el("h2", { text: "Personalidade mais próxima" }), relatedCards("personalidades", nearestFigures.map((entry) => entry.id), item) || el("p", { class: "catalog-profile-muted", text: "Nenhuma personalidade próxima foi encontrada." }));
    const countryPanel = el("section", { class: "catalog-profile-tab-panel", "data-panel": "paises", hidden: true }, el("h2", { text: item.tipo === "regime" ? "Regimes e países parecidos" : "Países parecidos" }), relatedCards("paises", nearbyCountries.map((entry) => entry.id), item) || el("p", { class: "catalog-profile-muted", text: "Nenhum perfil parecido foi encontrado." }));
    const distinction = el("section", { class: "catalog-profile-distinction" }, el("h2", { text: `O que distingue ${item.nome}` }), el("div", { class: "catalog-profile-distinction-grid" }, el("article", {}, el("span", { class: "catalog-profile-badge", text: "Configuração política" }), el("h3", { text: item.categoria || item.tipo }), el("p", { text: item.resumo || item.description })), el("article", {}, el("span", { class: "catalog-profile-badge is-neutral", text: "Leitura territorial" }), el("h3", { text: item.regiao || "Perfil nacional" }), el("p", { text: item.periodo || "Perfil contemporâneo" }))));
    const cta = el("section", { class: "catalog-profile-cta" }, el("div", {}, el("span", { class: "eyebrow", text: "Teste político" }), el("h2", { text: "Você viveria bem aqui?" }), el("p", { text: `Responda ao quiz e veja sua compatibilidade com ${item.nome} e outros países e regimes.` })), el("a", { class: "atlas-button", href: "/teste-politico" }, el("span", { text: "Fazer o teste" }), icon("fa-arrow-right")));
    shell.append(el("div", { class: "catalog-profile-sticky-head" }, back, close), hero, el("div", { class: "atlas-dialog-body catalog-profile-content" }, tabs, axesPanel, ideologyPanel, peoplePanel, countryPanel, distinction, cta));
    return shell;
  };

  const buildPersonalityProfileView = (item) => {
    const config = TABS.personalidades;
    const color = config.colorOf(item);
    const ideology = item.ideologia ? MAPS.ideologies.get(item.ideologia) : null;
    const ideologies = ideology ? [ideology] : nearestByVectorAbove(item, DATA.profiles.ideologies, 68, 3);
    const countries = nearestByVectorAbove(item, MAPS.placeList, RELATED_PROFILE_THRESHOLD, 1);
    const people = nearestByVectorAbove(item, MAPS.figureList.filter((entry) => entry.id !== item.id), RELATED_PROFILE_THRESHOLD, 6);
    const shell = el("div", { class: "atlas-dialog-shell catalog-profile-shell", style: { "--profile-color": color } });
    const close = el("button", { class: "atlas-dialog-close catalog-profile-close", type: "button", "aria-label": "Fechar ficha" }, icon("fa-xmark"));
    close.addEventListener("click", () => closeDialog());
    const back = el("button", { class: "catalog-profile-back", type: "button" }, icon("fa-arrow-left"), el("span", { text: "Voltar ao catálogo" }));
    back.addEventListener("click", () => closeDialog());
    const media = mediaFor(item, "personalidades");
    const portrait = media?.path && !isUnverifiedImage(item)
      ? el("img", { src: media.path, alt: media.alt, loading: "lazy", decoding: "async" })
      : el("span", { class: "catalog-profile-ref-initials", text: initials(item.nome) });
    if (portrait.tagName === "IMG") portrait.addEventListener("error", () => {
      portrait.replaceWith(el("span", { class: "catalog-profile-ref-initials is-fallback", text: initials(item.nome) }));
    }, { once: true });
    const hero = el("section", { class: "catalog-profile-hero catalog-personality-profile-hero" },
      el("div", { class: "catalog-profile-hero-copy" },
        el("div", { class: "catalog-profile-tags" }, makeTag(item.areaLabel || areaOf(item)?.rotulo || "Personalidade", color), item.periodo ? makeTag(item.periodo) : null),
        el("h1", { id: "catalog-dialog-title", text: item.nome }),
        el("p", { class: "catalog-profile-lead", text: item.description || item.longDescription || item.resumo }),
        el("div", { class: "catalog-country-kpis" }, el("span", {}, el("b", { text: item.papel || item.role || "—" }), el("small", { text: "papel" })), el("span", {}, el("b", { text: item.periodo || "—" }), el("small", { text: "período" }))),
        compareProfileAction(item)
      ),
      el("aside", { class: "catalog-personality-profile-media" }, portrait)
    );
    const labels = ["Eixos", "Ideologias", "Personalidades", "Países"];
    const panelId = (name) => `personality-${item.id}-panel-${name}`;
    const tabId = (name) => `personality-${item.id}-tab-${name}`;
    const tabs = el("div", { class: "catalog-profile-tabs", role: "tablist", "aria-label": "Seções da personalidade" });
    const panels = [];
    const definitions = [
      { name: "eixos", content: [el("span", { class: "eyebrow", text: "Eixos políticos" }), el("h2", { text: "Perfil nos 12 eixos" }), el("ul", { class: "axis-rows catalog-profile-axis-list" }, DATA.axes.map((axis) => profileAxisRow(item, axis)))] },
      { name: "ideologias", content: [el("h2", { text: "Ideologias mais próximas" }), relatedCards("ideologias", ideologies.map((entry) => entry.id), item) || el("p", { class: "catalog-profile-muted", text: "Nenhuma ideologia com proximidade suficiente foi encontrada." })] },
      { name: "personalidades", content: [el("h2", { text: "Personalidades mais próximas" }), relatedCards("personalidades", people.map((entry) => entry.id), item) || el("p", { class: "catalog-profile-muted", text: "Nenhuma personalidade com proximidade suficiente foi encontrada." })] },
      { name: "paises", content: [el("h2", { text: "Países mais próximos" }), relatedCards("paises", countries.map((entry) => entry.id), item) || el("p", { class: "catalog-profile-muted", text: "Nenhum país com proximidade suficiente foi encontrado." })] }
    ];
    definitions.forEach((definition, index) => {
      const name = definition.name;
      const tab = el("button", { id: tabId(name), type: "button", role: "tab", "aria-selected": String(index === 0), "aria-controls": panelId(name), tabindex: index === 0 ? "0" : "-1", text: labels[index] });
      const panel = el("section", { id: panelId(name), class: "catalog-profile-tab-panel", role: "tabpanel", "aria-labelledby": tabId(name), tabindex: "0", "data-panel": name, hidden: index !== 0 }, definition.content);
      tab.addEventListener("click", () => {
        tabs.querySelectorAll('[role="tab"]').forEach((button) => {
          const selected = button === tab;
          button.setAttribute("aria-selected", String(selected));
          button.tabIndex = selected ? 0 : -1;
        });
        panels.forEach((entry) => { entry.hidden = entry !== panel; });
      });
      tab.addEventListener("keydown", (event) => {
        if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const nodes = [...tabs.querySelectorAll('[role="tab"]')];
        const current = nodes.indexOf(tab);
        const next = event.key === "Home" ? 0 : event.key === "End" ? nodes.length - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + nodes.length) % nodes.length;
        nodes[next].focus();
        nodes[next].click();
      });
      tabs.append(tab);
      panels.push(panel);
    });
    const distinction = el("section", { class: "catalog-profile-distinction" }, el("h2", { text: `O que distingue ${item.nome}` }), el("div", { class: "catalog-profile-distinction-grid" }, el("article", {}, el("span", { class: "catalog-profile-badge", text: "Área de atuação" }), el("h3", { text: item.areaLabel || areaOf(item)?.rotulo || "Política" }), el("p", { text: item.resumo || item.description }))));
    const cta = el("section", { class: "catalog-profile-cta" }, el("div", {}, el("span", { class: "eyebrow", text: "Teste político" }), el("h2", { text: "E você, com quem se parece?" }), el("p", { text: `Responda ao quiz e veja sua compatibilidade com ${item.nome}, ideologias e países nos 12 eixos.` })), el("a", { class: "atlas-button", href: "/teste-politico" }, el("span", { text: "Fazer o teste" }), icon("fa-arrow-right")));
    const body = el("div", { class: "atlas-dialog-body catalog-profile-content" }, tabs, panels, distinction, cta);
    shell.append(el("div", { class: "catalog-profile-sticky-head" }, back, close), hero, body);
    return shell;
  };

  const buildPartyProfileView = (item) => {
    const config = TABS.partidos;
    const color = config.colorOf(item);
    const ideology = item.ideologia ? MAPS.ideologies.get(item.ideologia) : null;
    const ideologies = ideology ? [ideology, ...nearestByVector(item, DATA.profiles.ideologies).filter((entry) => entry.id !== ideology.id)] : nearestByVector(item, DATA.profiles.ideologies);
    const people = nearestByVector(item, MAPS.figureList).slice(0, 6);
    const parties = nearestByVector(item, MAPS.partyList.filter((entry) => entry.id !== item.id)).slice(0, 6);
    const shell = el("div", { class: "atlas-dialog-shell catalog-profile-shell", style: { "--profile-color": color } });
    const close = el("button", { class: "atlas-dialog-close catalog-profile-close", type: "button", "aria-label": "Fechar ficha" }, icon("fa-xmark"));
    close.addEventListener("click", () => closeDialog());
    const back = el("button", { class: "catalog-profile-back", type: "button" }, icon("fa-arrow-left"), el("span", { text: "Voltar ao catálogo" }));
    back.addEventListener("click", () => closeDialog());
    const media = mediaFor(item, "partidos");
    const logo = media?.path && !isUnverifiedImage(item) ? el("img", { src: media.path, alt: media.alt, loading: "lazy", decoding: "async" }) : el("span", { class: "catalog-profile-ref-initials", text: item.sigla || initials(item.nome) });
    const hero = el("section", { class: "catalog-profile-hero catalog-party-profile-hero" },
      el("div", { class: "catalog-profile-hero-copy" },
        el("div", { class: "catalog-profile-tags" }, makeTag(item.category || "Partido", color), makeTag(item.historico ? "Histórico" : "Atual"), item.periodo ? makeTag(item.periodo) : null),
        el("h1", { id: "catalog-dialog-title", text: item.nome }),
        el("p", { class: "catalog-profile-lead", text: item.description || item.longDescription || item.resumo }),
        el("div", { class: "catalog-country-kpis" }, el("span", {}, el("b", { text: placeName(item.paisId) || "—" }), el("small", { text: "país" })), el("span", {}, el("b", { text: item.orientacao || "—" }), el("small", { text: "orientação" }))),
        compareProfileAction(item)
      ),
      el("aside", { class: "catalog-party-profile-media" }, logo)
    );
    const tabs = el("div", { class: "catalog-profile-tabs", role: "tablist", "aria-label": "Seções do partido ou organização" });
    ["Eixos", "Ideologias", "Personalidades", "Partidos"].forEach((label, index) => {
      const tab = el("button", { type: "button", role: "tab", "aria-selected": String(index === 0), text: label });
      tab.addEventListener("click", () => {
        const panelId = normalize(label);
        tabs.querySelectorAll("button").forEach((button) => button.setAttribute("aria-selected", String(button === tab)));
        shell.querySelectorAll(".catalog-profile-tab-panel").forEach((panel) => { panel.hidden = panel.dataset.panel !== panelId; });
      });
      tabs.append(tab);
    });
    const axesPanel = el("section", { class: "catalog-profile-tab-panel", "data-panel": "eixos" }, el("span", { class: "eyebrow", text: "Eixos políticos" }), el("h2", { text: "Perfil nos 12 eixos" }), el("ul", { class: "axis-rows catalog-profile-axis-list" }, DATA.axes.map((axis) => profileAxisRow(item, axis))));
    const ideologyPanel = el("section", { class: "catalog-profile-tab-panel", "data-panel": "ideologias", hidden: true }, el("h2", { text: "Ideologias mais próximas" }), relatedCards("ideologias", ideologies.slice(0, 3).map((entry) => entry.id), item) || el("p", { class: "catalog-profile-muted", text: "Nenhuma ideologia próxima foi encontrada." }));
    const peoplePanel = el("section", { class: "catalog-profile-tab-panel", "data-panel": "personalidades", hidden: true }, el("h2", { text: "Personalidades mais próximas" }), relatedCards("personalidades", people.map((entry) => entry.id), item) || el("p", { class: "catalog-profile-muted", text: "Nenhuma personalidade próxima foi encontrada." }));
    const partyPanel = el("section", { class: "catalog-profile-tab-panel", "data-panel": "partidos", hidden: true }, el("h2", { text: "Partidos e organizações parecidos" }), relatedCards("partidos", parties.map((entry) => entry.id), item) || el("p", { class: "catalog-profile-muted", text: "Nenhum perfil parecido foi encontrado." }));
    const distinction = el("section", { class: "catalog-profile-distinction" }, el("h2", { text: `O que distingue ${item.nome}` }), el("div", { class: "catalog-profile-distinction-grid" }, el("article", {}, el("span", { class: "catalog-profile-badge", text: "Trajetória" }), el("h3", { text: item.orientacao || item.category || "Organização política" }), el("p", { text: (item.marcos || []).join(" ") || item.resumo || item.description }))));
    const cta = el("section", { class: "catalog-profile-cta" }, el("div", {}, el("span", { class: "eyebrow", text: "Teste político" }), el("h2", { text: "Você se identifica com este perfil?" }), el("p", { text: `Responda ao quiz e veja sua compatibilidade com ${item.nome} e outros partidos nos 12 eixos.` })), el("a", { class: "atlas-button", href: "/teste-politico" }, el("span", { text: "Fazer o teste" }), icon("fa-arrow-right")));
    shell.append(el("div", { class: "catalog-profile-sticky-head" }, back, close), hero, el("div", { class: "atlas-dialog-body catalog-profile-content" }, tabs, axesPanel, ideologyPanel, peoplePanel, partyPanel, distinction, cta));
    return shell;
  };

  const renderDialog = (item, tab) => {
    const dialog = document.getElementById("catalog-dialog");
    if (!dialog) return;
    const config = TABS[tab];
    if (itemKind(item) === "ideologia" && tab === "ideologias") {
      dialog.classList.add("catalog-profile-dialog");
      dialog.style.setProperty("--fam", config.colorOf(item));
      dialog.replaceChildren(buildProfileView(item));
      return;
    }
    if (tab === "paises") {
      dialog.classList.add("catalog-profile-dialog");
      dialog.style.setProperty("--fam", config.colorOf(item));
      dialog.replaceChildren(buildCountryProfileView(item));
      return;
    }
    if (tab === "personalidades") {
      dialog.classList.add("catalog-profile-dialog");
      dialog.style.setProperty("--fam", config.colorOf(item));
      dialog.replaceChildren(buildPersonalityProfileView(item));
      return;
    }
    if (tab === "partidos") {
      dialog.classList.add("catalog-profile-dialog");
      dialog.style.setProperty("--fam", config.colorOf(item));
      dialog.replaceChildren(buildPartyProfileView(item));
      return;
    }
    dialog.classList.remove("catalog-profile-dialog");
    const color = config.colorOf(item);
    dialog.style.setProperty("--fam", color);

    const tags = el(
      "div",
      { class: "atlas-card-tags" },
      (config.tags(item) || []).filter(Boolean).map((tag, index) => makeTag(tag, index === 0 ? color : null))
    );
    const title = el("h2", { id: "catalog-dialog-title", text: item.nome });
    const subtitleParts = [config.subtitle(item), item.periodo].filter(Boolean);
    const close = el("button", { class: "atlas-dialog-close", type: "button", "aria-label": "Fechar ficha" }, icon("fa-xmark"));
    close.addEventListener("click", () => closeDialog());
    const head = el(
      "div",
      { class: "atlas-dialog-head" },
      dialogMedia(item, config, tab),
      el("div", { class: "atlas-dialog-title" }, tags, title, el("p", { text: subtitleParts.join(" · ") }), compareProfileAction(item)),
      close
    );

    const body = el("div", { class: "atlas-dialog-body" });
    body.append(el("p", { class: "atlas-dialog-summary", text: config.summary(item) }));
    const description = config.descriptionText(item);
    if (description && normalize(description) !== normalize(config.summary(item))) {
      body.append(el("p", { class: "catalog-dialog-description", text: description }));
    }

    if (itemKind(item) === "valor") {
      addSection(body, "Grupo", "fa-layer-group", el("p", { class: "atlas-dialog-summary", text: item.group }));
      const known = (item.knownAxes || []).length;
      if (known < 12) {
        addSection(
          body,
          "Perfil parcial",
          "fa-circle-half-stroke",
          el("p", {
            class: "atlas-dialog-summary",
            text: `Este conceito tem posição definida em ${known} de 12 eixos. Nos demais, a ficha mostra "Sem posição definida" em vez de presumir um polo.`
          })
        );
      }
    } else if (tab === "ideologias") {
      addSection(body, "Tensões internas", "fa-scale-unbalanced", bulletList(item.tensoes));
      addSection(
        body,
        "Pensadores e referências",
        "fa-user-pen",
        relatedCards(
          "personalidades",
          unique([...(item.pensadores || []), ...(MAPS.ideologyFigures.get(item.id) || [])]),
          item
        )
      );
      addSection(
        body,
        "Partidos associados",
        "fa-flag",
        relatedCards("partidos", unique([...(item.partidos || []), ...(MAPS.ideologyParties.get(item.id) || [])]), item)
      );
      addSection(body, "Países onde aparece", "fa-earth-americas", relatedCards("paises", MAPS.ideologyPlaces.get(item.id), item));
      addSection(
        body,
        "Para ler",
        "fa-book-open",
        item.livros?.length
          ? el(
              "ul",
              { class: "atlas-dialog-list" },
              item.livros.map((id) =>
                el("li", {}, el("a", { href: `/livros#${encodeURIComponent(id)}`, text: bookName(id) || id }))
              )
            )
          : null
      );
    } else if (tab === "personalidades") {
      addSection(body, "Corrente associada", "fa-scale-balanced", relatedCards("ideologias", [item.ideologia], item));
      addSection(
        body,
        "Obras no catálogo",
        "fa-book-open",
        item.obras?.length
          ? el(
              "ul",
              { class: "atlas-dialog-list" },
              item.obras.map((id) =>
                el("li", {}, el("a", { href: `/livros#${encodeURIComponent(id)}`, text: bookName(id) || id }))
              )
            )
          : null
      );
      addSection(body, "Onde se posiciona", "fa-compass", bulletList(item.marcas));
    } else if (tab === "paises") {
      addSection(body, "Como se organiza", "fa-landmark", bulletList(item.caracteristicas));
      addSection(body, "Correntes associadas", "fa-scale-balanced", relatedCards("ideologias", item.ideologias, item));
      addSection(
        body,
        "Partidos no catálogo",
        "fa-flag",
        relatedCards("partidos", unique([...(item.partidos || []), ...(MAPS.countryParties.get(item.id) || [])]), item)
      );
    } else if (tab === "partidos") {
      addSection(body, "Trajetória e posições", "fa-timeline", bulletList(item.marcos));
      addSection(body, "Corrente associada", "fa-scale-balanced", relatedCards("ideologias", [item.ideologia], item));
      addSection(body, "País de origem", "fa-earth-americas", relatedCards("paises", [item.paisId], item));
    }

    addSection(body, "Retrato em 12 eixos", "fa-chart-simple", buildAxes(item));
    addSection(body, "Perfis próximos", "fa-diagram-project", buildNearby(item, tab));

    const footer = el(
      "div",
      { class: "atlas-dialog-footer" },
      el("p", {
        text: "Os vetores são leituras editoriais aproximadas, não resultados de questionário nem classificações definitivas."
      })
    );
    if (item.source) {
      footer.append(
        el(
          "a",
          { class: "atlas-readmore", href: item.source, target: "_blank", rel: "noopener noreferrer" },
          el("span", { text: "Consultar referência" }),
          icon("fa-arrow-up-right-from-square")
        )
      );
    }
    body.append(footer);
    dialog.replaceChildren(el("div", { class: "atlas-dialog-shell" }, head, body));
  };

  // Os textos da ficha vêm do arquivo da seção do perfil. Perfis do core já
  // recebem os campos ao carregar; os valores do catálogo de ideias são
  // cópias (com id prefixado) e recebem aqui.
  let pendingOpen = 0;
  const applyItemDetails = (item) => {
    if (!item.valueId) return;
    const details = globalThis.CatalogData.detailsFor("values", item.valueId);
    if (details) Object.assign(item, details);
  };

  // A ficha (de qualquer categoria) abre sobre a página atual sem trocar o
  // catálogo de fundo: cada página continua dona da sua própria listagem.
  const openItem = (item, tab = state.tab, options) => {
    const dialog = document.getElementById("catalog-dialog");
    if (!item || !dialog) return false;
    const dialogTab = TABS[tab] ? tab : state.tab;
    const request = ++pendingOpen;
    if (!globalThis.CatalogData.isLoaded(dialogTab)) {
      const reopen = () => {
        if (request === pendingOpen) openItem(item, tab, options);
      };
      globalThis.CatalogData.loadDetails(dialogTab).then(reopen, (error) => {
        console.error(error);
        // Sem os textos, a ficha ainda mostra nome, eixos e relações.
        if (request === pendingOpen) showItem(item, dialogTab, options);
      });
      return true;
    }
    applyItemDetails(item);
    return showItem(item, dialogTab, options);
  };

  const showItem = (item, dialogTab, options) => {
    const dialog = document.getElementById("catalog-dialog");
    if (!dialog.open) lastFocus = document.activeElement;
    renderDialog(item, dialogTab);
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    document.documentElement.classList.add("catalog-modal-open");
    if (main && (!options || options.updateUrl !== false)) {
      window.history.replaceState(null, "", buildUrl(state.tab, item.id, state.scope));
      notifyCatalogChange();
    }
    dialog.querySelector(".atlas-dialog-close")?.focus({ preventScroll: true });
    return true;
  };

  const closeDialog = (options) => {
    // Uma ficha ainda esperando os textos não deve abrir depois de fechada.
    pendingOpen += 1;
    const dialog = document.getElementById("catalog-dialog");
    if (!dialog || !dialog.open) return;
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
    document.documentElement.classList.remove("catalog-modal-open");
    if (main && (!options || options.clearHash !== false)) {
      window.history.replaceState(null, "", buildUrl(state.tab, null, state.scope));
      notifyCatalogChange();
    }
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  };

  const findItemByHash = (id) => {
    const ownItems = MAPS.byTab[state.tab];
    if (ownItems?.has(id)) return { tab: state.tab, item: ownItems.get(id) };
    for (const [tab, items] of Object.entries(MAPS.byTab)) {
      if (items.has(id)) return { tab, item: items.get(id) };
    }
    const legacyValue = MAPS.byTab.ideologias.get(`${VALUE_ID_PREFIX}${id}`);
    if (legacyValue) return { tab: "ideologias", item: legacyValue };
    return null;
  };

  const handleLocation = () => {
    const loc = locationState();
    if (loc.tab === "ideologias" && loc.scope !== state.scope) {
      state.scope = loc.scope;
      refreshScopeControls();
      applyIdeaFilters();
    }
    const id = hashId();
    if (!id) {
      closeDialog({ clearHash: false });
      notifyCatalogChange();
      return;
    }
    const found = findItemByHash(id);
    if (found) openItem(found.item, found.tab, { updateUrl: false });
    notifyCatalogChange();
  };

  const renderAll = () => {
    renderHero();
    if (state.tab === "ideologias") {
      renderChips();
      applyIdeaFilters();
    } else {
      renderNotice();
      const genericSearch = document.getElementById("catalog-generic-search");
      if (genericSearch) {
        genericSearch.placeholder = currentConfig().searchPlaceholder || "Buscar no catálogo...";
        genericSearch.setAttribute("aria-label", `Buscar ${currentConfig().plural}`);
      }
      renderFilters();
      renderFeatured();
      applyFilters(true);
    }
  };

  const updateStickyOffset = () => {
    const header = document.querySelector(".site-header");
    const catalogMain = document.getElementById("catalog-main");
    if (!catalogMain) return;
    const position = header ? window.getComputedStyle(header).position : "static";
    const offset =
      header && (position === "sticky" || position === "fixed")
        ? Math.round(header.getBoundingClientRect().height)
        : 0;
    catalogMain.style.setProperty("--catalog-sticky-top", `${offset}px`);
  };

  const handleKeydown = (event) => {
    const dialog = document.getElementById("catalog-dialog");
    if (dialog?.open) return;
    if (event.key === "Escape") {
      return;
    }
    if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
    const active = document.activeElement;
    if (active && (/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) || active.isContentEditable)) return;
    const target =
      state.tab === "ideologias"
        ? document.getElementById("catalog-search")
        : document.getElementById("catalog-generic-search");
    if (target) {
      event.preventDefault();
      target.focus();
    }
  };

  const init = async () => {
    // O menu "Ordenar" responde desde a abertura, mesmo com os dados a caminho.
    if (main) renderSort();
    // Os filtros começam fechados; quem os abrir durante o carregamento os mantém abertos.
    document.querySelectorAll("#catalog-generic-filter-accordion, #catalog-filter-accordion").forEach((accordion) => {
      accordion.open = false;
    });
    try {
      // O core traz todos os perfis (nome, vetor, imagem); os textos chegam por
      // seção. A página baixa já os da própria seção, usados nos cards e na
      // busca; os das outras, quando uma ficha delas é aberta.
      DATA = main
        ? await globalThis.CatalogData.loadDetails(PAGE_TAB)
        : await globalThis.CatalogData.loadCore();
      if (!DATA.profiles || !Array.isArray(DATA.axes) || DATA.axes.length !== 12) {
        throw new Error("Base do catálogo inválida");
      }
      AXIS_INDEX = new Map(DATA.axes.map((axis, index) => [axis.id, index]));
      const ideaItems = buildIdeaItems(DATA);
      MAPS = buildMaps(DATA, ideaItems);
      TABS = buildTabs(ideaItems);

      // Reuse the catalog ficha on pages that do not render a catalog grid.
      globalThis.CatalogProfileDialog = {
        open: ({ tab, id }) => {
          const target = MAPS.byTab[tab]?.get(id);
          if (!target || !profileDialog) return false;
          return openItem(target, tab, { updateUrl: false });
        }
      };
      document.addEventListener("click", (event) => {
        // Links with their own handler (e.g. result cards opening "Sobre") keep it.
        if (event.defaultPrevented) return;
        const link = event.target.closest?.("a[href]");
        if (!link || link.target === "_blank") return;
        let url;
        try {
          url = new URL(link.href, window.location.origin);
        } catch {
          return;
        }
        if (url.origin !== window.location.origin) return;
        const tab = tabFromCatalogUrl(url);
        if (!tab || !url.hash) return;
        let id;
        try {
          id = decodeURIComponent(url.hash.slice(1));
        } catch {
          return;
        }
        if (tab === "ideologias" && url.searchParams.get("catalogo") === "valores") {
          id = `${VALUE_ID_PREFIX}${id.replace(/^valor-/, "")}`;
        }
        if (!MAPS.byTab[tab]?.has(id)) return;
        event.preventDefault();
        globalThis.CatalogProfileDialog.open({ tab, id });
      });
      document.addEventListener("catalog-profile-open", (event) => {
        globalThis.CatalogProfileDialog.open(event.detail || {});
      });

      // Dialog-only pages do not need catalog controls or URL synchronization.
      if (!main) return;

      const loc = locationState();
      state.tab = loc.tab;
      state.scope = loc.scope;

      const search = document.getElementById("catalog-search");
      search?.addEventListener("input", () => {
        state.query = normalize(search.value);
        state.queryText = search.value.trim();
        applyIdeaFilters();
      });

      document.getElementById("catalog-active-clear")?.addEventListener("click", clearIdeaFilters);

      document.querySelectorAll('input[name="catalog-intensity"]').forEach((input) => {
        input.addEventListener("change", () => {
          if (!input.checked) return;
          state.intensity = input.value;
          applyIdeaFilters();
        });
      });

      const genericSearch = document.getElementById("catalog-generic-search");
      genericSearch?.addEventListener("input", () => {
        state.query = normalize(genericSearch.value);
        state.queryText = genericSearch.value.trim();
        applyFilters(true);
      });
      document.getElementById("catalog-generic-load-more")?.addEventListener("click", () => {
        state.visible += PAGE_SIZE;
        renderGrid();
      });

      const dialog = document.getElementById("catalog-dialog");
      if (dialog) {
        dialog.addEventListener("click", (event) => {
          if (event.target === dialog) closeDialog();
        });
        dialog.addEventListener("cancel", (event) => {
          event.preventDefault();
          closeDialog();
        });
      }

      document.addEventListener("keydown", handleKeydown);
      window.addEventListener("popstate", handleLocation);
      window.addEventListener("hashchange", handleLocation);
      window.addEventListener("resize", updateStickyOffset);
      if (document.fonts?.ready) document.fonts.ready.then(updateStickyOffset).catch(() => {});

      // Busca digitada enquanto os dados carregavam.
      const typed = state.tab === "ideologias" ? search : genericSearch;
      if (typed?.value) {
        state.query = normalize(typed.value);
        state.queryText = typed.value.trim();
      }

      updateStickyOffset();
      renderAll();

      const id = hashId();
      if (id) {
        const found = findItemByHash(id);
        if (found) openItem(found.item, found.tab, { updateUrl: false });
      }
      notifyCatalogChange();
    } catch (error) {
      console.error(error);
      const message =
        "Não foi possível carregar o catálogo político. Recarregue a página para tentar novamente.";
      const sections = document.getElementById("catalog-sections");
      if (sections) {
        sections.setAttribute("aria-busy", "false");
        sections.replaceChildren(el("p", { class: "catalog-error", role: "alert", text: message }));
      }
      const generic = document.getElementById("catalog-generic-grid");
      if (generic) generic.replaceChildren(el("p", { class: "catalog-error", role: "alert", text: message }));
    }
  };

  init();
});
