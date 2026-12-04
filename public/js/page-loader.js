(() => {
  const OVERLAY_ID = "page-loading-overlay";
  // O overlay inicial sai assim que o HTML estiver pronto: imagens, fontes e
  // dados continuam chegando sob os skeletons de cada seção. O limite só
  // protege contra um DOMContentLoaded que nunca chega.
  const FALLBACK_TIMEOUT = 3000;
  // A navegação mostra o overlay antes de a página sair. Se ela não sair
  // (download, navegação cancelada, link tratado por JS), o overlay some sozinho.
  const NAVIGATION_TIMEOUT = 8000;
  // Navegações rápidas trocam de página antes deste atraso, sem piscar a coroa.
  const NAVIGATION_SHOW_DELAY = 150;
  let initialLoadFinished = false;
  let fallbackTimer = null;
  let navigationTimer = null;
  let navigationShowTimer = null;
  let skeletonRefreshQueued = false;

  // Cada seção do site ganha uma vinheta própria sob a coroa: o leitor vê para
  // onde está indo (ou onde está) enquanto a página carrega.
  const THEMES = [
    { key: "history", label: "História", match: /^\/(historia|presidentes)(\/|$)/ },
    { key: "axes", label: "12 Eixos", match: /^\/(teste-politico|resultado-politico|results-12axes|catalogo-politico|personalidades|paises|partidos|comparar)(\/|$)/ },
    { key: "politics", label: "Política", match: /^\/(politica|ideologias|livros|fascismo-nazismo)(\/|$)/ },
    { key: "state", label: "Estado brasileiro", match: /^\/(como-funciona-estado|estado-brasileiro|tres-poderes|cargos-publicos|politicas-publicas)(\/|$)/ },
    { key: "chart", label: "Economia", match: /^\/(economia|economy)(\/|$)/ },
    { key: "chart", label: "Dados públicos", match: /^\/(arrecadacao|impostometro|gastometro|gastos-publicos|gastos-parlamentares|como-fiscalizar)(\/|$)/ },
    { key: "sports", label: "Esportes", match: /^\/sports(\/|$)/ },
    { key: "news", label: "Edições", match: /^\/(editions|weekly)(\/|$)/ }
  ];
  const DEFAULT_THEME = { key: "news", label: "King's Newsletter" };

  // Coroa da Newsletter (livro, pena e o resto da coroa) em SVG, traçada do logo oficial.
  const P = {"crown": "M517.2,747.8C520.3,746.4 524.8,743.3 527.3,741.1L531.7,737.0L638.4,737.0L745.1,737.0L744.8,723.2L744.5,709.5L639.5,709.2C566.8,709.1 532.9,709.3 529.2,710.1C526.0,710.7 522.2,712.5 519.5,714.5C511.7,720.5 507.2,722.3 500.0,722.3C492.7,722.3 487.8,720.5 482.8,716.1C481.0,714.6 477.9,712.4 476.0,711.4C472.6,709.6 468.5,709.5 364.0,709.5L255.5,709.5L255.2,723.2L254.9,737.0L361.8,737.0L468.6,737.0L471.6,740.1C479.0,747.9 488.0,751.1 501.5,750.7C509.8,750.5 512.5,750.0 517.2,747.8ZM511.1,705.5C513.2,704.1 515.0,702.5 515.0,702.0C515.0,701.4 509.0,701.0 499.2,701.0L483.5,701.1L487.0,704.1C488.9,705.7 491.9,707.5 493.5,708.0C498.5,709.6 506.8,708.4 511.1,705.5ZM258.8,573.2C258.6,572.8 247.9,551.3 235.0,525.6C217.2,490.1 211.9,478.6 213.0,478.2C215.3,477.4 223.8,469.0 226.0,465.4C228.6,461.3 231.9,460.5 240.1,462.0C260.0,465.6 284.2,481.3 310.5,507.7C320.8,518.1 321.9,518.9 328.5,521.0C342.1,525.4 356.7,533.9 366.7,543.3C369.7,546.1 372.1,547.7 372.5,547.1C373.3,545.8 363.8,531.0 356.0,521.5C352.8,517.6 345.0,509.4 338.6,503.2C311.7,477.4 283.3,462.0 243.9,452.0C232.6,449.2 232.5,449.1 232.7,446.3C233.0,440.9 231.0,430.0 228.7,424.8C225.2,417.1 217.4,409.0 209.4,404.9C202.9,401.6 202.2,401.5 191.6,401.5C177.7,401.6 171.6,403.7 163.1,411.5C136.8,435.9 149.8,477.8 185.5,484.1C189.3,484.8 192.6,485.4 192.7,485.5C193.0,485.6 201.5,513.1 211.0,544.5C215.4,559.4 219.3,572.1 219.5,572.8C219.8,573.7 224.8,574.0 239.6,574.0C250.3,574.0 259.0,573.6 258.8,573.2ZM792.1,534.5C798.7,513.0 804.7,493.2 805.5,490.4L807.1,485.2L814.2,484.2C849.4,478.9 863.4,436.8 837.9,412.5C829.6,404.6 822.9,401.8 811.0,401.2C803.1,400.9 800.6,401.2 795.9,402.9C787.8,406.0 781.7,410.4 776.5,416.8C770.9,423.8 768.8,430.1 768.0,440.8L767.5,449.2L754.5,452.5C736.6,457.0 725.6,461.1 711.5,468.4C679.5,484.9 653.2,507.6 634.9,534.8C626.9,546.8 625.9,550.2 632.2,544.3C643.0,534.4 657.2,526.1 671.3,521.4C679.2,518.8 680.0,518.2 690.5,507.9C696.5,502.0 704.4,494.6 708.0,491.5C716.9,483.7 735.0,471.8 744.3,467.5C757.6,461.4 772.2,459.8 773.6,464.3C773.9,465.4 777.3,469.3 781.0,473.0L787.8,479.7L764.4,526.5C751.5,552.2 741.0,573.4 741.0,573.6C741.0,573.9 749.8,573.9 760.6,573.8L780.2,573.5L792.1,534.5ZM380.5,530.2C376.3,519.2 374.7,492.7 377.5,477.3C385.6,431.5 414.6,391.0 460.2,361.7L468.9,356.1L468.3,343.3C468.0,336.3 467.7,330.4 467.6,330.4C467.2,329.9 427.5,354.6 420.8,359.5C410.7,366.9 390.1,387.1 383.3,396.3C372.0,411.8 363.0,429.5 358.7,445.0C357.0,451.1 356.6,455.5 356.6,468.0C356.6,484.7 357.4,489.2 363.1,504.1C367.4,515.1 377.7,532.0 380.3,532.0C380.8,532.0 380.9,531.2 380.5,530.2ZM624.9,524.9C638.5,504.7 645.5,479.6 643.1,459.0C638.8,422.1 612.1,382.4 573.5,355.5C568.5,352.1 558.4,345.7 551.0,341.3L537.5,333.4L538.0,346.8L538.5,360.3L541.4,362.4C564.0,378.6 575.4,388.8 585.8,401.8C607.0,428.4 618.8,455.9 622.1,485.8C623.7,500.3 622.1,518.5 618.4,530.3C617.2,534.2 620.5,531.4 624.9,524.9Z", "book": "M520.3,697.4C525.4,692.7 533.2,689.2 541.2,687.9C545.5,687.1 579.0,687.0 646.7,687.5L745.9,688.2L747.0,685.9C747.5,684.6 750.2,675.9 752.9,666.5C757.2,651.9 778.0,580.9 779.6,575.8C780.1,574.1 778.7,574.0 760.1,574.0C747.7,574.0 740.0,574.4 740.0,575.0C740.0,575.5 738.9,576.7 737.4,577.6C735.3,579.0 731.4,579.3 712.2,579.6C661.9,580.1 620.2,589.3 583.7,607.9C554.4,622.8 528.2,646.2 522.1,663.1C514.7,683.3 500.9,690.5 489.1,680.3C483.9,675.9 481.0,671.4 477.9,663.1C471.3,644.9 443.2,620.5 411.5,605.4C375.4,588.3 335.7,580.0 287.3,579.6C268.4,579.4 264.8,579.1 262.6,577.7C261.2,576.7 260.0,575.5 260.0,575.0C260.0,574.4 252.3,574.0 239.9,574.0C221.3,574.0 219.9,574.1 220.4,575.8C220.7,576.7 226.4,596.0 233.0,618.5C245.2,660.1 247.0,666.2 251.3,680.5L253.7,688.5L354.6,688.1C433.0,687.8 456.8,688.0 461.5,689.0C468.5,690.4 475.1,693.6 480.0,697.9L483.5,700.9L499.9,701.0L516.3,701.0L520.3,697.4ZM477.4,679.1C458.9,662.2 425.6,650.8 383.0,646.9C364.7,645.2 325.7,646.3 310.5,648.9C297.9,651.0 282.8,655.0 278.0,657.5L275.2,659.0L268.5,642.2C264.8,633.0 258.7,618.1 255.0,609.0C251.2,599.9 247.2,590.2 246.1,587.3L244.1,582.1L248.8,585.0C256.1,589.6 264.6,592.1 274.7,592.7C283.4,593.3 283.9,593.4 284.9,595.9C285.4,597.3 288.0,605.2 290.7,613.5L295.5,628.5L298.5,628.4C300.1,628.3 308.9,627.7 318.0,627.0C336.5,625.6 360.0,626.2 378.0,628.6C417.5,633.7 447.8,646.2 468.4,665.9C475.0,672.2 484.6,683.8 483.9,684.5C483.7,684.6 480.7,682.2 477.4,679.1ZM517.6,682.0C518.7,680.1 524.0,674.0 529.5,668.4C551.4,646.3 580.0,634.1 622.4,628.6C640.5,626.2 665.2,625.6 683.0,627.0C691.5,627.6 699.9,628.3 701.5,628.4L704.5,628.5L709.3,613.5C716.6,590.8 715.3,593.0 721.9,593.0C733.2,593.0 745.9,589.1 754.0,583.3C755.9,581.9 756.3,581.8 755.8,583.0C755.5,583.8 749.1,599.6 741.6,618.0C734.1,636.4 727.4,652.7 726.8,654.3C726.2,655.8 725.4,657.3 725.0,657.5C724.6,657.8 721.2,656.9 717.6,655.5C709.2,652.4 689.8,648.4 675.6,647.1C662.1,645.7 628.9,645.7 615.5,647.0C572.9,651.1 539.3,663.1 520.6,680.9L515.7,685.5L517.6,682.0Z", "quill": "M554.4,617.2C554.2,616.3 553.1,611.8 552.1,607.2C550.7,601.3 549.5,598.4 547.8,597.0C545.9,595.5 545.7,594.8 546.6,593.3C549.2,589.1 554.7,591.8 553.0,596.4C552.4,598.2 556.0,613.3 557.4,614.7C557.7,615.1 558.0,613.7 558.0,611.7C558.0,609.7 559.0,604.8 560.3,600.7L562.7,593.4L558.8,588.5C556.7,585.7 554.3,581.3 553.4,578.7C551.9,574.3 551.9,573.7 553.4,572.1C557.3,567.7 554.9,567.1 543.7,569.6C533.9,571.8 531.4,574.0 536.4,576.0C538.4,576.7 539.0,577.8 539.5,582.2C539.9,585.1 539.7,589.9 539.2,592.8L538.3,598.1L543.2,603.2C545.9,606.0 549.5,610.7 551.2,613.6C554.4,619.3 555.1,620.1 554.4,617.2ZM544.0,565.5C553.0,563.4 555.1,561.9 552.8,559.3C551.7,558.1 551.1,555.0 550.8,549.8C550.5,542.7 550.0,541.2 543.8,528.7C536.3,513.7 534.7,508.5 536.1,503.7C537.4,499.0 537.2,498.1 534.5,496.8C532.2,495.8 532.2,495.6 533.5,492.9C535.7,488.7 535.3,486.4 532.0,484.0C529.2,482.0 529.1,481.5 529.6,477.7C531.0,468.7 534.4,464.5 539.2,465.8C542.1,466.5 542.4,468.0 540.1,469.6C535.8,472.6 538.5,478.8 543.5,477.6C547.8,476.5 550.0,473.5 550.0,468.6C550.0,461.2 544.5,457.1 535.9,458.3C533.8,458.6 532.0,458.6 532.0,458.3C532.0,458.1 533.1,456.4 534.5,454.6C540.7,446.5 546.0,430.4 546.0,419.5C546.0,413.8 545.9,413.7 544.4,415.8C542.5,418.5 531.3,428.0 530.0,428.0C529.4,428.0 530.7,425.9 532.7,423.2C538.0,416.3 543.3,404.6 543.8,398.6C544.1,394.7 543.2,390.1 539.9,379.0C536.1,365.7 535.7,363.3 535.2,350.2L534.8,336.0L532.0,340.2C530.4,342.6 527.5,346.0 525.6,347.9L522.0,351.4L522.9,348.4C523.4,346.8 525.2,342.8 526.9,339.4C529.4,334.7 530.3,331.6 530.7,325.9C531.2,318.9 530.9,317.7 525.6,302.0C518.9,282.1 517.2,271.0 518.9,259.4C519.5,255.2 519.8,251.5 519.5,251.2C518.8,250.4 502.9,266.2 498.0,272.5C493.3,278.7 484.9,295.3 481.6,305.2C479.2,312.1 479.2,312.8 480.5,319.5C481.2,323.4 482.7,329.2 483.9,332.4C485.0,335.7 485.8,338.5 485.6,338.7C485.1,339.2 480.3,331.7 478.4,327.4L476.7,323.5L475.4,330.4C471.9,348.5 471.9,376.9 475.4,401.0C477.1,412.8 479.4,417.5 487.8,426.2C491.4,430.0 493.8,433.0 493.2,433.0C492.6,433.0 489.3,431.1 485.7,428.7C478.3,423.7 478.2,424.0 483.6,435.8C487.8,444.9 494.2,454.0 500.9,460.3C503.7,462.9 506.0,465.2 506.0,465.4C506.0,465.6 504.5,466.1 502.8,466.4C494.6,467.9 489.4,474.3 491.1,480.4C492.9,486.6 498.9,488.7 503.5,484.7C506.8,481.9 506.0,479.3 501.6,478.2C497.7,477.2 497.6,474.9 501.3,473.6C503.4,472.8 504.8,472.9 506.8,474.1C510.4,476.0 516.3,484.9 515.4,486.9C513.5,491.3 513.8,493.0 516.8,495.8C519.0,497.8 519.6,499.1 518.9,500.1C517.4,502.5 517.9,505.2 520.4,507.5C523.9,510.7 525.0,515.9 525.0,529.0C525.0,544.0 526.3,551.3 529.8,557.0C532.0,560.5 532.4,562.0 531.6,563.2C530.3,565.3 532.6,568.2 534.9,567.6C535.8,567.4 539.9,566.4 544.0,565.5ZM516.6,466.0C512.0,451.3 510.3,443.1 504.5,407.5C499.1,374.5 497.6,357.1 498.4,340.0C499.1,325.6 501.8,304.2 503.1,302.0C503.8,300.9 503.9,301.2 503.5,303.0C502.5,307.9 501.0,328.7 501.0,338.5C501.0,364.9 509.7,421.0 519.5,458.0C522.6,469.6 523.2,478.0 521.1,478.0C520.7,478.0 518.6,472.6 516.6,466.0Z"};

  // Vinhetas em SVG puro: aparecem antes de qualquer fonte de ícones carregar.
  const GLYPHS = {
    news: `<rect class="pl-line" x="6" y="5" width="36" height="3" rx="1.5"/><rect class="pl-line" x="6" y="11" width="30" height="3" rx="1.5"/><rect class="pl-line" x="6" y="17" width="22" height="3" rx="1.5"/>`,
    chart: `<path class="pl-axis" d="M5 21H43"/><rect class="pl-bar" x="9" y="11" width="5" height="9" rx="1"/><rect class="pl-bar" x="18" y="7" width="5" height="13" rx="1"/><rect class="pl-bar" x="27" y="13" width="5" height="7" rx="1"/><rect class="pl-bar" x="36" y="3" width="5" height="17" rx="1"/>`,
    history: `<path class="pl-axis" d="M4 14H44"/><circle class="pl-tick" cx="10" cy="14" r="1.6"/><circle class="pl-tick" cx="20" cy="14" r="1.6"/><circle class="pl-tick" cx="30" cy="14" r="1.6"/><circle class="pl-tick" cx="40" cy="14" r="1.6"/><circle class="pl-cursor" cx="10" cy="14" r="3.6"/>`,
    politics: `<path class="pl-axis" d="M24 5V21M17 21H31"/><g class="pl-beam"><path class="pl-axis" d="M10 8H38"/><path class="pl-pan" d="M6 14a4 2.4 0 0 0 8 0Z"/><path class="pl-pan" d="M34 14a4 2.4 0 0 0 8 0Z"/><path class="pl-thin" d="M10 8 6 14M10 8l4 6M38 8l-4 6M38 8l4 6"/></g>`,
    state: `<path class="pl-pan" d="M8 8 24 2l16 6Z"/><rect class="pl-column" x="11" y="10" width="4" height="9"/><rect class="pl-column" x="22" y="10" width="4" height="9"/><rect class="pl-column" x="33" y="10" width="4" height="9"/><path class="pl-axis" d="M7 21H41"/>`,
    axes: `<circle class="pl-ring" cx="24" cy="12" r="9.5"/><path class="pl-thin" d="M24 2.5v3M24 18.5v3M14.5 12h3M30.5 12h3"/><g class="pl-needle"><path class="pl-pan" d="M24 5.5 26.2 12h-4.4Z"/><path class="pl-tick" d="M24 18.5 21.8 12h4.4Z"/></g>`,
    sports: `<ellipse class="pl-shadow" cx="24" cy="21.5" rx="6" ry="1.4"/><g class="pl-ball"><circle class="pl-ring" cx="24" cy="9" r="6"/><path class="pl-pan" d="m24 6.2 2.6 1.9-1 3h-3.2l-1-3Z"/></g>`
  };

  const normalizePath = pathname => (pathname || "/").replace(/\.html$/, "").replace(/\/index$/, "/").replace(/(.)\/$/, "$1");
  const themeFor = pathname => {
    const path = normalizePath(pathname);
    return THEMES.find(theme => theme.match.test(path)) || DEFAULT_THEME;
  };

  const applyTheme = (overlay, pathname) => {
    const theme = themeFor(pathname);
    if (overlay.dataset.loaderTheme === theme.key && overlay.dataset.loaderLabel === theme.label) return;
    overlay.dataset.loaderTheme = theme.key;
    overlay.dataset.loaderLabel = theme.label;
    overlay.setAttribute("aria-label", `Carregando ${theme.label}`);
    const glyph = overlay.querySelector(".page-loading-glyph");
    const label = overlay.querySelector(".page-loading-label");
    if (glyph) glyph.innerHTML = GLYPHS[theme.key] || GLYPHS.news;
    if (label) label.textContent = theme.label;
  };

  const getOverlay = () => {
    let overlay = document.getElementById(OVERLAY_ID);
    if (overlay) return overlay;

    overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-live", "polite");
    overlay.setAttribute("aria-label", "Carregando página");
    // A pena mergulha no tinteiro, a gota cai e a mancha de tinta revela a coroa (1,8 s).
    // A coroa fica sempre visível bem clara por trás, para cargas rápidas não mostrarem
    // só a pena. Com "reduzir movimento", o CSS mostra a coroa parada.
    overlay.innerHTML = `
      <div class="page-loading-mark" aria-hidden="true">
        <svg class="page-loading-ink" viewBox="100 130 800 760" focusable="false"><defs><mask id="page-loading-blot" maskUnits="userSpaceOnUse" x="-500" y="-500" width="2000" height="2000"><g transform="translate(520 560)"><g><animateTransform attributeName="transform" type="scale" values="0;0;1;1" keyTimes="0;0.36;0.6;1" calcMode="spline" keySplines="0 0 1 1;0.15 0.8 0.3 1;0 0 1 1" dur="1.8s" repeatCount="indefinite"/><path d="M505,0 L504,44 L485,85 L471,126 L462,168 L444,207 L412,238 L379,266 L358,300 L337,337 L301,359 L250,358 L204,354 L175,376 L156,428 L129,483 L90,510 L45,509 L0,501 L-43,494 L-85,480 L-120,449 L-151,416 L-186,399 L-230,398 L-272,389 L-298,355 L-308,308 L-324,272 L-365,256 L-422,244 L-467,218 L-487,177 L-491,132 L-493,87 L-489,43 L-465,0 L-430,-38 L-410,-72 L-419,-112 L-439,-160 L-437,-204 L-405,-234 L-366,-257 L-345,-289 L-337,-337 L-324,-387 L-294,-420 L-252,-437 L-211,-452 L-168,-463 L-122,-457 L-76,-430 L-35,-404 L-0,-409 L39,-445 L84,-477 L128,-477 L164,-450 L198,-424 L239,-413 L284,-405 L321,-383 L347,-347 L371,-312 L398,-279 L415,-240 L409,-191 L389,-141 L385,-103 L419,-74 L471,-41Z" fill="#fff"/></g></g></mask></defs><g class="page-loading-ink-ghost"><path d="${P.crown}" fill-rule="evenodd"/><path d="${P.book}" fill-rule="evenodd"/></g><g class="page-loading-ink-well"><animate attributeName="opacity" values="1;1;0;0" keyTimes="0;0.34;0.42;1" dur="1.8s" repeatCount="indefinite"/><ellipse class="page-loading-ink-soft" cx="510" cy="868" rx="70" ry="14"/><path d="M455,800 Q455,782 470,780 H550 Q565,782 565,800 V850 Q565,868 545,868 H475 Q455,868 455,850 Z"/><rect x="478" y="762" width="64" height="22" rx="6"/><ellipse class="page-loading-ink-dark" cx="510" cy="764" rx="26" ry="6"/></g><g transform="translate(520 560)"><g><animateTransform attributeName="transform" type="scale" values="0;0;1;1" keyTimes="0;0.36;0.6;1" calcMode="spline" keySplines="0 0 1 1;0.15 0.8 0.3 1;0 0 1 1" dur="1.8s" repeatCount="indefinite"/><path class="page-loading-ink-stain" d="M505,0 L504,44 L485,85 L471,126 L462,168 L444,207 L412,238 L379,266 L358,300 L337,337 L301,359 L250,358 L204,354 L175,376 L156,428 L129,483 L90,510 L45,509 L0,501 L-43,494 L-85,480 L-120,449 L-151,416 L-186,399 L-230,398 L-272,389 L-298,355 L-308,308 L-324,272 L-365,256 L-422,244 L-467,218 L-487,177 L-491,132 L-493,87 L-489,43 L-465,0 L-430,-38 L-410,-72 L-419,-112 L-439,-160 L-437,-204 L-405,-234 L-366,-257 L-345,-289 L-337,-337 L-324,-387 L-294,-420 L-252,-437 L-211,-452 L-168,-463 L-122,-457 L-76,-430 L-35,-404 L-0,-409 L39,-445 L84,-477 L128,-477 L164,-450 L198,-424 L239,-413 L284,-405 L321,-383 L347,-347 L371,-312 L398,-279 L415,-240 L409,-191 L389,-141 L385,-103 L419,-74 L471,-41Z" opacity="0"><animate attributeName="opacity" values="0;0;0.16;0.16;0;0" keyTimes="0;0.36;0.38;0.62;0.8;1" dur="1.8s" repeatCount="indefinite"/></path></g></g><g mask="url(#page-loading-blot)"><path d="${P.crown}" fill-rule="evenodd"/><path d="${P.book}" fill-rule="evenodd"/></g><circle cx="552" cy="585" r="11" opacity="0"><animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.28;0.29;0.36;0.37;1" dur="1.8s" repeatCount="indefinite"/><animate attributeName="cy" values="585;585;585;640;640" keyTimes="0;0.28;0.29;0.37;1" dur="1.8s" repeatCount="indefinite"/><animate attributeName="r" values="11;11;11;16;16" keyTimes="0;0.28;0.29;0.37;1" dur="1.8s" repeatCount="indefinite"/></circle><g><animateTransform attributeName="transform" type="translate" values="0 -60;-40 150;-40 136;-40 150;0 -40;0 0;0 0" keyTimes="0;0.12;0.17;0.21;0.3;0.38;1" calcMode="spline" keySplines="0.4 0 0.6 1;0.4 0 0.6 1;0.4 0 0.6 1;0.3 0 0.4 1;0.4 0 0.6 1;0 0 1 1" dur="1.8s" repeatCount="indefinite"/><path d="${P.quill}" fill-rule="evenodd"/></g></svg>
        <svg class="page-loading-still" viewBox="100 130 800 760" focusable="false"><path d="${P.crown}" fill-rule="evenodd"/><path d="${P.book}" fill-rule="evenodd"/><path d="${P.quill}" fill-rule="evenodd"/></svg>
      </div>
      <div class="page-loading-section" aria-hidden="true">
        <svg class="page-loading-glyph" viewBox="0 0 48 24" focusable="false"></svg>
        <span class="page-loading-label"></span>
      </div>`;

    (document.body || document.documentElement).append(overlay);
    applyTheme(overlay, window.location.pathname);
    return overlay;
  };

  const show = pathname => {
    const overlay = getOverlay();
    applyTheme(overlay, pathname || window.location.pathname);
    // Cada vez que aparece, a animação da pena recomeça do início.
    const ink = overlay.querySelector(".page-loading-ink");
    if (ink && typeof ink.setCurrentTime === "function") ink.setCurrentTime(0);
    overlay.classList.remove("is-hidden");
    overlay.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("page-loader-active");
  };

  const clearNavigationTimer = () => {
    if (navigationTimer) window.clearTimeout(navigationTimer);
    if (navigationShowTimer) window.clearTimeout(navigationShowTimer);
    navigationTimer = null;
    navigationShowTimer = null;
  };

  let pendingNavigationPath = null;

  const showForNavigation = pathname => {
    clearNavigationTimer();
    if (typeof pathname === "string") pendingNavigationPath = pathname;
    navigationShowTimer = window.setTimeout(() => {
      navigationShowTimer = null;
      show(pendingNavigationPath || window.location.pathname);
      navigationTimer = window.setTimeout(hide, NAVIGATION_TIMEOUT);
    }, NAVIGATION_SHOW_DELAY);
  };

  const hide = () => {
    clearNavigationTimer();
    pendingNavigationPath = null;
    const overlay = getOverlay();
    overlay.classList.add("is-hidden");
    overlay.setAttribute("aria-hidden", "true");
    document.documentElement.classList.remove("page-loader-active");
  };

  const finishInitialLoad = () => {
    if (initialLoadFinished) return;
    initialLoadFinished = true;
    if (fallbackTimer) window.clearTimeout(fallbackTimer);
    hide();
  };

  const isNavigableInternalLink = anchor => {
    if (!anchor || (anchor.target && anchor.target !== "_self")) return false;
    if (anchor.hasAttribute("download")) return false;
    if (anchor.origin !== window.location.origin) return false;
    if (anchor.protocol !== "http:" && anchor.protocol !== "https:") return false;

    const current = new URL(window.location.href);
    const target = new URL(anchor.href, window.location.href);
    return target.pathname !== current.pathname || target.search !== current.search;
  };

  const isSkeletonImageCandidate = image => {
    if (image.closest(`#${OVERLAY_ID}, .logo, .brand, .login-card-mark`)) return false;
    return Boolean(
      image.getAttribute("loading") === "lazy"
      || image.src.startsWith("http")
      || image.matches(".gallery-image-wrap img, .mandate-portrait-image, .atlas-book-card-image")
    );
  };

  const prepareImageSkeleton = image => {
    if (!(image instanceof HTMLImageElement) || !isSkeletonImageCandidate(image)) return;
    image.classList.add("page-skeleton-image");

    const markLoaded = () => {
      image.classList.remove("is-loading");
      image.classList.add("is-loaded");
    };
    const markFailed = () => {
      image.classList.remove("is-loading");
      image.classList.add("is-error");
    };

    if (image.complete) {
      if (image.naturalWidth > 0) markLoaded();
      else markFailed();
      return;
    }

    if (image.classList.contains("is-loading")) return;
    image.classList.remove("is-error", "is-loaded");
    image.classList.add("is-loading");
    image.addEventListener("load", markLoaded, { once: true });
    image.addEventListener("error", markFailed, { once: true });
  };

  const refreshSkeletons = () => {
    skeletonRefreshQueued = false;
    document.querySelectorAll("img").forEach(prepareImageSkeleton);

    document.querySelectorAll(".data-loading, .catalog-loading, #tax-history").forEach(element => {
      const isLoading = element.matches(".data-loading, .catalog-loading")
        || element.getAttribute("aria-busy") === "true";
      element.classList.toggle("page-skeleton-block", isLoading);
    });

    document.querySelectorAll("[data-meter-value], [data-meter-rate], [data-meter-compact], [data-meter-share]")
      .forEach(element => {
        const isLoading = element.closest("[aria-busy='true']");
        element.classList.toggle("page-skeleton-value", Boolean(isLoading));
      });

    document.querySelectorAll("[data-meter-status], #economy-chart-status").forEach(element => {
      const isLoading = element.matches("[data-state='loading']")
        || /carregando|loading/i.test(element.textContent || "");
      element.classList.toggle("page-skeleton-line", isLoading);
    });

    document.querySelectorAll("#economy-history-chart").forEach(chart => {
      const isLoading = /carregando|loading/i.test(chart.textContent || "") && !chart.querySelector("path, polyline, line");
      chart.classList.toggle("page-skeleton-chart", isLoading);
    });
  };

  const queueSkeletonRefresh = () => {
    if (skeletonRefreshQueued) return;
    skeletonRefreshQueued = true;
    window.requestAnimationFrame(refreshSkeletons);
  };

  // Só cobre a página enquanto o HTML ainda está sendo lido; depois disso o
  // conteúdo aparece e os skeletons indicam o que ainda carrega.
  if (document.readyState === "loading") {
    show();
    document.addEventListener("DOMContentLoaded", finishInitialLoad, { once: true });
  } else {
    finishInitialLoad();
  }
  refreshSkeletons();

  const skeletonObserver = new MutationObserver(queueSkeletonRefresh);
  skeletonObserver.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["aria-busy", "data-state", "loading", "src"]
  });

  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target instanceof Element)) return;

    const anchor = event.target.closest("a");
    if (!isNavigableInternalLink(anchor)) return;
    // Decide depois que todos os handlers rodaram: cards e fichas usam links
    // reais, mas abrem o conteúdo na própria página com preventDefault().
    window.setTimeout(() => {
      if (!event.defaultPrevented) showForNavigation(anchor.pathname);
    }, 0);
  }, true);

  window.addEventListener("beforeunload", () => showForNavigation());
  window.addEventListener("pageshow", event => {
    // Voltar/avançar pode restaurar a página do cache com o overlay da saída.
    if (event.persisted) {
      pendingNavigationPath = null;
      hide();
    }
    finishInitialLoad();
  });

  if (!initialLoadFinished) fallbackTimer = window.setTimeout(finishInitialLoad, FALLBACK_TIMEOUT);

  window.pageLoader = Object.freeze({ show: () => show(), hide, ready: finishInitialLoad });
  window.pageSkeleton = Object.freeze({ refresh: refreshSkeletons });
})();
