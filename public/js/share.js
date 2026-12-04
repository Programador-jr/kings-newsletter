/* Compartilhar notícias e edições — botão e painel (<dialog>) com destino
   e formato. `kind: 'edition'` identifica o compartilhamento de uma edição.

     const button = window.KingsShare.button({
       title, summary, context, contextLabel, source, sourceUrl,
       category, kicker, kind, url
     });

   Formatos: só o link; título + link; título, resumo e link (texto pronto
   para colar); e um cartão em PNG desenhado no <canvas>, sem dependências. */
(() => {
  if (window.KingsShare) return;

  const SITE_NAME = "King's Newsletter";
  const SITE_HOST = 'kingsnewsletter.com';
  const FORMAT_KEY = 'kn-share-format';
  const IMAGE_STYLE_KEY = 'kn-share-image-style';
  const IMAGE_COLOR_MODE_KEY = 'kn-share-image-color-mode';
  const IMAGE_STYLES = [
    ['newspaper', 'Jornal'],
    ['editorial', 'Editorial']
  ];
  const IMAGE_COLOR_MODES = [
    ['theme', 'Seguir tema'],
    ['original', 'Design original']
  ];
  const FORMATS = [
    ['link', 'Só o link'],
    ['title', 'Título + link'],
    ['full', 'Título, resumo e link'],
    ['image', 'Imagem']
  ];

  /* Ícones SVG (Font Awesome Free, CC BY 4.0): o subset de fontes do site
     não traz os logotipos das redes. */
  const ICONS = {
    share: ['0 0 448 512', 'M352 224c53 0 96-43 96-96s-43-96-96-96s-96 43-96 96c0 4 .2 8 .7 11.9l-94.1 47C145.4 170.2 121.9 160 96 160c-53 0-96 43-96 96s43 96 96 96c25.9 0 49.4-10.2 66.6-26.9l94.1 47c-.5 3.9-.7 7.8-.7 11.9c0 53 43 96 96 96s96-43 96-96s-43-96-96-96c-25.9 0-49.4 10.2-66.6 26.9l-94.1-47c.5-3.9 .7-7.8 .7-11.9s-.2-8-.7-11.9l94.1-47C302.6 213.8 326.1 224 352 224z'],
    whatsapp: ['0 0 448 512', 'M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z'],
    x: ['0 0 512 512', 'M389.2 48h70.6L305.6 224.2 487 464H345L233.7 318.6 106.5 464H35.8L200.7 275.5 26.8 48H172.4L272.9 180.9 389.2 48zM364.4 421.8h39.1L151.1 88h-42L364.4 421.8z'],
    facebook: ['0 0 320 512', 'M279.14 288l14.22-92.66h-88.91v-60.13c0-25.35 12.42-50.06 52.24-50.06h40.42V6.26S260.43 0 225.36 0c-73.22 0-121.08 44.38-121.08 124.72v70.62H22.89V288h81.39v224h100.17V288z'],
    telegram: ['0 0 496 512', 'M248,8C111.033,8,0,119.033,0,256S111.033,504,248,504,496,392.967,496,256,384.967,8,248,8ZM362.952,176.66c-3.732,39.215-19.881,134.378-28.1,178.3-3.476,18.584-10.322,24.816-16.948,25.425-14.4,1.326-25.338-9.517-39.287-18.661-21.827-14.308-34.158-23.215-55.346-37.177-24.485-16.135-8.612-25,5.342-39.5,3.652-3.793,67.107-61.51,68.335-66.746.153-.655.3-3.1-1.154-4.384s-3.59-.849-5.135-.5q-3.283.746-104.608,69.142-14.845,10.194-26.894,9.934c-8.855-.191-25.888-5.006-38.551-9.123-15.531-5.048-27.875-7.717-26.8-16.291q.84-6.7,18.45-13.7,108.446-47.248,144.628-62.3c68.872-28.647,83.183-33.623,92.511-33.789,2.052-.034,6.639.474,9.61,2.885a10.452,10.452,0,0,1,3.53,6.716A43.765,43.765,0,0,1,362.952,176.66Z'],
    linkedin: ['0 0 448 512', 'M100.28 448H7.4V148.9h92.88zM53.79 108.1C24.09 108.1 0 83.5 0 53.8a53.79 53.79 0 0 1 107.58 0c0 29.7-24.1 54.3-53.79 54.3zM447.9 448h-92.68V302.4c0-34.7-.7-79.2-48.29-79.2-48.29 0-55.69 37.7-55.69 76.7V448h-92.78V148.9h89.08v40.8h1.3c12.4-23.5 42.69-48.3 87.88-48.3 94 0 111.28 61.9 111.28 142.3V448z'],
    email: ['0 0 512 512', 'M48 64C21.5 64 0 85.5 0 112c0 15.1 7.1 29.3 19.2 38.4L236.8 313.6c11.4 8.5 27 8.5 38.4 0L492.8 150.4c12.1-9.1 19.2-23.3 19.2-38.4c0-26.5-21.5-48-48-48H48zM0 176V384c0 35.3 28.7 64 64 64H448c35.3 0 64-28.7 64-64V176L294.4 339.2c-22.8 17.1-54 17.1-76.8 0L0 176z'],
    copy: ['0 0 640 512', 'M579.8 267.7c56.5-56.5 56.5-148 0-204.5c-50-50-128.8-56.5-186.3-15.4l-1.6 1.1c-14.4 10.3-17.7 30.3-7.4 44.6s30.3 17.7 44.6 7.4l1.6-1.1c32.1-22.9 76-19.3 103.8 8.6c31.5 31.5 31.5 82.5 0 114L422.3 334.8c-31.5 31.5-82.5 31.5-114 0c-27.9-27.9-31.5-71.8-8.6-103.8l1.1-1.6c10.3-14.4 6.9-34.4-7.4-44.6s-34.4-6.9-44.6 7.4l-1.1 1.6C206.5 251.2 213 330 263 380c56.5 56.5 148 56.5 204.5 0L579.8 267.7zM60.2 244.3c-56.5 56.5-56.5 148 0 204.5c50 50 128.8 56.5 186.3 15.4l1.6-1.1c14.4-10.3 17.7-30.3 7.4-44.6s-30.3-17.7-44.6-7.4l-1.6 1.1c-32.1 22.9-76 19.3-103.8-8.6C74 372 74 321 105.5 289.5L217.7 177.2c31.5-31.5 82.5-31.5 114 0c27.9 27.9 31.5 71.8 8.6 103.9l-1.1 1.6c-10.3 14.4-6.9 34.4 7.4 44.6s34.4 6.9 44.6-7.4l1.1-1.6C433.5 260.8 427 182 377 132c-56.5-56.5-148-56.5-204.5 0L60.2 244.3z'],
    native: ['0 0 448 512', 'M246.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-128 128c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L192 109.3V320c0 17.7 14.3 32 32 32s32-14.3 32-32V109.3l73.4 73.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-128-128zM64 352c0-17.7-14.3-32-32-32s-32 14.3-32 32v64c0 53 43 96 96 96H352c53 0 96-43 96-96V352c0-17.7-14.3-32-32-32s-32 14.3-32 32v64c0 17.7-14.3 32-32 32H96c-17.7 0-32-14.3-32-32V352z'],
    download: ['0 0 512 512', 'M288 32c0-17.7-14.3-32-32-32s-32 14.3-32 32V274.7l-73.4-73.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l128 128c12.5 12.5 32.8 12.5 45.3 0l128-128c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L288 274.7V32zM64 352c-35.3 0-64 28.7-64 64v32c0 35.3 28.7 64 64 64H448c35.3 0 64-28.7 64-64V416c0-35.3-28.7-64-64-64H346.5l-45.3 45.3c-25 25-65.5 25-90.5 0L165.5 352H64zm368 56a24 24 0 1 1 0 48 24 24 0 1 1 0-48z'],
    check: ['0 0 448 512', 'M438.6 105.4c12.5 12.5 12.5 32.8 0 45.3l-256 256c-12.5 12.5-32.8 12.5-45.3 0l-128-128c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0L160 338.7 393.4 105.4c12.5-12.5 32.8-12.5 45.3 0z'],
    close: ['0 0 384 512', 'M342.6 150.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L192 210.7 86.6 105.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L146.7 256 41.4 361.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L192 301.3 297.4 406.6c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L237.3 256 342.6 150.6z']
  };

  const SVG_NS = 'http://www.w3.org/2000/svg';

  const svgIcon = name => {
    const [viewBox, d] = ICONS[name];
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.classList.add('share-icon');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'currentColor');
    svg.append(path);
    return svg;
  };

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null && text !== '') node.textContent = String(text);
    return node;
  };

  const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();

  /* Texto corrido sem marcadores de lista nem a pergunta de abertura. */
  const prose = value => String(value ?? '')
    .split(/\r?\n/)
    .map(line => line.trim().replace(/^[*•\-–]\s+/, ''))
    .filter(line => line && !(line.length <= 90 && /\?$/.test(line)))
    .join(' ');

  const truncate = (text, max) => {
    const value = clean(text);
    if (value.length <= max) return value;
    const cut = value.slice(0, max - 1);
    const space = cut.lastIndexOf(' ');
    return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[,;:.\s]+$/, '') + '…';
  };

  const readFormat = () => {
    try {
      const saved = localStorage.getItem(FORMAT_KEY);
      return FORMATS.some(([key]) => key === saved) ? saved : 'title';
    } catch {
      return 'title';
    }
  };

  const readImageStyle = () => {
    try {
      const saved = localStorage.getItem(IMAGE_STYLE_KEY);
      return IMAGE_STYLES.some(([key]) => key === saved) ? saved : 'newspaper';
    } catch {
      return 'newspaper';
    }
  };

  // Cada estilo guarda a própria escolha de cores. O Jornal começa no design
  // original (papel creme); o Editorial começa seguindo o tema.
  const IMAGE_COLOR_MODE_DEFAULTS = { newspaper: 'original', editorial: 'theme' };
  const imageColorModeKey = style => (style === 'editorial' ? IMAGE_COLOR_MODE_KEY : IMAGE_COLOR_MODE_KEY + '-' + style);
  const readImageColorMode = style => {
    try {
      const saved = localStorage.getItem(imageColorModeKey(style));
      return IMAGE_COLOR_MODES.some(([key]) => key === saved) ? saved : IMAGE_COLOR_MODE_DEFAULTS[style];
    } catch {
      return IMAGE_COLOR_MODE_DEFAULTS[style];
    }
  };

  const saveFormat = value => {
    try { localStorage.setItem(FORMAT_KEY, value); } catch { /* armazenamento indisponível */ }
  };

  const saveImageStyle = value => {
    try { localStorage.setItem(IMAGE_STYLE_KEY, value); } catch { /* armazenamento indisponível */ }
  };

  const saveImageColorMode = (style, value) => {
    try { localStorage.setItem(imageColorModeKey(style), value); } catch { /* armazenamento indisponível */ }
  };

  const slugify = value => clean(value).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'noticia';

  /* ---------------------------------------------------------------- */
  /* Textos por formato e URLs de cada destino                          */
  /* ---------------------------------------------------------------- */

  // Corpo sem o link (para destinos que recebem o link em campo próprio).
  const bodyOf = (story, format) => {
    if (format === 'title') return story.title;
    if (format !== 'full') return '';
    const parts = [story.title];
    const summary = truncate(prose(story.summary), 420);
    if (summary) parts.push(summary);
    const context = truncate(prose(story.context), 320);
    if (context) parts.push((story.contextLabel || 'Contexto') .replace(/[?:]\s*$/, '') + ': ' + context);
    if (story.source) parts.push('Fonte: ' + story.source);
    return parts.join('\n\n');
  };

  const fullText = (story, format) => {
    const body = bodyOf(story, format);
    if (!body) return story.url;
    return body + (format === 'full' ? '\n\nLeia no ' + SITE_NAME + ': ' : '\n') + story.url;
  };

  // Texto para o X: título (e, no formato completo, o começo do resumo) dentro de 280 caracteres.
  const tweetText = (story, format) => {
    if (format === 'link') return '';
    if (format === 'title') return truncate(story.title, 250);
    const summary = prose(story.summary);
    const base = clean(story.title);
    const room = 250 - base.length - 2;
    return room > 40 && summary ? base + '\n\n' + truncate(summary, room) : truncate(base, 250);
  };

  const q = params => Object.entries(params)
    .filter(([, value]) => value)
    .map(([key, value]) => key + '=' + encodeURIComponent(value))
    .join('&');

  const targetsFor = (story, format) => {
    const text = fullText(story, format);
    const body = bodyOf(story, format);
    return {
      whatsapp: 'https://wa.me/?' + q({ text }),
      x: 'https://twitter.com/intent/tweet?' + q({ text: tweetText(story, format), url: story.url }),
      facebook: 'https://www.facebook.com/sharer/sharer.php?' + q({ u: story.url }),
      telegram: 'https://t.me/share/url?' + q({ url: story.url, text: body }),
      linkedin: 'https://www.linkedin.com/sharing/share-offsite/?' + q({ url: story.url }),
      email: 'mailto:?' + q({ subject: story.title + ' | ' + SITE_NAME, body: text }).replace(/\+/g, '%20')
    };
  };

  /* ---------------------------------------------------------------- */
  /* Cartão em imagem (canvas)                                          */
  /* ---------------------------------------------------------------- */

  const CARD_W = 1080;
  const CARD_H = 1350;

  const HEAD_FONT = '"Space Grotesk", Arial, sans-serif';
  const TEXT_FONT = '"IBM Plex Sans", Arial, sans-serif';
  const SANS_FONT = '"IBM Plex Sans", Arial, sans-serif';

  // Paleta de jornal impresso: papel creme envelhecido e tinta quase preta.
  // É o design original do Jornal; em "Seguir tema" ele usa os tokens do site.
  const PAPER = '#efe8d8';
  const INK = '#1b1a17';
  const MUTED_INK = '#4d4a42';
  const NEWSPAPER_PALETTE = {
    primary: INK,
    paper: PAPER,
    text: INK,
    muted: MUTED_INK,
    border: INK,
    separator: 'rgba(27, 26, 23, 0.4)',
    photoOverlay: 'rgba(239, 232, 216, 0.55)',
    photoBorder: 'rgba(27, 26, 23, 0.7)'
  };
  const getNewspaperPalette = colorMode => {
    if (colorMode === 'original') return NEWSPAPER_PALETTE;
    const theme = getImagePalette('theme', 'newspaper');
    return {
      ...theme,
      paper: theme.dark ? theme.surface : PAPER,
      separator: theme.border,
      photoOverlay: theme.dark ? 'rgba(0, 0, 0, 0.16)' : 'rgba(239, 232, 216, 0.55)',
      photoBorder: theme.border
    };
  };
  const ORIGINAL_PALETTES = {
    editorial: {
      light: {
        dark: false,
        primary: '#075b52',
        surface: '#ffffff',
        paper: '#ffffff',
        text: '#20302d',
        muted: '#647671',
        border: '#d9e3e1',
        photoSurface: '#e7eeec',
        softSurface: '#e3ecea'
      },
      dark: {
        dark: true,
        primary: '#34a89a',
        surface: '#000000',
        paper: '#000000',
        text: '#ffffff',
        muted: '#a1a6af',
        border: '#30363d',
        photoSurface: '#111111',
        softSurface: '#13231f'
      }
    }
  };
  const parseHex = value => {
    const match = String(value).trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!match) return null;
    const hex = match[1].length === 3 ? [...match[1]].map(char => char + char).join('') : match[1];
    return [0, 2, 4].map(index => Number.parseInt(hex.slice(index, index + 2), 16));
  };
  const mixColors = (foreground, background, opacity) => {
    const first = parseHex(foreground);
    const second = parseHex(background);
    if (!first || !second) return background;
    return 'rgb(' + first.map((channel, index) => Math.round(channel * opacity + second[index] * (1 - opacity))).join(', ') + ')';
  };
  const getImagePalette = (colorMode, style) => {
    const root = document.documentElement;
    const styles = window.getComputedStyle(root);
    const dark = root.getAttribute('data-theme') === 'dark';
    if (colorMode === 'original') return ORIGINAL_PALETTES[style][dark ? 'dark' : 'light'];
    const read = (token, fallback) => styles.getPropertyValue(token).trim() || fallback;
    const surface = read('--bg-container', dark ? '#000000' : '#ffffff');
    const primary = read('--primary', '#064e46');
    return {
      dark,
      primary,
      surface,
      text: read('--text-main', dark ? '#ffffff' : '#1c2d2a'),
      muted: read('--text-muted', dark ? '#a1a6af' : '#536762'),
      border: read('--border', dark ? '#30363d' : '#d8e5e1'),
      softSurface: mixColors(primary, surface, dark ? 0.25 : 0.1)
    };
  };

  const wrapLines = (ctx, text, maxWidth, maxLines) => {
    const words = clean(text).split(' ').filter(Boolean);
    const lines = [];
    let line = '';
    for (let i = 0; i < words.length; i += 1) {
      const attempt = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(attempt).width <= maxWidth || !line) {
        line = attempt;
        continue;
      }
      lines.push(line);
      line = words[i];
      if (lines.length === maxLines) {
        line = '';
        break;
      }
    }
    if (line) lines.push(line);
    const truncated = lines.length > maxLines || lines.join(' ').length < clean(text).length;
    const result = lines.slice(0, maxLines);
    if (truncated && result.length) result[result.length - 1] = withEllipsis(ctx, result[result.length - 1], maxWidth);
    return result;
  };

  const withEllipsis = (ctx, text, maxWidth) => {
    let last = text;
    while (last && ctx.measureText(last + '…').width > maxWidth) last = last.replace(/\s*\S+$/, '');
    return last.replace(/[,;:.\s]+$/, '') + '…';
  };

  // Devolve o texto inteiro quando cabe; só corta com reticências se passar da largura.
  const fitText = (ctx, text, maxWidth, spacing = 0) => {
    const value = clean(text);
    const widthOf = candidate => spacedWidth(ctx, candidate, spacing);
    if (widthOf(value) <= maxWidth) return value;
    let cut = value;
    while (cut.length > 1 && widthOf(cut + '…') > maxWidth) cut = cut.slice(0, -1);
    return cut.replace(/[,;:.\s]+$/, '') + '…';
  };

  // Rótulo do número e data da edição para o cabeçalho dos cartões editoriais.
  const issueLine = story => {
    const edition = editionNumberOf(story);
    const date = editionDateOf(story);
    const parts = [edition ? 'Edição #' + edition.padStart(3, '0') : 'Edição digital'];
    if (date) parts.push(new Intl.DateTimeFormat('pt-BR').format(date));
    return parts.join(' • ');
  };

  const loadFonts = async () => {
    if (!document.fonts?.load) return;
    await Promise.all([
      document.fonts.load('700 76px "Space Grotesk"'),
      document.fonts.load('700 60px "Playfair Display"'),
      document.fonts.load('400 34px "IBM Plex Sans"'),
      document.fonts.load('700 26px "IBM Plex Sans"')
    ]).catch(() => {});
  };

  const CROWN_URL = '/assets/brand/kings-newsletter-crown.png';

  // Pinta uma imagem de uma cor só (silhueta) na cor pedida, mantendo a transparência.
  const tintedImage = (img, w, h, color) => {
    const layer = document.createElement('canvas');
    layer.width = Math.max(1, Math.round(w));
    layer.height = Math.max(1, Math.round(h));
    const layerCtx = layer.getContext('2d');
    layerCtx.drawImage(img, 0, 0, layer.width, layer.height);
    layerCtx.globalCompositeOperation = 'source-in';
    layerCtx.fillStyle = color;
    layerCtx.fillRect(0, 0, layer.width, layer.height);
    return layer;
  };

  /* As fotos das notícias ficam no R2. Carregá-las pelo domínio da newsletter
     usa a rota /media já existente e evita que a política CORS do bucket
     contamine o canvas e impeça a exportação do PNG. */
  const imageCache = new Map();

  const imageSourceForCanvas = src => {
    if (!src) return '';
    try {
      const url = new URL(src, window.location.href);
      if (url.origin === window.location.origin) return url.href;
      // Fotos no R2 (news/<hash>.<ext>, external/...): a rota /media encaminha
      // o caminho ao mesmo bucket, em same-origin.
      if (/\.r2\.dev$/i.test(url.hostname)) return window.location.origin + '/media' + url.pathname + url.search;
      // Fotos de arquivo em sites de terceiros não enviam CORS: passam pelo
      // repasse do próprio site para não bloquear a exportação do PNG.
      if (url.protocol === 'https:') return window.location.origin + '/api/share-image?url=' + encodeURIComponent(url.href);
    } catch {
      // Mantém a URL original para que o carregamento reporte a falha normalmente.
    }
    return src;
  };

  const loadImage = src => {
    const imageSrc = imageSourceForCanvas(src);
    if (!imageSrc) return Promise.resolve(null);
    if (imageCache.has(imageSrc)) return imageCache.get(imageSrc);
    const promise = new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'strict-origin-when-cross-origin';
      const timer = window.setTimeout(() => resolve(null), 8000);
      img.onload = () => {
        window.clearTimeout(timer);
        try {
          const probe = document.createElement('canvas');
          probe.width = 1;
          probe.height = 1;
          const pctx = probe.getContext('2d');
          pctx.drawImage(img, 0, 0, 1, 1);
          pctx.getImageData(0, 0, 1, 1);
          resolve(img.naturalWidth ? img : null);
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => {
        window.clearTimeout(timer);
        resolve(null);
      };
      img.src = imageSrc;
    });
    imageCache.set(imageSrc, promise);
    // Falha ou demora não fica em cache: a próxima abertura tenta de novo.
    promise.then(img => { if (!img) imageCache.delete(imageSrc); });
    return promise;
  };

  // Pseudoaleatório com semente: a textura do papel sai igual a cada geração.
  const seeded = seed => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const hashOf = text => [...String(text)].reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) | 0, 7);

  // Texto com espaçamento entre letras desenhado à mão (ctx.letterSpacing
  // ainda não existe em todos os navegadores).
  const spacedWidth = (ctx, text, spacing) => [...text].reduce((sum, char) => sum + ctx.measureText(char).width + spacing, -spacing);

  const drawSpaced = (ctx, text, x, y, spacing, align = 'left') => {
    const total = spacedWidth(ctx, text, spacing);
    let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    const previousAlign = ctx.textAlign;
    ctx.textAlign = 'left';
    [...text].forEach(char => {
      ctx.fillText(char, cursor, y);
      cursor += ctx.measureText(char).width + spacing;
    });
    ctx.textAlign = previousAlign;
    return total;
  };

  const rule = (ctx, x1, x2, y, weight, palette) => {
    ctx.fillStyle = weight > 1 ? palette.primary : palette.border;
    ctx.fillRect(x1, Math.round(y), x2 - x1, weight);
  };

  const editionNumberOf = story => {
    const match = clean(story.kicker).match(/(?:n[º°o.]|#)\s*0*(\d+)/i);
    return match ? match[1] : '';
  };

  // Data da edição: da etiqueta (dd/mm/aaaa) ou do permalink (?date= / ?data=).
  const editionDateOf = story => {
    const candidates = [clean(story.kicker)];
    try {
      const url = new URL(story.url, window.location.origin);
      candidates.push(url.searchParams.get('date') || '', url.searchParams.get('data') || '');
    } catch { /* permalink inválido: só a etiqueta */ }
    for (const value of candidates) {
      let match = value.match(/(\d{2})\/(\d{2})\/(\d{4})/);
      let date = null;
      if (match) date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]), 12);
      else if ((match = value.match(/(\d{4})-(\d{2})-(\d{2})/))) date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
      if (date && !Number.isNaN(date.getTime())) return date;
    }
    return null;
  };

  const longDate = date => new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(date);

  // Primeira frase do resumo vira a linha fina; o restante segue nas colunas.
  const splitDeck = summary => {
    const text = clean(summary);
    if (!text) return ['', ''];
    const match = text.match(/^(.{40,220}?[.!?])\s+(?=[A-ZÀ-Ý0-9"“])/);
    if (match) return [match[1], text.slice(match[0].length)];
    if (text.length <= 220) return [text, ''];
    return [truncate(text, 200), ''];
  };

  /* Quebra os parágrafos em linhas para colunas de largura fixa. As primeiras
     linhas do primeiro parágrafo abrem espaço para a capitular. */
  const layoutColumnText = (ctx, paragraphs, colWidth, dropCap) => {
    const lines = [];
    paragraphs.forEach((paragraph, pIndex) => {
      const words = clean(paragraph).split(' ').filter(Boolean);
      if (pIndex === 0 && dropCap) {
        words.shift();
        if (dropCap.rest) words.unshift(dropCap.rest);
      }
      let line = [];
      let indent = pIndex > 0 ? 26 : 0;
      const offsetNow = () => (pIndex === 0 && dropCap && lines.length < dropCap.lines ? dropCap.width : indent);
      const push = last => {
        const offset = offsetNow();
        lines.push({ words: line, offset, width: colWidth - offset, last });
        indent = 0;
        line = [];
      };
      words.forEach(word => {
        if (line.length && ctx.measureText([...line, word].join(' ')).width > colWidth - offsetNow()) push(false);
        line.push(word);
      });
      if (line.length) push(true);
    });
    return lines;
  };

  // Linha justificada; se os espaços ficarem largos demais, alinha à esquerda.
  const drawTextLine = (ctx, line, x, y) => {
    const text = line.words.join(' ');
    const startX = x + line.offset;
    if (line.last || line.words.length < 2) {
      ctx.fillText(text, startX, y);
      return;
    }
    const wordsWidth = line.words.reduce((sum, word) => sum + ctx.measureText(word).width, 0);
    const gap = (line.width - wordsWidth) / (line.words.length - 1);
    if (gap > ctx.measureText(' ').width * 2.6) {
      ctx.fillText(text, startX, y);
      return;
    }
    let cursor = startX;
    line.words.forEach(word => {
      ctx.fillText(word, cursor, y);
      cursor += ctx.measureText(word).width + gap;
    });
  };

  /* Texto corrido em colunas (com capitular, fio vertical entre colunas e
     reticências se não couber). Procura o maior corpo de letra que caiba. */
  const drawColumns = (ctx, paragraphs, box, palette) => {
    const { x, y, width, height, columns, gutter } = box;
    if (!paragraphs.length || height < 60) return 0;
    const colWidth = (width - gutter * (columns - 1)) / columns;
    let chosen = null;
    for (let size = box.maxSize || 26; size >= (box.minSize || 19); size -= 1) {
      const lineHeight = Math.round(size * 1.4);
      const maxLines = Math.floor(height / lineHeight);
      if (maxLines < 3) continue;
      ctx.font = '700 ' + Math.round(lineHeight * 3 - size * 0.42) + 'px ' + HEAD_FONT;
      const first = clean(paragraphs[0]);
      const capLetter = first.charAt(0);
      const capWidth = /[A-Za-zÀ-ÿ0-9]/.test(capLetter) ? ctx.measureText(capLetter).width + 10 : 0;
      ctx.font = '400 ' + size + 'px ' + TEXT_FONT;
      const firstWord = first.split(' ')[0] || '';
      const dropCap = capWidth ? { letter: capLetter, rest: firstWord.slice(1), lines: 3, width: capWidth } : null;
      const lines = layoutColumnText(ctx, paragraphs, colWidth, dropCap);
      chosen = { size, lineHeight, maxLines, lines, dropCap };
      if (lines.length <= maxLines * columns) break;
    }
    if (!chosen) return 0;
    const { size, lineHeight, maxLines, dropCap } = chosen;
    let { lines } = chosen;
    const capacity = maxLines * columns;
    if (lines.length > capacity) {
      lines = lines.slice(0, capacity);
      const last = lines[capacity - 1];
      ctx.font = '400 ' + size + 'px ' + TEXT_FONT;
      const text = withEllipsis(ctx, last.words.join(' ') + ' …', last.width);
      lines[capacity - 1] = { ...last, words: text.split(' '), last: true };
    }
    // Colunas equilibradas: o texto curto se divide por igual.
    const perColumn = Math.min(maxLines, Math.max(Math.ceil(lines.length / columns), dropCap ? Math.min(dropCap.lines, lines.length) : 0));
    ctx.textBaseline = 'alphabetic';
    for (let col = 0; col < columns; col += 1) {
      const colLines = lines.slice(col * perColumn, (col + 1) * perColumn);
      if (!colLines.length) break;
      const colX = x + col * (colWidth + gutter);
      ctx.fillStyle = palette.text;
      ctx.font = '400 ' + size + 'px ' + TEXT_FONT;
      colLines.forEach((line, index) => drawTextLine(ctx, line, colX, y + size + index * lineHeight));
      if (col > 0) {
        ctx.fillStyle = palette.separator || palette.border;
        ctx.fillRect(Math.round(colX - gutter / 2), y, 1, perColumn * lineHeight - lineHeight * 0.3);
      }
    }
    if (dropCap) {
      ctx.fillStyle = palette.primary;
      ctx.font = '700 ' + Math.round(lineHeight * 3 - size * 0.42) + 'px ' + HEAD_FONT;
      ctx.fillText(dropCap.letter, x - 2, y + size + lineHeight * 2);
    }
    return perColumn * lineHeight;
  };

  // Foto cobrindo a área (corte central), com tratamento de impressão em papel.
  const drawPrintedPhoto = (ctx, img, x, y, w, h, palette) => {
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const sw = w / scale;
    const sh = h / scale;
    const sx = (img.naturalWidth - sw) / 2;
    const sy = (img.naturalHeight - sh) / 2;
    ctx.save();
    if ('filter' in ctx) ctx.filter = 'grayscale(0.35) sepia(0.18) contrast(1.06) brightness(0.97)';
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    ctx.restore();
    // Tinta absorvida pelo papel: a cor do papel "multiplica" a foto.
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = palette.photoOverlay;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    ctx.strokeStyle = palette.photoBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  };

  const drawPaper = (ctx, seed, palette) => {
    ctx.fillStyle = palette.paper;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    const random = seeded(seed);
    // Fibras e pontos de impressão.
    for (let i = 0; i < 9000; i += 1) {
      const inkSpeck = random() < 0.7;
      ctx.fillStyle = palette.dark
        ? inkSpeck
          ? 'rgba(255, 255, 255, ' + (0.015 + random() * 0.025) + ')'
          : 'rgba(0, 0, 0, ' + (0.03 + random() * 0.04) + ')'
        : inkSpeck
          ? 'rgba(80, 64, 36, ' + (0.03 + random() * 0.05) + ')'
          : 'rgba(255, 252, 244, ' + (0.15 + random() * 0.25) + ')';
      ctx.fillRect(random() * CARD_W, random() * CARD_H, 1 + random() * 1.6, 1 + random() * 1.2);
    }
    ctx.strokeStyle = palette.dark ? 'rgba(255, 255, 255, 0.025)' : 'rgba(90, 72, 40, 0.06)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 140; i += 1) {
      const x = random() * CARD_W;
      const y = random() * CARD_H;
      const angle = random() * Math.PI;
      const length = 6 + random() * 18;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
      ctx.stroke();
    }
  };

  // Bordas amareladas e a dobra horizontal do jornal, por cima de tudo.
  const drawAging = (ctx, palette) => {
    if (palette.dark) return;
    const vignette = ctx.createRadialGradient(CARD_W / 2, CARD_H / 2, CARD_H * 0.35, CARD_W / 2, CARD_H / 2, CARD_H * 0.78);
    vignette.addColorStop(0, 'rgba(150, 115, 55, 0)');
    vignette.addColorStop(1, 'rgba(150, 115, 55, 0.2)');
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    const fold = Math.round(CARD_H * 0.5);
    const shade = ctx.createLinearGradient(0, fold - 26, 0, fold + 34);
    shade.addColorStop(0, 'rgba(120, 100, 70, 0)');
    shade.addColorStop(0.42, 'rgba(120, 100, 70, 0.09)');
    shade.addColorStop(0.5, 'rgba(120, 100, 70, 0.16)');
    shade.addColorStop(1, 'rgba(120, 100, 70, 0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, fold - 26, CARD_W, 60);
    ctx.restore();
    ctx.fillStyle = 'rgba(255, 253, 246, 0.35)';
    ctx.fillRect(0, fold + 2, CARD_W, 1);
  };

  // Código de barras de banca, gerado a partir da edição.
  const drawBarcode = (ctx, x, y, w, h, seed, palette) => {
    const random = seeded(seed);
    ctx.fillStyle = palette.text;
    let cursor = x;
    while (cursor < x + w - 3) {
      const bar = random() < 0.35 ? 3 : random() < 0.5 ? 2 : 1;
      ctx.fillRect(Math.round(cursor), y, bar, h);
      cursor += bar + 1 + Math.floor(random() * 3);
    }
  };

  const drawCard = async (story, colorMode) => {
    const palette = getNewspaperPalette(colorMode);
    const [photo, crown] = await Promise.all([loadImage(story.image?.url), loadImage(CROWN_URL), loadFonts()]);
    const canvas = document.createElement('canvas');
    canvas.width = CARD_W;
    canvas.height = CARD_H;
    const ctx = canvas.getContext('2d');
    const pad = 64;
    const right = CARD_W - pad;
    const width = right - pad;
    const seed = hashOf(story.title);
    const edition = editionNumberOf(story);
    const date = editionDateOf(story);

    drawPaper(ctx, seed, palette);
    ctx.textBaseline = 'alphabetic';

    // Orelhas acima do cabeçalho.
    ctx.fillStyle = palette.muted;
    ctx.font = '600 15px ' + SANS_FONT;
    drawSpaced(ctx, edition ? 'EDIÇÃO Nº ' + edition : 'EDIÇÃO DIGITAL', pad, 66, 3);
    drawSpaced(ctx, SITE_HOST.toUpperCase(), right, 66, 3, 'right');
    ctx.font = 'italic 400 18px ' + TEXT_FONT;
    ctx.textAlign = 'center';
    ctx.fillText('Notícias com contexto e fonte', CARD_W / 2, 66);
    ctx.textAlign = 'left';
    rule(ctx, pad, right, 82, 1, palette);

    // Nome do jornal: coroa do logotipo + King's Newsletter, como na navbar.
    let mastSize = 104;
    const crownGap = crown ? 20 : 0;
    let mastWidth = 0;
    let crownWidth = 0;
    let crownHeight = 0;
    while (mastSize > 60) {
      ctx.font = '700 ' + mastSize + 'px ' + HEAD_FONT;
      mastWidth = ctx.measureText("King's Newsletter").width;
      crownHeight = crown ? Math.round(mastSize * 0.86) : 0;
      crownWidth = crown ? Math.round(crownHeight * crown.naturalWidth / crown.naturalHeight) : 0;
      if (mastWidth + crownWidth + crownGap <= width - 20) break;
      mastSize -= 4;
    }
    const mastLeft = (CARD_W - (mastWidth + crownWidth + crownGap)) / 2;
    const mastBaseline = 186;
    if (crown) {
      ctx.drawImage(tintedImage(crown, crownWidth, crownHeight, palette.primary), mastLeft, mastBaseline - crownHeight + mastSize * 0.04);
    }
    ctx.fillStyle = palette.primary;
    ctx.font = '700 ' + mastSize + 'px ' + HEAD_FONT;
    ctx.fillText("King's Newsletter", mastLeft + crownWidth + crownGap, mastBaseline);

    // Linha de data entre fios duplos.
    rule(ctx, pad, right, 214, 4, palette);
    rule(ctx, pad, right, 222, 1, palette);
    ctx.fillStyle = palette.text;
    ctx.font = '600 15px ' + SANS_FONT;
    const dateText = date ? longDate(date).toUpperCase() : 'EDIÇÃO DIGITAL';
    drawSpaced(ctx, dateText, pad, 250, 2);
    ctx.fillStyle = palette.primary;
    drawSpaced(ctx, (story.category || 'Primeira página').toUpperCase(), right, 250, 2, 'right');
    rule(ctx, pad, right, 264, 1, palette);
    rule(ctx, pad, right, 269, 4, palette);

    // Manchete.
    const [deck, bodyStart] = splitDeck(prose(story.summary));
    const context = prose(story.context);
    const paragraphs = [bodyStart, context ? clean((story.contextLabel || 'Contexto').replace(/[?:]\s*$/, '')) + ': ' + context : '']
      .map(clean).filter(Boolean);
    const titleTop = 300;
    // Sem foto, a manchete ocupa mais da página, como numa capa só de texto.
    const maxTitleHeight = photo ? 300 : 470;
    let titleSize = photo ? 80 : 112;
    let titleLines = [];
    let titleLineHeight = 0;
    while (titleSize >= 46) {
      ctx.font = '700 ' + titleSize + 'px ' + HEAD_FONT;
      titleLines = wrapLines(ctx, story.title, width, 6);
      titleLineHeight = Math.round(titleSize * 1.08);
      if (titleLines.length * titleLineHeight <= maxTitleHeight || titleSize <= 46) break;
      titleSize -= 4;
    }
    ctx.fillStyle = palette.text;
    titleLines.forEach((line, index) => {
      ctx.fillText(line, pad, titleTop + titleSize * 0.92 + index * titleLineHeight);
    });
    let cursor = titleTop + titleLines.length * titleLineHeight + 16;

    // Linha fina em itálico.
    if (deck) {
      ctx.font = 'italic 400 30px ' + TEXT_FONT;
      ctx.fillStyle = palette.muted;
      const deckLines = wrapLines(ctx, deck, width, 3);
      deckLines.forEach((line, index) => ctx.fillText(line, pad, cursor + 34 + index * 40));
      cursor += 18 + deckLines.length * 40;
    }

    // Crédito da fonte.
    if (story.source) {
      ctx.fillStyle = palette.primary;
      ctx.font = '700 14px ' + SANS_FONT;
      drawSpaced(ctx, 'FONTE: ' + story.source.toUpperCase(), pad, cursor + 34, 2);
      cursor += 34;
    }
    cursor += 26;
    rule(ctx, pad, right, cursor, 1, palette);
    cursor += 24;

    // Rodapé.
    const footerTop = CARD_H - pad - 52;
    const contentBottom = footerTop - 22;

    const regionHeight = contentBottom - cursor;
    if (photo && regionHeight > 160) {
      const credit = clean(story.image?.credit);
      const captionHeight = credit ? 30 : 0;
      const textParagraphs = paragraphs.length ? paragraphs : [];
      const gutter = 36;
      const photoWidth = textParagraphs.length ? Math.round((width - gutter) * 0.6) : width;
      const photoHeight = regionHeight - captionHeight;
      drawPrintedPhoto(ctx, photo, pad, cursor, photoWidth, photoHeight, palette);
      if (credit) {
        ctx.fillStyle = palette.muted;
        ctx.font = 'italic 400 17px ' + TEXT_FONT;
        ctx.fillText(ctx.measureText(credit).width > photoWidth ? withEllipsis(ctx, credit, photoWidth) : credit, pad, cursor + photoHeight + 24);
      }
      if (textParagraphs.length) {
        const textX = pad + photoWidth + gutter;
        ctx.fillStyle = palette.border;
        ctx.fillRect(Math.round(textX - gutter / 2), cursor, 1, regionHeight);
        drawColumns(ctx, textParagraphs, { x: textX, y: cursor, width: right - textX, height: regionHeight, columns: 1, gutter: 0, maxSize: 24, minSize: 19 }, palette);
      }
    } else if (paragraphs.length) {
      drawColumns(ctx, paragraphs, { x: pad, y: cursor, width, height: regionHeight, columns: 2, gutter: 40, maxSize: 30, minSize: 20 }, palette);
    }

    // Rodapé: chamada para o site e código de barras de banca.
    rule(ctx, pad, right, footerTop, 1, palette);
    rule(ctx, pad, right, footerTop + 5, 3, palette);
    ctx.fillStyle = palette.primary;
    ctx.font = '700 17px ' + SANS_FONT;
    drawSpaced(ctx, story.kind === 'edition' ? 'LEIA A EDIÇÃO COMPLETA' : 'LEIA A MATÉRIA COMPLETA', pad, footerTop + 38, 2);
    ctx.font = 'italic 400 22px ' + TEXT_FONT;
    ctx.fillStyle = palette.muted;
    ctx.fillText(SITE_HOST, pad, footerTop + 64);
    drawBarcode(ctx, right - 150, footerTop + 20, 150, 32, seed + Number(edition || 0), palette);
    ctx.font = '500 11px ' + SANS_FONT;
    ctx.fillStyle = palette.text;
    drawSpaced(ctx, ('KN ' + (edition || '000').padStart(4, '0') + ' ' + String(Math.abs(seed) % 1000000).padStart(6, '0')), right - 75, footerTop + 66, 3, 'center');

    drawAging(ctx, palette);

    const blob = await new Promise(resolve => {
      try {
        canvas.toBlob(result => resolve(result), 'image/png');
      } catch {
        resolve(null);
      }
    });
    return { blob, photo: Boolean(photo) };
  };

  // Fundo, faixa de destaque e cabeçalho (marca + edição e data) dos cartões editoriais.
  const drawEditorialHeader = (ctx, story, palette, width, height, pad) => {
    ctx.fillStyle = palette.surface;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = palette.primary;
    ctx.fillRect(0, 0, width, 18);
    ctx.font = '700 29px ' + SANS_FONT;
    drawSpaced(ctx, SITE_NAME.toUpperCase(), pad, 108, 4);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 25px ' + SANS_FONT;
    ctx.textAlign = 'right';
    ctx.fillText(issueLine(story), width - pad, 108);
    ctx.textAlign = 'left';
  };

  const canvasBlob = canvas => new Promise(resolve => {
    try {
      canvas.toBlob(result => resolve(result), 'image/png');
    } catch {
      resolve(null);
    }
  });

  /* Capa de edição (resumo diário ou semanal) no estilo editorial: em vez da
     foto de uma notícia, traz o título da edição e a lista de manchetes. */
  const drawEditionCard = async (story, colorMode) => {
    const palette = getImagePalette(colorMode, 'editorial');
    await loadFonts();
    const width = 1080;
    const height = 1440;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const pad = 96;
    const right = width - pad;
    const contentWidth = right - pad;
    const { primary, text, muted, border, softSurface } = palette;
    const headlines = story.headlines || [];

    drawEditorialHeader(ctx, story, palette, width, height, pad);
    ctx.fillStyle = border;
    ctx.fillRect(pad, 140, contentWidth, 2);

    // Nome da publicação (ex.: O Dia em Perspectiva) como sobretítulo.
    let cursor = 222;
    ctx.fillStyle = primary;
    ctx.font = '700 26px ' + SANS_FONT;
    drawSpaced(ctx, fitText(ctx, (story.category || 'Edição').toUpperCase(), contentWidth, 3), pad, cursor, 3);
    cursor += 40;

    // Título da edição.
    let titleSize = 64;
    let titleLines = [];
    while (titleSize >= 42) {
      ctx.font = '700 ' + titleSize + 'px "Playfair Display", Georgia, serif';
      titleLines = wrapLines(ctx, story.title, contentWidth, 4);
      const fits = !titleLines.at(-1)?.endsWith('…') && titleLines.length * Math.round(titleSize * 1.08) <= 190;
      if (fits || titleSize === 42) break;
      titleSize -= 2;
    }
    const titleLineHeight = Math.round(titleSize * 1.08);
    ctx.fillStyle = text;
    titleLines.forEach((line, index) => ctx.fillText(line, pad, cursor + titleSize * 0.9 + index * titleLineHeight));
    cursor += titleLines.length * titleLineHeight + 26;
    ctx.fillStyle = primary;
    ctx.fillRect(pad, cursor, 120, 8);
    cursor += 54;

    // Linha de apresentação da edição.
    const intro = prose(story.intro);
    if (intro) {
      ctx.fillStyle = muted;
      ctx.font = '400 28px ' + SANS_FONT;
      const introLines = wrapLines(ctx, intro, contentWidth, 2);
      introLines.forEach((line, index) => ctx.fillText(line, pad, cursor + index * 40));
      cursor += introLines.length * 40 + 26;
    }

    // Manchetes numeradas, até onde couber antes do rodapé.
    const footerTop = height - 220;
    if (headlines.length) {
      ctx.fillStyle = muted;
      ctx.font = '700 22px ' + SANS_FONT;
      drawSpaced(ctx, 'NESTA EDIÇÃO', pad, cursor, 3);
      cursor += 28;
      const itemTextX = pad + 82;
      const itemWidth = right - itemTextX;
      let shown = 0;
      for (const headline of headlines) {
        ctx.font = '600 29px ' + SANS_FONT;
        const lines = wrapLines(ctx, headline.title, itemWidth, 2);
        const itemHeight = 26 + (headline.category ? 26 : 0) + lines.length * 37 + 10;
        const remaining = headlines.length - shown - 1;
        const reserve = remaining > 0 ? 56 : 0;
        if (cursor + itemHeight + reserve > footerTop - 24) break;
        ctx.fillStyle = border;
        ctx.fillRect(pad, cursor, contentWidth, 1);
        let lineY = cursor + 26;
        ctx.fillStyle = softSurface;
        ctx.beginPath();
        ctx.arc(pad + 28, lineY + 22, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = primary;
        ctx.font = '700 26px ' + SANS_FONT;
        ctx.textAlign = 'center';
        ctx.fillText(String(shown + 1), pad + 28, lineY + 31);
        ctx.textAlign = 'left';
        if (headline.category) {
          ctx.font = '700 19px ' + SANS_FONT;
          drawSpaced(ctx, fitText(ctx, headline.category.toUpperCase(), itemWidth, 1.5), itemTextX, lineY + 14, 1.5);
          lineY += 26;
        }
        ctx.fillStyle = text;
        ctx.font = '600 29px ' + SANS_FONT;
        lines.forEach((line, index) => ctx.fillText(line, itemTextX, lineY + 30 + index * 37));
        cursor += itemHeight;
        shown += 1;
      }
      const hidden = headlines.length - shown;
      if (hidden > 0) {
        ctx.fillStyle = border;
        ctx.fillRect(pad, cursor, contentWidth, 1);
        ctx.fillStyle = primary;
        ctx.font = '600 26px ' + SANS_FONT;
        ctx.fillText('+ ' + hidden + (hidden === 1 ? ' notícia' : ' notícias') + ' na edição completa', pad, cursor + 44);
      }
    }

    // Rodapé.
    ctx.fillStyle = border;
    ctx.fillRect(pad, footerTop, contentWidth, 2);
    ctx.fillStyle = text;
    ctx.font = '700 29px ' + SANS_FONT;
    ctx.fillText('Leia a edição completa', pad, footerTop + 64);
    ctx.fillStyle = primary;
    ctx.font = '600 28px ' + SANS_FONT;
    ctx.fillText(SITE_HOST, pad, footerTop + 108);
    if (headlines.length) {
      ctx.fillStyle = muted;
      ctx.font = '400 24px ' + SANS_FONT;
      ctx.textAlign = 'right';
      ctx.fillText(headlines.length + (headlines.length === 1 ? ' notícia' : ' notícias'), right, footerTop + 108);
      ctx.textAlign = 'left';
    }

    return { blob: await canvasBlob(canvas), photo: false };
  };

  const drawEditorialCard = async (story, colorMode) => {
    if (story.kind === 'edition') return drawEditionCard(story, colorMode);
    const palette = getImagePalette(colorMode, 'editorial');
    const [photo] = await Promise.all([loadImage(story.image?.url), loadFonts()]);
    const width = 1080;
    const height = 1440;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const pad = 96;
    const right = width - pad;
    const contentWidth = right - pad;
    const { primary, text, muted, border, softSurface } = palette;
    drawEditorialHeader(ctx, story, palette, width, height, pad);

    const photoX = pad;
    const photoY = 140;
    const photoWidth = contentWidth;
    const photoHeight = 425;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(photoX + 18, photoY);
    ctx.lineTo(photoX + photoWidth - 18, photoY);
    ctx.quadraticCurveTo(photoX + photoWidth, photoY, photoX + photoWidth, photoY + 18);
    ctx.lineTo(photoX + photoWidth, photoY + photoHeight - 18);
    ctx.quadraticCurveTo(photoX + photoWidth, photoY + photoHeight, photoX + photoWidth - 18, photoY + photoHeight);
    ctx.lineTo(photoX + 18, photoY + photoHeight);
    ctx.quadraticCurveTo(photoX, photoY + photoHeight, photoX, photoY + photoHeight - 18);
    ctx.lineTo(photoX, photoY + 18);
    ctx.quadraticCurveTo(photoX, photoY, photoX + 18, photoY);
    ctx.closePath();
    ctx.clip();
    if (photo) {
      const scale = Math.max(photoWidth / photo.naturalWidth, photoHeight / photo.naturalHeight);
      const sourceWidth = photoWidth / scale;
      const sourceHeight = photoHeight / scale;
      ctx.drawImage(
        photo,
        (photo.naturalWidth - sourceWidth) / 2,
        (photo.naturalHeight - sourceHeight) / 2,
        sourceWidth,
        sourceHeight,
        photoX,
        photoY,
        photoWidth,
        photoHeight
      );
    } else {
      ctx.fillStyle = palette.photoSurface || softSurface;
      ctx.fillRect(photoX, photoY, photoWidth, photoHeight);
      ctx.fillStyle = primary;
      ctx.font = '700 28px ' + SANS_FONT;
      ctx.textAlign = 'center';
      ctx.fillText(SITE_NAME, width / 2, photoY + photoHeight / 2);
      ctx.textAlign = 'left';
    }
    ctx.restore();

    let cursor = photoY + photoHeight + 32;
    if (story.image?.credit) {
      ctx.fillStyle = muted;
      ctx.font = '400 20px ' + SANS_FONT;
      ctx.textAlign = 'right';
      ctx.fillText(fitText(ctx, 'Foto: ' + story.image.credit, contentWidth), right, cursor);
      ctx.textAlign = 'left';
      cursor += 66;
    } else {
      cursor += 36;
    }

    const category = clean(story.category || 'NOTÍCIAS');
    ctx.font = '700 24px ' + SANS_FONT;
    const pillWidth = Math.min(contentWidth, spacedWidth(ctx, category.toUpperCase(), 0.4) + 44);
    ctx.fillStyle = softSurface;
    ctx.beginPath();
    ctx.roundRect(pad, cursor - 34, pillWidth, 54, 27);
    ctx.fill();
    ctx.fillStyle = primary;
    drawSpaced(ctx, fitText(ctx, category.toUpperCase(), pillWidth - 44, 0.4), pad + 22, cursor, 0.4);
    cursor += 112;

    const titleTop = cursor;
    let titleSize = 58;
    let titleLines = [];
    while (titleSize >= 44) {
      ctx.font = '700 ' + titleSize + 'px "Playfair Display", Georgia, serif';
      titleLines = wrapLines(ctx, story.title, contentWidth, 4);
      if (titleLines.length * Math.round(titleSize * 1.08) <= 270 || titleSize === 44) break;
      titleSize -= 2;
    }
    ctx.fillStyle = text;
    ctx.font = '700 ' + titleSize + 'px "Playfair Display", Georgia, serif';
    const titleLineHeight = Math.round(titleSize * 1.08);
    titleLines.forEach((line, index) => ctx.fillText(line, pad, titleTop + titleSize * 0.9 + index * titleLineHeight));
    cursor = titleTop + titleLines.length * titleLineHeight + 28;
    ctx.fillStyle = primary;
    ctx.fillRect(pad, cursor, 120, 8);
    cursor += 58;

    const footerTop = height - 220;
    const summaryLineLimit = Math.min(4, Math.max(1, Math.floor((footerTop - cursor - 24) / 46)));
    ctx.fillStyle = muted;
    ctx.font = '400 31px ' + SANS_FONT;
    const summaryLines = wrapLines(ctx, prose(story.summary), contentWidth, summaryLineLimit);
    summaryLines.forEach((line, index) => ctx.fillText(line, pad, cursor + index * 46));

    ctx.fillStyle = border;
    ctx.fillRect(pad, footerTop, contentWidth, 2);
    ctx.fillStyle = text;
    ctx.font = '700 29px ' + SANS_FONT;
    ctx.fillText(story.kind === 'edition' ? 'Leia a edição completa' : 'Leia a notícia completa', pad, footerTop + 64);
    ctx.fillStyle = primary;
    ctx.font = '600 28px ' + SANS_FONT;
    ctx.fillText(SITE_HOST, pad, footerTop + 108);
    if (story.source) {
      ctx.fillStyle = muted;
      ctx.font = '400 24px ' + SANS_FONT;
      ctx.textAlign = 'right';
      ctx.fillText(fitText(ctx, 'Fonte: ' + story.source, contentWidth / 2), right, footerTop + 108);
      ctx.textAlign = 'left';
    }

    const blob = await new Promise(resolve => {
      try {
        canvas.toBlob(result => resolve(result), 'image/png');
      } catch {
        resolve(null);
      }
    });
    return { blob, photo: Boolean(photo) };
  };

  /* ---------------------------------------------------------------- */
  /* Painel                                                            */
  /* ---------------------------------------------------------------- */

  let dialog = null;
  let ui = null;
  let current = null;
  let opener = null;
  let format = readFormat();
  let imageStyle = readImageStyle();
  const imageColorModes = { newspaper: readImageColorMode('newspaper'), editorial: readImageColorMode('editorial') };
  let imageBlob = null;
  let imageUrl = null;
  let imageToken = 0;
  let statusTimer = 0;

  const hasCustomAppearance = () => {
    const root = document.documentElement;
    return (root.getAttribute('data-theme') || 'light') !== 'light'
      || (root.getAttribute('data-palette') || 'green') !== 'green';
  };
  // Sem tema ou destaque personalizados, "seguir tema" e "original" seriam iguais: usa o original.
  const effectiveImageColorMode = () => (hasCustomAppearance() ? imageColorModes[imageStyle] : IMAGE_COLOR_MODE_DEFAULTS[imageStyle]);

  const canNativeShare = () => typeof navigator.share === 'function';

  const canShareFiles = blob => {
    if (!blob || typeof navigator.canShare !== 'function' || typeof File !== 'function') return false;
    try {
      return navigator.canShare({ files: [new File([blob], 'noticia.png', { type: 'image/png' })] });
    } catch {
      return false;
    }
  };

  const setStatus = (message, isError = false, duration = 4000) => {
    window.clearTimeout(statusTimer);
    ui.status.textContent = message;
    ui.status.classList.toggle('is-error', isError);
    if (message) statusTimer = window.setTimeout(() => { ui.status.textContent = ''; }, duration);
  };

  /* Imagem para as redes: links de compartilhamento não aceitam anexo, então
     no celular (toque) usamos a folha de compartilhamento do sistema com o
     PNG anexado; no computador, copiamos a imagem (ou baixamos, se não der)
     e abrimos a rede com título e link para o leitor colar a imagem. */
  // Redes cujo compartilhamento web aceita só o link (sem onde colar a imagem).
  const LINK_ONLY_TARGETS = ['facebook', 'linkedin'];
  const isTouch = () => window.matchMedia('(pointer: coarse)').matches;
  const canCopyImage = () => Boolean(window.ClipboardItem && navigator.clipboard?.write);
  const imageFile = () => new File([imageBlob], slugify(current.title) + '.png', { type: 'image/png' });
  const useSystemSheet = () => isTouch() && canShareFiles(imageBlob);

  const imageHint = () => {
    if (useSystemSheet()) return 'Ao tocar numa rede, abre a lista de compartilhamento do aparelho com a imagem anexada: escolha o app.';
    if (canCopyImage()) return 'Ao escolher a rede, a imagem é copiada e a rede abre com título e link: cole a imagem na mensagem (Ctrl+V ou ⌘V).';
    return 'Ao escolher a rede, a imagem é baixada e a rede abre com título e link: anexe o arquivo na mensagem.';
  };

  const downloadImage = () => {
    const link = el('a');
    link.href = imageUrl;
    link.download = slugify(current.title) + '.png';
    document.body.append(link);
    link.click();
    link.remove();
  };

  const openTarget = (href, sameTab) => {
    if (sameTab) {
      window.location.href = href;
      return true;
    }
    const win = window.open(href, '_blank');
    if (!win) return false;
    win.opener = null;
    return true;
  };

  const sendImageTo = async link => {
    const name = link.querySelector('.share-target-label').textContent;
    if (!imageBlob) {
      setStatus('Aguarde: a imagem ainda está sendo gerada.');
      return;
    }
    if (useSystemSheet()) {
      try {
        await navigator.share({ files: [imageFile()], title: current.title, text: fullText(current, 'title') });
      } catch (error) {
        if (error?.name !== 'AbortError') setStatus('Não foi possível compartilhar a imagem.', true);
      }
      return;
    }
    let copied = false;
    if (canCopyImage()) {
      try {
        await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': imageBlob })]);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied) downloadImage();
    const opened = openTarget(link.href, link.dataset.target === 'email');
    const done = copied
      ? 'Imagem copiada. No ' + name + ', cole-a na mensagem (Ctrl+V ou ⌘V).'
      : 'Imagem baixada. No ' + name + ', anexe o arquivo na mensagem.';
    if (opened) setStatus(done, false, 9000);
    else setStatus(done + ' O navegador bloqueou a nova aba: permita pop-ups ou tente de novo.', true, 9000);
  };

  const flash = (button, label) => {
    const text = button.querySelector('.share-target-label');
    if (!text) return;
    const original = button.dataset.label || text.textContent;
    button.dataset.label = original;
    text.textContent = label;
    button.classList.add('is-done');
    window.setTimeout(() => {
      text.textContent = original;
      button.classList.remove('is-done');
    }, 2000);
  };

  const copyText = async value => {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      const area = el('textarea', 'share-copy-buffer');
      area.value = value;
      area.setAttribute('readonly', '');
      dialog.append(area);
      area.select();
      let ok;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      area.remove();
      return ok;
    }
  };

  const targetLink = (key, label, icon) => {
    const link = el('a', 'share-target share-target-' + key);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.dataset.target = key;
    link.append(svgIcon(icon), el('span', 'share-target-label', label));
    return link;
  };

  const targetButton = (key, label, icon) => {
    const button = el('button', 'share-target share-target-' + key);
    button.type = 'button';
    button.dataset.target = key;
    button.append(svgIcon(icon), el('span', 'share-target-label', label));
    return button;
  };

  const releaseImage = () => {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = null;
    imageBlob = null;
  };

  const renderImage = async () => {
    const tokenNow = ++imageToken;
    releaseImage();
    ui.imagePreview.removeAttribute('src');
    ui.imageWrap.classList.add('is-loading');
    ui.imageActions.forEach(button => { button.disabled = true; });
    const renderCard = imageStyle === 'editorial' ? drawEditorialCard : drawCard;
    const { blob, photo } = await renderCard(current, effectiveImageColorMode());
    if (tokenNow !== imageToken || !dialog.open) return;
    ui.imageWrap.classList.remove('is-loading');
    if (!blob) {
      setStatus('Não foi possível gerar a imagem neste navegador.', true);
      return;
    }
    imageBlob = blob;
    imageUrl = URL.createObjectURL(blob);
    ui.imagePreview.src = imageUrl;
    ui.download.disabled = false;
    ui.shareImage.disabled = false;
    ui.shareImage.hidden = !canShareFiles(blob);
    ui.copyImage.disabled = false;
    ui.copyImage.hidden = !canCopyImage();
    ui.links.querySelectorAll('a[data-target]').forEach(link => link.removeAttribute('aria-disabled'));
    ui.hint.textContent = imageHint() + (current.image && !photo
      ? ' A foto desta notícia não pôde entrar no cartão (o site de origem não a libera ou demorou a responder).'
      : '');
  };

  const update = () => {
    if (!current) return;
    const isImage = format === 'image';
    const colorMode = effectiveImageColorMode();
    ui.radios.forEach(radio => { radio.checked = radio.value === format; });
    ui.imageStyleRadios.forEach(radio => { radio.checked = radio.value === imageStyle; });
    // O Jornal tem cores fixas de papel impresso; só o Editorial segue o tema.
    ui.imageColorModeFieldset.hidden = !hasCustomAppearance();
    ui.imageColorModeRadios.forEach(radio => { radio.checked = radio.value === colorMode; });
    // O seletor de formato continua visível para o leitor poder voltar ao texto.
    ui.textWrap.hidden = isImage;
    ui.imageWrap.hidden = !isImage;
    ui.linksTitle.hidden = isImage;
    ui.links.hidden = isImage;
    ui.imageBar.hidden = !isImage;
    // No modo imagem, exibe somente as ações diretas do PNG.
    const hrefs = targetsFor(current, isImage ? 'title' : format);
    ui.links.querySelectorAll('a[data-target]').forEach(link => {
      link.href = hrefs[link.dataset.target];
      link.hidden = isImage && LINK_ONLY_TARGETS.includes(link.dataset.target);
      if (isImage) link.setAttribute('aria-disabled', 'true');
      else link.removeAttribute('aria-disabled');
    });
    ui.copy.hidden = isImage;
    ui.native.hidden = isImage || !canNativeShare();
    if (isImage) {
      ui.imageWrap.dataset.style = imageStyle;
      ui.imageWrap.dataset.colorMode = colorMode;
      ui.imagePreview.alt = current.kind === 'edition'
        ? (imageStyle === 'editorial' ? 'Prévia da capa da edição com as manchetes' : 'Prévia da edição como primeira página de jornal')
        : imageStyle === 'editorial'
          ? 'Prévia da notícia como cartão editorial'
          : 'Prévia da notícia como primeira página de jornal';
      ui.hint.textContent = 'Gerando o cartão…';
      void renderImage();
      return;
    }
    ui.hint.textContent = 'Facebook e LinkedIn recebem só o link; os demais levam o texto do formato escolhido.';
    ui.preview.value = fullText(current, format);
  };

  const build = () => {
    dialog = el('dialog', 'share-dialog');
    dialog.setAttribute('aria-labelledby', 'share-dialog-title');
    dialog.setAttribute('aria-describedby', 'share-dialog-story');

    const head = el('div', 'share-dialog-head');
    const heading = el('div', 'share-dialog-heading');
    const dialogTitle = el('h2', 'share-dialog-title', 'Compartilhar notícia');
    dialogTitle.id = 'share-dialog-title';
    heading.append(dialogTitle);
    const storyTitle = el('p', 'share-dialog-story');
    storyTitle.id = 'share-dialog-story';
    heading.append(storyTitle);
    const close = el('button', 'accordion-close share-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Fechar');
    close.append(svgIcon('close'));
    close.addEventListener('click', () => dialog.close());
    head.append(heading, close);

    const formats = el('fieldset', 'share-formats');
    formats.append(el('legend', 'share-legend', 'Formato'));
    const options = el('div', 'share-format-options');
    const radios = FORMATS.map(([value, label]) => {
      const option = el('label', 'share-format');
      const radio = el('input');
      radio.type = 'radio';
      radio.name = 'share-format';
      radio.value = value;
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        format = value;
        saveFormat(value);
        update();
      });
      option.append(radio, el('span', '', label));
      options.append(option);
      return radio;
    });
    formats.append(options);

    const textWrap = el('div', 'share-text');
    const previewLabel = el('label', 'share-legend', 'Prévia do texto');
    previewLabel.htmlFor = 'share-preview';
    const preview = el('textarea', 'share-preview');
    preview.id = 'share-preview';
    preview.readOnly = true;
    preview.rows = 5;
    textWrap.append(previewLabel, preview);

    const imageWrap = el('div', 'share-image');
    const imageStyleFieldset = el('fieldset', 'share-image-styles');
    imageStyleFieldset.append(el('legend', 'share-legend', 'Estilo da imagem'));
    const imageStyleOptions = el('div', 'share-image-style-options');
    const imageStyleRadios = IMAGE_STYLES.map(([value, label]) => {
      const option = el('label', 'share-format');
      const radio = el('input');
      radio.type = 'radio';
      radio.name = 'share-image-style';
      radio.value = value;
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        imageStyle = value;
        saveImageStyle(value);
        if (format === 'image') {
          ui.imageWrap.dataset.style = value;
          update();
        }
      });
      option.append(radio, el('span', '', label));
      imageStyleOptions.append(option);
      return radio;
    });
    imageStyleFieldset.append(imageStyleOptions);
    const imageColorModeFieldset = el('fieldset', 'share-image-color-modes');
    imageColorModeFieldset.append(el('legend', 'share-legend', 'Cores da imagem'));
    const imageColorModeOptions = el('div', 'share-image-color-mode-options');
    const imageColorModeRadios = IMAGE_COLOR_MODES.map(([value, label]) => {
      const option = el('label', 'share-format');
      const radio = el('input');
      radio.type = 'radio';
      radio.name = 'share-image-color-mode';
      radio.value = value;
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        imageColorModes[imageStyle] = value;
        saveImageColorMode(imageStyle, value);
        if (format === 'image') {
          ui.imageWrap.dataset.colorMode = value;
          update();
        }
      });
      option.append(radio, el('span', '', label));
      imageColorModeOptions.append(option);
      return radio;
    });
    const imageColorModeNote = el('p', 'share-image-color-note',
      'Em “Seguir tema”, as cores da imagem mudam de acordo com a cor de destaque e o tema (claro ou escuro) que você escolheu no site.');
    imageColorModeNote.id = 'share-image-color-note';
    imageColorModeFieldset.setAttribute('aria-describedby', imageColorModeNote.id);
    imageColorModeFieldset.append(imageColorModeOptions, imageColorModeNote);
    const imagePreview = el('img', 'share-image-preview');
    imagePreview.alt = 'Prévia da notícia como primeira página de jornal';
    imageWrap.append(imageStyleFieldset, imageColorModeFieldset, imagePreview);

    const linksTitle = el('p', 'share-legend', 'Onde compartilhar');
    linksTitle.id = 'share-targets-title';
    const links = el('div', 'share-targets');
    links.setAttribute('role', 'group');
    links.setAttribute('aria-labelledby', 'share-targets-title');
    const native = targetButton('native', 'Mais opções', 'native');
    const copy = targetButton('copy', 'Copiar', 'copy');
    links.append(
      targetLink('whatsapp', 'WhatsApp', 'whatsapp'),
      targetLink('x', 'X', 'x'),
      targetLink('facebook', 'Facebook', 'facebook'),
      targetLink('telegram', 'Telegram', 'telegram'),
      targetLink('linkedin', 'LinkedIn', 'linkedin'),
      targetLink('email', 'E-mail', 'email'),
      copy,
      native
    );
    // mailto não abre aba nova.
    links.querySelector('[data-target="email"]').removeAttribute('target');

    const imageBar = el('div', 'share-targets share-image-actions');
    imageBar.setAttribute('role', 'group');
    imageBar.setAttribute('aria-labelledby', 'share-targets-title');
    const download = targetButton('download', 'Baixar PNG', 'download');
    const shareImage = targetButton('share-image', 'Compartilhar imagem', 'native');
    const copyImage = targetButton('copy-image', 'Copiar imagem', 'copy');
    imageBar.append(download, shareImage, copyImage);

    const hint = el('p', 'share-hint');
    const status = el('p', 'share-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    dialog.append(head, formats, textWrap, imageWrap, linksTitle, links, imageBar, hint, status);
    document.body.append(dialog);

    ui = {
      dialogTitle, storyTitle, radios, formats, textWrap, preview, imageWrap, imagePreview, imageStyleRadios, imageColorModeFieldset, imageColorModeRadios, linksTitle, links, native, copy, imageBar,
      download, shareImage, copyImage, imageActions: [download, shareImage, copyImage], hint, status
    };

    copy.addEventListener('click', async () => {
      const ok = await copyText(fullText(current, format));
      if (ok) {
        flash(copy, 'Copiado!');
        setStatus(format === 'link' ? 'Link copiado.' : 'Texto copiado para a área de transferência.');
      } else {
        ui.preview.focus();
        ui.preview.select();
        setStatus('Não foi possível copiar. O texto foi selecionado: use Ctrl+C.', true);
      }
    });

    native.addEventListener('click', async () => {
      const body = bodyOf(current, format);
      const data = { title: current.title, url: current.url };
      if (body) data.text = body;
      try {
        await navigator.share(data);
      } catch (error) {
        if (error?.name !== 'AbortError') setStatus('O compartilhamento do sistema não está disponível.', true);
      }
    });

    download.addEventListener('click', () => {
      if (!imageUrl) return;
      downloadImage();
      flash(download, 'Baixado!');
      setStatus('Imagem salva.');
    });

    shareImage.addEventListener('click', async () => {
      if (!imageBlob) return;
      try {
        await navigator.share({ files: [imageFile()], title: current.title, text: current.title + '\n' + current.url });
      } catch (error) {
        if (error?.name !== 'AbortError') setStatus('Não foi possível compartilhar a imagem.', true);
      }
    });

    copyImage.addEventListener('click', async () => {
      if (!imageBlob) return;
      try {
        await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': imageBlob })]);
        flash(copyImage, 'Copiada!');
        setStatus('Imagem copiada para a área de transferência.');
      } catch {
        setStatus('Este navegador não permite copiar imagens. Use “Baixar PNG”.', true);
      }
    });

    links.addEventListener('click', event => {
      const link = event.target.closest('a[data-target]');
      if (!link) return;
      if (format === 'image') {
        event.preventDefault();
        void sendImageTo(link);
        return;
      }
      setStatus('Abrindo ' + link.textContent.trim() + '…');
    });

    // Foco preso no painel (showModal já torna o resto inerte; isto fecha o ciclo do Tab).
    dialog.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      const focusable = [...dialog.querySelectorAll('button, a[href], input, textarea, [tabindex]:not([tabindex="-1"])')]
        .filter(node => !node.disabled && node.offsetParent !== null && !(node.type === 'radio' && !node.checked));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    // Clique no fundo fecha.
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });

    dialog.addEventListener('close', () => {
      unlockScroll();
      imageToken += 1;
      releaseImage();
      setStatus('');
      if (opener) {
        opener.setAttribute('aria-expanded', 'false');
        // preventScroll: devolver o foco não pode rolar a página para o botão.
        if (opener.isConnected) opener.focus({ preventScroll: true });
      }
      opener = null;
    });
  };

  /* Trava a rolagem sem perder o lugar: body.modal-open vira position: fixed,
     então o deslocamento atual entra em --history-scroll-lock-top e volta ao
     fechar. Sem isso o leitor caía no topo da página ao compartilhar. */
  let lockedScrollY = null;
  const lockScroll = () => {
    if (lockedScrollY !== null) return;
    lockedScrollY = window.scrollY;
    document.body.style.setProperty('--history-scroll-lock-top', '-' + lockedScrollY + 'px');
    document.body.classList.add('modal-open');
  };
  const unlockScroll = () => {
    if (lockedScrollY === null) return;
    const y = lockedScrollY;
    lockedScrollY = null;
    document.body.classList.remove('modal-open');
    document.body.style.removeProperty('--history-scroll-lock-top');
    window.scrollTo({ top: y, left: 0, behavior: 'instant' });
  };

  const open = (story, trigger) => {
    if (!dialog) build();
    // Se o app de destino tirar a aba da memória, o leitor volta a este ponto.
    window.KingsReadingPosition?.markShared();
    current = story;
    opener = trigger || null;
    ui.dialogTitle.textContent = story.kind === 'edition' ? 'Compartilhar edição' : 'Compartilhar notícia';
    ui.storyTitle.textContent = story.title;
    setStatus('');
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    lockScroll();
    if (opener) opener.setAttribute('aria-expanded', 'true');
    update();
    const checked = ui.radios.find(radio => radio.checked);
    (checked || ui.radios[0]).focus();
  };

  const imageOf = image => {
    const src = typeof image === 'string' ? image : image?.url;
    if (typeof src !== 'string') return null;
    try {
      const url = new URL(src.trim(), window.location.origin);
      if (url.protocol !== 'https:' && url.origin !== window.location.origin) return null;
      return { url: url.href, credit: clean(image?.credit) };
    } catch {
      return null;
    }
  };

  const normalize = data => {
    const url = clean(data.url) || window.location.href;
    return {
      title: clean(data.title) || SITE_NAME,
      summary: data.summary || '',
      context: data.context || '',
      contextLabel: clean(data.contextLabel),
      source: clean(data.source),
      category: clean(data.category),
      kicker: clean(data.kicker),
      kind: data.kind === 'edition' ? 'edition' : 'news',
      intro: data.intro || '',
      headlines: (Array.isArray(data.headlines) ? data.headlines : [])
        .map(item => (typeof item === 'string' ? { title: item } : item || {}))
        .map(item => ({ title: clean(item.title), category: clean(item.category) }))
        .filter(item => item.title),
      image: imageOf(data.image),
      url
    };
  };

  const button = (data, options = {}) => {
    const story = normalize(data);
    const trigger = el('button', 'share-trigger' + (options.className ? ' ' + options.className : ''));
    trigger.type = 'button';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', (story.kind === 'edition' ? 'Compartilhar edição: ' : 'Compartilhar notícia: ') + story.title);
    trigger.append(svgIcon('share'), el('span', 'share-trigger-label', 'Compartilhar'));
    trigger.addEventListener('click', () => open(story, trigger));
    return trigger;
  };

  /* Permalink da página, com âncora opcional para uma matéria. */
  const permalink = (path, params, anchor) => {
    const url = new URL(path, window.location.origin);
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value) url.searchParams.set(key, value);
    });
    if (anchor) url.hash = anchor;
    // Mantém as barras da data (dd/mm/aaaa) legíveis no link compartilhado.
    return url.href.replace(/%2F/gi, '/');
  };

  window.KingsShare = { button, open: (data, trigger) => open(normalize(data), trigger), permalink };
})();
