/**
 * Régua dos 12 eixos — um só desenho em todo o site.
 *
 * É o visual de "Perfil por dimensão", usado no resultado do teste, nas fichas do
 * catálogo e no comparador. Com um perfil, a régua mostra o marcador redondo. Numa
 * comparação, "Você" continua sendo o marcador redondo e cada perfil comparado
 * aparece com a própria foto, bandeira ou símbolo.
 *
 * API (window.AxisRow):
 *   AxisRow.create({ axis, points, tag, note, help, format, kicker, text }) -> elemento
 *     axis:   { id, name, a, b, aColor, bColor, aIcon, bIcon } — aIcon e bIcon são
 *             funções opcionais que trocam o ícone do polo
 *     points: [{ value, name, you, avatar }] — value de 0 a 100 rumo ao polo "a",
 *             ou null sem posição definida; avatar é uma função que devolve o ícone
 *     help:   { label, onClick, attrs }
 *     kicker e text: linha curta acima do nome e leitura abaixo da régua (opcionais)
 *   AxisRow.avatar({ src, initials, icon, kind }) -> ícone do perfil
 *   AxisRow.legend(points)                        -> itens de legenda
 */
(() => {
  // Abaixo desta distância do centro o perfil é descrito como equilibrado.
  const BALANCE = 7.5;
  // Largura do ícone e largura mínima da régua, em px, para afastar fotos vizinhas.
  const AVATAR = 30;
  const MIN_SCALE = 280;

  const node = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = text;
    return element;
  };

  const defaultFormat = (value) => `${Number(Number(value).toFixed(1)).toLocaleString("pt-BR")}%`;

  // Sempre o percentual do polo que venceu, com o nome dele: "75% Biologia", nunca "25%".
  const reading = (axis, value, format = defaultFormat) => {
    if (value == null) return "Sem posição definida";
    if (value === 50) return "Equilibrado";
    return value > 50 ? `${format(value)} ${axis.a}` : `${format(100 - value)} ${axis.b}`;
  };

  const poleColor = (axis, value) => {
    if (value == null || Math.abs(value - 50) < BALANCE) return "#94a3b8";
    return (value > 50 ? axis.aColor : axis.bColor) || "var(--primary)";
  };

  const avatar = ({ src, initials, icon, kind }) => {
    const holder = node("span", `axis-avatar${kind ? ` is-${kind}` : ""}`);
    holder.setAttribute("aria-hidden", "true");
    if (icon) {
      holder.append(node("i", `fas ${icon}`));
      return holder;
    }
    const fallback = () => {
      holder.classList.remove("is-flag", "is-logo");
      holder.replaceChildren(document.createTextNode(initials || "?"));
    };
    if (!src) {
      fallback();
      return holder;
    }
    const image = node("img");
    image.src = src;
    image.alt = "";
    image.decoding = "async";
    image.addEventListener("error", fallback, { once: true });
    holder.append(image);
    return holder;
  };

  const mark = (point) => (point.avatar ? point.avatar() : node("i", "axis-row-ring"));

  // Afasta as fotos que cairiam uma sobre a outra; a haste segue na posição exata.
  const pinOffsets = (points) => {
    const placed = points
      .map((point) => ({ point, x: (100 - point.value) / 100 * MIN_SCALE }))
      .sort((first, second) => first.x - second.x);
    const target = placed.map(({ x }) => x);
    for (let pass = 0; pass < 6; pass += 1) {
      for (let index = 1; index < target.length; index += 1) {
        const overlap = AVATAR + 2 - (target[index] - target[index - 1]);
        if (overlap > 0) {
          target[index - 1] -= overlap / 2;
          target[index] += overlap / 2;
        }
      }
    }
    return new Map(placed.map(({ point, x }, index) => [point, Math.round(target[index] - x)]));
  };

  const create = ({ axis, points, tag = "div", note = "", help = null, format = defaultFormat, kicker = "", text = "" }) => {
    const comparison = points.length > 1;
    const known = points.filter((point) => point.value != null);
    const lead = points.find((point) => point.you) || points[0];
    const row = node(tag, "axis-row");
    row.dataset.axis = axis.id;
    row.style.setProperty("--axis-color", poleColor(axis, comparison && !lead.you ? null : lead.value));
    if (comparison) row.classList.add("is-comparison");
    if (!known.length) row.classList.add("is-unknown");

    const heading = node("div", "axis-row-heading");
    const name = node("span", "axis-row-name");
    name.append(node("strong", "", axis.name));
    if (help) {
      const button = node("button", "axis-row-help", "?");
      button.type = "button";
      button.setAttribute("aria-label", help.label);
      button.title = "Entender este eixo";
      Object.entries(help.attrs || {}).forEach(([key, value]) => button.setAttribute(key, value));
      if (help.onClick) button.addEventListener("click", help.onClick);
      name.append(button);
    }
    const balanced = !comparison && lead.value != null && Math.abs(lead.value - 50) < BALANCE;
    if (balanced) row.classList.add("is-balanced");
    heading.append(name, node(
      "span",
      comparison ? "axis-row-note" : "axis-row-percent",
      comparison ? note : balanced ? "Equilibrado" : reading(axis, lead.value, format)
    ));

    const scale = node("div", "axis-row-scale");
    scale.setAttribute("role", "img");
    scale.setAttribute("aria-label", `${axis.name}: ${points
      .map((point) => `${comparison ? `${point.name} ` : ""}${reading(axis, point.value, format)}`)
      .join(", ")}`);
    known.forEach((point) => {
      const position = 100 - point.value;
      const fill = node("span", "axis-row-fill");
      fill.style.setProperty("--point-color", poleColor(axis, point.value));
      fill.style.left = `${Math.min(50, position)}%`;
      fill.style.width = `${Math.abs(50 - position)}%`;
      if (comparison && point !== lead) fill.classList.add("is-other");
      scale.append(fill);
    });
    const offsets = pinOffsets(known.filter((point) => point.avatar));
    known.forEach((point) => {
      const marker = node("span", `axis-row-marker${point.avatar ? " is-profile" : ""}`);
      marker.style.setProperty("--point-color", poleColor(axis, point.value));
      marker.style.left = `${100 - point.value}%`;
      if (point.avatar) {
        const icon = point.avatar();
        icon.style.setProperty("--shift", `${offsets.get(point)}px`);
        marker.title = `${point.name}: ${reading(axis, point.value, format)}`;
        marker.append(icon);
      }
      scale.append(marker);
    });

    // Na comparação entre perfis do catálogo, só há polo em destaque se todos concordam.
    const deciding = comparison && !lead.you ? known : [lead];
    const wins = (side) => deciding.length > 0 && deciding.every(({ value }) =>
      value != null && Math.abs(value - 50) >= BALANCE && (side === "a" ? value > 50 : value < 50));
    const poles = node("div", "axis-row-poles");
    ["a", "b"].forEach((side) => {
      const pole = node("span");
      pole.style.setProperty("--pole-color", axis[`${side}Color`] || "var(--primary)");
      if (wins(side)) pole.classList.add("is-win");
      const icon = axis[`${side}Icon`]?.() || globalThis.AxisIcons?.create(axis.id, side, 18);
      if (side === "a" && icon) pole.append(icon);
      pole.append(document.createTextNode(axis[side]));
      if (side === "b" && icon) pole.append(icon);
      poles.append(pole);
    });
    if (kicker) row.append(node("p", "axis-row-kicker", kicker));
    row.append(heading, scale, poles);

    if (comparison) {
      const values = node("ul", "axis-row-values");
      points.forEach((point) => {
        const item = node("li", point.value == null ? "is-unknown" : "");
        item.style.setProperty("--point-color", poleColor(axis, point.value));
        item.append(mark(point), node("span", "", point.name), node("strong", "", reading(axis, point.value, format)));
        values.append(item);
      });
      row.append(values);
    }
    if (text) row.append(node("p", "axis-row-text", text));
    return row;
  };

  const legend = (points) => points.map((point) => {
    const item = node("span", `axis-legend-item${point.you ? " is-you" : " is-profile"}`);
    item.append(mark(point), document.createTextNode(point.name));
    return item;
  });

  globalThis.AxisRow = Object.freeze({ create, avatar, legend });
})();
