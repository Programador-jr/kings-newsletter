/**
 * Gera public/data/world-map.json, o mapa de compatibilidade do teste político.
 *
 * Uso: node scripts/build-world-map.js <caminho de countries-110m.json>
 * O arquivo de origem vem do pacote npm world-atlas (Natural Earth, domínio público).
 *
 * Os contornos já saem projetados como caminhos SVG, então o site não precisa de
 * biblioteca de mapas. Cada país leva o id do perfil correspondente no catálogo.
 */
const fs = require("node:fs");
const path = require("node:path");

const WIDTH = 1000;

// Código ISO numérico -> id do perfil em political-catalog.json.
const CATALOG_IDS = {
  "834": "tanzania", "124": "canada", "840": "estados-unidos", "398": "cazaquistao", "860": "uzbequistao",
  "360": "indonesia", "032": "argentina", "152": "chile", "180": "rd-congo", "706": "somalia", "404": "quenia",
  "729": "sudao", "643": "russia", "578": "noruega", "304": "groenlandia", "626": "timor-leste",
  "710": "africa-do-sul", "484": "mexico", "858": "uruguai", "076": "brasil", "068": "bolivia", "604": "peru",
  "170": "colombia", "591": "panama", "188": "costa-rica", "222": "el-salvador", "862": "venezuela",
  "328": "guiana", "740": "suriname", "250": "franca", "218": "equador", "630": "porto-rico", "388": "jamaica",
  "192": "cuba", "716": "zimbabue", "686": "senegal", "566": "nigeria", "120": "camaroes", "288": "gana",
  "384": "costa-do-marfim", "854": "burkina-faso", "508": "mocambique", "024": "angola", "376": "israel",
  "422": "libano", "275": "palestina", "788": "tunisia", "012": "argelia", "400": "jordania",
  "784": "emirados-arabes-unidos", "634": "catar", "414": "kuwait", "368": "iraque", "512": "oma",
  "116": "camboja", "764": "tailandia", "418": "laos", "104": "mianmar", "704": "vietna",
  "408": "coreia-do-norte", "410": "coreia-do-sul", "496": "mongolia", "356": "india", "050": "bangladesh",
  "064": "butao", "524": "nepal", "586": "paquistao", "004": "afeganistao", "762": "tadjiquistao",
  "417": "quirguistao", "795": "turcomenistao", "364": "ira", "760": "siria", "051": "armenia", "752": "suecia",
  "112": "bielorrussia", "804": "ucrania", "616": "polonia", "040": "austria", "348": "hungria",
  "498": "moldavia", "642": "romenia", "440": "lituania", "428": "letonia", "233": "estonia", "276": "alemanha",
  "100": "bulgaria", "300": "grecia", "792": "turquia", "008": "albania", "191": "croacia", "756": "suica",
  "442": "luxemburgo", "056": "belgica", "528": "paises-baixos", "620": "portugal", "724": "espanha",
  "372": "irlanda", "554": "nova-zelandia", "036": "australia", "144": "sri-lanka", "156": "china",
  "158": "taiwan", "380": "italia", "208": "dinamarca", "826": "reino-unido", "352": "islandia",
  "031": "azerbaijao", "268": "georgia", "608": "filipinas", "458": "malasia", "096": "brunei",
  "705": "eslovenia", "246": "finlandia", "703": "eslovaquia", "203": "tchequia", "392": "japao",
  "600": "paraguai", "887": "iemen", "682": "arabia-saudita", "196": "chipre", "504": "marrocos",
  "818": "egito", "231": "etiopia", "800": "uganda", "646": "ruanda", "070": "bosnia",
  "807": "macedonia-do-norte", "688": "servia", "499": "montenegro"
};
// Territórios sem código ISO: seguem o país reconhecido pela ONU, salvo Kosovo, que tem perfil próprio.
const NAME_IDS = { "N. Cyprus": "chipre", Somaliland: "somalia", Kosovo: "kosovo" };
const SKIPPED = new Set(["Antarctica", "Fr. S. Antarctic Lands"]);

// Recorte de cada região em graus (oeste, sul, leste, norte) e os países que entram nela.
const REGIONS = [
  { key: "mundo", label: "Mundo", place: "No mundo", bounds: [-170, -56, 180, 84] },
  { key: "america-do-sul", label: "América do Sul", place: "Na América do Sul", bounds: [-92, -56, -28, 14],
    ids: "brasil argentina chile uruguai paraguai bolivia peru colombia venezuela equador guiana suriname" },
  { key: "america-do-norte", label: "América do Norte", place: "Na América do Norte", bounds: [-168, 6, -52, 72],
    ids: "estados-unidos canada mexico cuba costa-rica el-salvador panama jamaica" },
  { key: "europa", label: "Europa", place: "Na Europa", bounds: [-25, 34, 45, 71],
    ids: "reino-unido franca alemanha italia espanha portugal suecia noruega dinamarca finlandia suica polonia hungria russia ucrania grecia liechtenstein tchequia paises-baixos irlanda bielorrussia vaticano monaco estonia luxemburgo austria islandia belgica eslovenia eslovaquia albania servia lituania letonia romenia bulgaria croacia chipre bosnia kosovo malta moldavia montenegro macedonia-do-norte" },
  { key: "asia", label: "Ásia", place: "Na Ásia", bounds: [44, -11, 146, 55],
    ids: "china japao india coreia-do-sul coreia-do-norte indonesia paquistao singapura vietna filipinas tailandia malasia taiwan butao armenia georgia afeganistao sri-lanka mianmar mongolia bangladesh uzbequistao cazaquistao maldivas azerbaijao laos camboja brunei quirguistao tadjiquistao timor-leste turcomenistao nepal" },
  { key: "oriente-medio", label: "Oriente Médio", place: "No Oriente Médio", bounds: [24, 12, 64, 43],
    ids: "turquia israel ira arabia-saudita egito emirados-arabes-unidos catar libano siria palestina bahrein oma kuwait jordania iraque iemen" },
  { key: "africa", label: "África", place: "Na África", bounds: [-20, -36, 53, 38],
    ids: "africa-do-sul nigeria egito marrocos senegal argelia tunisia sudao somalia etiopia rd-congo quenia gana angola mocambique ruanda zimbabue cabo-verde tanzania uganda costa-do-marfim camaroes mauricia burkina-faso" },
  { key: "oceania", label: "Oceania", place: "Na Oceania", bounds: [110, -48, 180, 0], ids: "australia nova-zelandia" }
];

// Projeção Natural Earth (Šavrič et al.), a mesma família usada em mapas-múndi de atlas.
const project = ([longitude, latitude]) => {
  const lambda = longitude * Math.PI / 180;
  const phi = latitude * Math.PI / 180;
  const p2 = phi * phi;
  const p4 = p2 * p2;
  return [
    lambda * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))),
    -phi * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))
  ];
};

// Contornos que cruzam a linha de data (Rússia, Fiji) são cortados em 180° e
// desenhados nas duas pontas do mapa, em vez de riscar o mapa inteiro.
const splitAtDateLine = (points) => {
  let shift = 0;
  const unwrapped = points.map(([x, y], index) => {
    if (index) {
      const jump = x - points[index - 1][0];
      if (jump > 180) shift -= 360;
      else if (jump < -180) shift += 360;
    }
    return [x + shift, y];
  });
  const clip = (limit, inside) => unwrapped.flatMap((point, index) => {
    const previous = unwrapped[(index || unwrapped.length) - 1];
    const crossing = inside(point) === inside(previous) ? [] : [[
      limit,
      previous[1] + (point[1] - previous[1]) * (limit - previous[0]) / (point[0] - previous[0])
    ]];
    return inside(point) ? [...crossing, point] : crossing;
  });
  return [-360, 0, 360]
    .map((offset) => {
      const west = -180 + offset;
      const east = 180 + offset;
      if (unwrapped.every(([x]) => x <= west) || unwrapped.every(([x]) => x >= east)) return [];
      const side = unwrapped.some(([x]) => x > east) ? clip(east, ([x]) => x <= east) : clip(west, ([x]) => x >= west);
      return side.map(([x, y]) => [x - offset, y]);
    })
    .filter((part) => part.length > 2);
};

const build = (topology) => {
  const { scale, translate } = topology.transform;
  const arcs = topology.arcs.map((arc) => {
    let x = 0;
    let y = 0;
    return arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [x * scale[0] + translate[0], y * scale[1] + translate[1]];
    });
  });
  const ring = (indexes) => indexes.flatMap((index, position) => {
    const points = index < 0 ? [...arcs[~index]].reverse() : arcs[index];
    return position ? points.slice(1) : points;
  });

  const [west, , east, north] = REGIONS[0].bounds;
  const left = project([west, 0])[0];
  const top = project([0, north])[1];
  const ratio = WIDTH / (project([east, 0])[0] - left);
  const place = (point) => {
    const [x, y] = project(point);
    return [(x - left) * ratio, (y - top) * ratio];
  };
  const box = ([w, s, e, n]) => {
    const corners = [[w, s], [e, s], [w, n], [e, n], [w, 0], [e, 0]]
      .filter(([, latitude]) => latitude >= s && latitude <= n)
      .map(place);
    const xs = corners.map(([x]) => x);
    const ys = corners.map(([, y]) => y);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)].map(Math.round);
  };

  const shapes = new Map();
  const add = (key, id, polygon) => {
    const outline = polygon.flatMap(splitAtDateLine).map((points) => {
      let previous = "";
      return `M${points.map((point) => place(point).map((value) => Number(value.toFixed(1))).join(" "))
        .filter((text) => text !== previous && ((previous = text), true)).join("L")}Z`;
    }).join("");
    const shape = shapes.get(key) || { id, d: "" };
    shape.d += outline;
    shapes.set(key, shape);
  };
  // A Crimeia vem como parte da Rússia na origem; a ONU e o Brasil a reconhecem como ucraniana.
  const isCrimea = (points) => points.every(([x, y]) => x > 32 && x < 37 && y > 44 && y < 46.6);

  topology.objects.countries.geometries.forEach((geometry) => {
    const { name } = geometry.properties;
    if (SKIPPED.has(name)) return;
    const id = CATALOG_IDS[geometry.id] || NAME_IDS[name] || "";
    const polygons = geometry.type === "Polygon" ? [geometry.arcs] : geometry.arcs;
    polygons.map((rings) => rings.map(ring)).forEach((polygon) => {
      if (id === "russia" && isCrimea(polygon[0])) add("ucrania", "ucrania", polygon);
      else add(id || name, id, polygon);
    });
  });
  return {
    regions: REGIONS.map(({ key, label, place: where, bounds, ids }) => ({
      key, label, place: where, box: box(bounds), ...(ids ? { ids: ids.split(" ") } : {})
    })),
    countries: [...shapes.values()]
  };
};

if (require.main === module) {
  const source = process.argv[2];
  if (!source) {
    console.error("Uso: node scripts/build-world-map.js <countries-110m.json>");
    process.exit(1);
  }
  const target = path.join(__dirname, "..", "public", "data", "world-map.json");
  const map = build(JSON.parse(fs.readFileSync(source, "utf8")));
  fs.writeFileSync(target, `${JSON.stringify(map)}\n`);
  console.log(`${map.countries.length} países em ${target}`);
}
