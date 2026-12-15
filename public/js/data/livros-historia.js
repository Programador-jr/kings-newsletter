/**
 * Biblioteca — História do Brasil e política.
 *
 * Cada obra pertence a uma área (um período da História do Brasil, uma visão
 * geral do país ou teoria política) e aponta, em `historias`, para as páginas
 * dedicadas de /historia/<slug> em que é indicada como leitura. O ano é o da
 * primeira publicação (no original, quando a obra foi escrita em outra língua).
 *
 * Usado pela página /livros (globalThis.AtlasData.livros) e pelo gerador das
 * páginas de história (scripts/build-historia.js, via require).
 *
 * `capa` aponta para a imagem da capa guardada no próprio site
 * (/assets/livros/capas/), baixada do Wikimedia Commons e conferida uma a uma,
 * com o crédito e a licença exigidos pelo Commons. Obras sem capa livre ficam
 * sem o campo e mostram a capa desenhada.
 */
(function (root) {
  const ol = (query) => "https://openlibrary.org/search?q=" + encodeURIComponent(query);
  // Endereço da capa guardada no site, ou null quando a obra não tem capa.
  const capaLivro = (livro) => (livro && livro.capa && livro.capa.arquivo) || null;

  const areas = [
    { id: "brasil-geral", rotulo: "Brasil: visão geral", cor: "#3f7c5a" },
    { id: "colonial", rotulo: "Brasil Colonial", cor: "#8f5a2e" },
    { id: "joanino", rotulo: "Corte e Reino Unido", cor: "#9a6b2f" },
    { id: "primeiro-reinado", rotulo: "Independência e Primeiro Reinado", cor: "#7d5a8c" },
    { id: "regencias", rotulo: "Período Regencial", cor: "#6b5a9a" },
    { id: "segundo-reinado", rotulo: "Segundo Reinado", cor: "#35608f" },
    { id: "primeira-republica", rotulo: "Primeira República", cor: "#2f7480" },
    { id: "vargas", rotulo: "Era Vargas", cor: "#a0522d" },
    { id: "republica-1946", rotulo: "República de 1946", cor: "#5c7a2e" },
    { id: "regime-militar", rotulo: "Regime Militar", cor: "#5a3b28" },
    { id: "nova-republica", rotulo: "Nova República", cor: "#0b766b" },
    { id: "politica", rotulo: "Política e instituições", cor: "#526e9b" }
  ];

  const livros = [
    // Brasil: visão geral
    {
      id: "brasil-uma-biografia",
      titulo: "Brasil: uma biografia",
      autor: "Lilia M. Schwarcz e Heloisa M. Starling",
      ano: 2015,
      area: "brasil-geral",
      dificuldade: "introdutorio",
      resumo: "Narrativa de cinco séculos de história brasileira, da colonização à redemocratização, que acompanha instituições, conflitos, cultura e a longa permanência da desigualdade.",
      porque: "É a melhor porta de entrada para quem quer uma visão de conjunto escrita por historiadoras de referência. Use como mapa e aprofunde cada período com as obras específicas.",
      temas: ["síntese", "cidadania", "desigualdade"],
      historias: ["colonial", "segundo-reinado", "regime-militar", "nova-republica", "dom-pedro-ii-abolicao-e-queda-do-imperio"],
      link: ol("Brasil uma biografia Schwarcz Starling")
    },
    {
      id: "historia-do-brasil-boris-fausto",
      titulo: "História do Brasil",
      autor: "Boris Fausto",
      ano: 1994,
      area: "brasil-geral",
      dificuldade: "introdutorio",
      resumo: "Manual de referência que percorre a história do país da colonização ao fim do século XX, com linguagem clara e atenção à economia, ao Estado e à sociedade.",
      porque: "Texto equilibrado e didático, muito usado em universidades. Bom para conferir datas, encadear processos e entender as grandes linhas de cada período.",
      temas: ["manual", "Estado", "economia"],
      historias: ["colonial", "primeira-republica", "vargas", "republica-1946"],
      link: ol("História do Brasil Boris Fausto")
    },
    {
      id: "raizes-do-brasil",
      capa: {
        arquivo: "/assets/livros/capas/raizes-do-brasil.jpg",
        credito: "Schumber (CC BY-SA 3.0)",
        fonte: "https://commons.wikimedia.org/wiki/File:Ra%C3%ADzes_do_Brasil.jpg"
      },
      titulo: "Raízes do Brasil",
      autor: "Sérgio Buarque de Holanda",
      ano: 1936,
      area: "brasil-geral",
      dificuldade: "intermediario",
      resumo: "Ensaio que interpreta a herança ibérica, o personalismo e a dificuldade de separar o público do privado na formação brasileira, com a célebre noção de \"homem cordial\".",
      porque: "Um dos ensaios que mais influenciaram o debate sobre o Brasil. Leia como interpretação de época, não como história sistemática, e acompanhe as revisões críticas de suas teses.",
      temas: ["patrimonialismo", "cordialidade", "herança ibérica"],
      historias: ["colonial", "primeira-republica"],
      link: ol("Raízes do Brasil Sérgio Buarque de Holanda")
    },
    {
      id: "o-povo-brasileiro",
      capa: {
        arquivo: "/assets/livros/capas/o-povo-brasileiro.jpg",
        credito: "Pedro H. S. Freitas (CC BY-SA 4.0)",
        fonte: "https://commons.wikimedia.org/wiki/File:OPovoBrasileiro.jpg"
      },
      titulo: "O Povo Brasileiro",
      autor: "Darcy Ribeiro",
      ano: 1995,
      area: "brasil-geral",
      dificuldade: "intermediario",
      resumo: "Darcy Ribeiro descreve a formação do povo brasileiro a partir do encontro, violento e desigual, de indígenas, africanos e europeus, e das matrizes regionais que daí surgiram.",
      porque: "Obra apaixonada e de grande alcance, escrita por um antropólogo que também foi homem público. Vale como interpretação, a ser lida ao lado de pesquisas mais recentes sobre povos indígenas e escravidão.",
      temas: ["formação do povo", "mestiçagem", "regiões"],
      historias: ["colonial"],
      link: ol("O Povo Brasileiro Darcy Ribeiro")
    },
    {
      id: "formacao-economica-do-brasil",
      titulo: "Formação Econômica do Brasil",
      autor: "Celso Furtado",
      ano: 1959,
      area: "brasil-geral",
      dificuldade: "intermediario",
      resumo: "Furtado explica a economia brasileira por ciclos e estruturas, do açúcar ao café e à industrialização, mostrando como a dependência externa moldou o subdesenvolvimento.",
      porque: "Clássico do pensamento econômico latino-americano e base do debate desenvolvimentista. Ajuda a entender por que o crescimento brasileiro conviveu com concentração de renda.",
      temas: ["economia", "desenvolvimento", "café"],
      historias: ["colonial", "segundo-reinado", "vargas", "republica-1946", "expansao-da-mineracao-1690s"],
      link: ol("Formação Econômica do Brasil Celso Furtado")
    },

    // Brasil Colonial
    {
      id: "formacao-do-brasil-contemporaneo",
      titulo: "Formação do Brasil Contemporâneo",
      autor: "Caio Prado Júnior",
      ano: 1942,
      area: "colonial",
      dificuldade: "avancado",
      resumo: "Análise da colônia como empresa voltada a fornecer produtos ao mercado europeu, cujo \"sentido da colonização\" explicaria a estrutura econômica e social do país.",
      porque: "Inaugurou a leitura marxista da história colonial e segue indispensável para discutir a herança da economia exportadora. Leia com as críticas que destacaram o mercado interno e a diversidade colonial.",
      temas: ["sentido da colonização", "economia colonial", "latifúndio"],
      historias: ["colonial", "inicio-da-colonizacao-sistematica-1530", "capitanias-hereditarias-1534"],
      link: ol("Formação do Brasil Contemporâneo Caio Prado Júnior")
    },
    {
      id: "casa-grande-e-senzala",
      titulo: "Casa-Grande & Senzala",
      autor: "Gilberto Freyre",
      ano: 1933,
      area: "colonial",
      dificuldade: "intermediario",
      resumo: "Estudo da sociedade patriarcal do engenho nordestino, centrado na vida doméstica e nas relações entre senhores, pessoas escravizadas e indígenas.",
      porque: "Obra decisiva para a valorização da contribuição africana, mas também fonte da ideia de uma escravidão \"branda\" e da democracia racial, hoje amplamente criticadas. Leia como documento e como interpretação.",
      temas: ["patriarcalismo", "engenho", "democracia racial"],
      historias: ["colonial"],
      link: ol("Casa-Grande & Senzala Gilberto Freyre")
    },
    {
      id: "o-trato-dos-viventes",
      titulo: "O Trato dos Viventes",
      autor: "Luiz Felipe de Alencastro",
      ano: 2000,
      area: "colonial",
      dificuldade: "avancado",
      resumo: "Alencastro mostra que o Brasil colonial se formou fora do Brasil: no Atlântico Sul, em uma economia integrada a Angola pelo tráfico de africanos escravizados.",
      porque: "Mudou a escala de análise da história colonial ao ligar as duas margens do Atlântico. Indispensável para compreender a centralidade do tráfico na formação do país.",
      temas: ["Atlântico Sul", "tráfico", "Angola"],
      historias: ["colonial", "lei-eusebio-de-queiros-1850"],
      link: ol("O Trato dos Viventes Alencastro")
    },
    {
      id: "segredos-internos",
      titulo: "Segredos Internos: engenhos e escravos na sociedade colonial",
      autor: "Stuart B. Schwartz",
      ano: 1985,
      area: "colonial",
      dificuldade: "avancado",
      resumo: "Pesquisa sobre os engenhos do Recôncavo baiano entre os séculos XVI e XIX: trabalho, família, hierarquias e o funcionamento cotidiano da economia açucareira.",
      porque: "Reúne documentação abundante para mostrar como a escravidão estruturou a sociedade colonial muito além da produção. Boa leitura depois de uma síntese geral.",
      temas: ["açúcar", "Bahia", "escravidão"],
      historias: ["colonial"],
      link: ol("Segredos Internos Stuart Schwartz")
    },
    {
      id: "negros-da-terra",
      titulo: "Negros da Terra: índios e bandeirantes nas origens de São Paulo",
      autor: "John Manuel Monteiro",
      ano: 1994,
      area: "colonial",
      dificuldade: "avancado",
      resumo: "Monteiro demonstra que a economia paulista dos séculos XVI e XVII se apoiou na escravização de indígenas capturados pelas bandeiras.",
      porque: "Desmonta a imagem heroica do bandeirante e recoloca os povos indígenas no centro da história colonial.",
      temas: ["bandeiras", "escravidão indígena", "São Paulo"],
      historias: ["colonial", "inicio-da-colonizacao-sistematica-1530"],
      link: ol("Negros da Terra John Manuel Monteiro")
    },
    {
      id: "historia-dos-indios-no-brasil",
      titulo: "História dos Índios no Brasil",
      autor: "Manuela Carneiro da Cunha (org.)",
      ano: 1992,
      area: "colonial",
      dificuldade: "intermediario",
      resumo: "Coletânea que reúne antropólogos, historiadores e arqueólogos para reconstituir a história dos povos indígenas antes e depois da conquista.",
      porque: "Trata os indígenas como sujeitos da história, e não como pano de fundo da colonização. Referência para o encontro de 1500 e para os séculos seguintes.",
      temas: ["povos indígenas", "conquista", "etno-história"],
      historias: ["colonial", "chegada-da-expedicao-de-cabral-1500"],
      link: ol("História dos Índios no Brasil Manuela Carneiro da Cunha")
    },
    {
      id: "desclassificados-do-ouro",
      titulo: "Desclassificados do Ouro",
      autor: "Laura de Mello e Souza",
      ano: 1982,
      area: "colonial",
      dificuldade: "intermediario",
      resumo: "Estudo sobre a pobreza nas Minas do século XVIII, mostrando o outro lado da riqueza aurífera: vadios, livres pobres e o controle exercido pelas autoridades.",
      porque: "Desfaz a imagem de opulência generalizada da mineração e revela as tensões sociais que acompanharam o ouro.",
      temas: ["mineração", "pobreza", "Minas Gerais"],
      historias: ["expansao-da-mineracao-1690s", "colonial"],
      link: ol("Desclassificados do Ouro Laura de Mello e Souza")
    },
    {
      id: "a-devassa-da-devassa",
      titulo: "A Devassa da Devassa: a Inconfidência Mineira",
      autor: "Kenneth Maxwell",
      ano: 1973,
      area: "colonial",
      dificuldade: "intermediario",
      resumo: "Maxwell situa a Inconfidência Mineira na crise do sistema colonial e nas reformas pombalinas, examinando os interesses econômicos dos conspiradores.",
      porque: "Obra de referência sobre 1789 que evita tanto o mito quanto o desprezo: mostra quem eram os inconfidentes e o que estava em jogo.",
      temas: ["Inconfidência", "reformas pombalinas", "crise colonial"],
      historias: ["inconfidencia-mineira-1789", "reformas-pombalinas-1750s", "colonial"],
      link: ol("A Devassa da Devassa Kenneth Maxwell")
    },
    {
      id: "olinda-restaurada",
      titulo: "Olinda Restaurada: guerra e açúcar no Nordeste, 1630-1654",
      autor: "Evaldo Cabral de Mello",
      ano: 1975,
      area: "colonial",
      dificuldade: "avancado",
      resumo: "Estudo militar e econômico da guerra contra a ocupação holandesa em Pernambuco, ligando estratégia, financiamento e produção açucareira.",
      porque: "Mostra como o conflito com os holandeses moldou a memória e a identidade pernambucanas, tema que reaparece em 1817 e 1824.",
      temas: ["Brasil holandês", "guerra", "Pernambuco"],
      historias: ["colonial", "uniao-iberica-1580"],
      link: ol("Olinda Restaurada Evaldo Cabral de Mello")
    },
    {
      id: "capitulos-de-historia-colonial",
      titulo: "Capítulos de História Colonial",
      autor: "Capistrano de Abreu",
      ano: 1907,
      area: "colonial",
      dificuldade: "intermediario",
      resumo: "Síntese pioneira da colonização que desloca o olhar do litoral para o sertão, a pecuária, os caminhos e a ocupação do interior.",
      porque: "Clássico da historiografia brasileira, curto e influente. Mostra como a expansão territorial dependeu de processos que não cabem na história administrativa.",
      temas: ["sertão", "ocupação do território", "historiografia"],
      historias: ["colonial", "criacao-do-governo-geral-1549"],
      link: ol("Capítulos de História Colonial Capistrano de Abreu")
    },

    // Corte e Reino Unido
    {
      id: "1808-laurentino-gomes",
      capa: {
        arquivo: "/assets/livros/capas/1808-laurentino-gomes.jpg",
        credito: "Laurentino Gomes (CC BY-SA 3.0)",
        fonte: "https://commons.wikimedia.org/wiki/File:1808_di_Laurentino_Gomes.jpg"
      },
      titulo: "1808",
      autor: "Laurentino Gomes",
      ano: 2007,
      area: "joanino",
      dificuldade: "introdutorio",
      resumo: "Reportagem histórica sobre a fuga da corte portuguesa para o Rio de Janeiro e as transformações que ela provocou na cidade e na colônia.",
      porque: "Leitura acessível e bem documentada para quem começa. Complete com obras acadêmicas sobre a corte e as instituições joaninas.",
      temas: ["corte portuguesa", "Rio de Janeiro", "divulgação"],
      historias: ["joanino", "chegada-da-corte-portuguesa-1808", "abertura-dos-portos-1808"],
      link: ol("1808 Laurentino Gomes")
    },
    {
      id: "d-joao-vi-no-brasil",
      titulo: "D. João VI no Brasil",
      autor: "Oliveira Lima",
      ano: 1908,
      area: "joanino",
      dificuldade: "avancado",
      resumo: "Estudo diplomático e político do período joanino que reavaliou o papel de D. João e a importância da corte na construção do Estado.",
      porque: "Clássico que ajudou a desfazer a caricatura do rei indeciso. Leitura densa, valiosa para entender as raízes institucionais do Império.",
      temas: ["D. João VI", "diplomacia", "Estado"],
      historias: ["joanino", "brasil-elevado-a-reino-1815"],
      link: ol("D. João VI no Brasil Oliveira Lima")
    },
    {
      id: "versalhes-tropical",
      titulo: "Versalhes Tropical",
      autor: "Kirsten Schultz",
      ano: 2001,
      area: "joanino",
      dificuldade: "avancado",
      resumo: "Análise de como a presença da monarquia no Rio de Janeiro redefiniu as relações entre metrópole e colônia, a vida urbana e a ideia de império.",
      porque: "Mostra a transferência da corte como problema político, e não só como episódio pitoresco.",
      temas: ["império luso-brasileiro", "corte", "cidade"],
      historias: ["joanino", "chegada-da-corte-portuguesa-1808"],
      link: ol("Tropical Versailles Kirsten Schultz")
    },
    {
      id: "a-longa-viagem-da-biblioteca-dos-reis",
      titulo: "A Longa Viagem da Biblioteca dos Reis",
      autor: "Lilia M. Schwarcz",
      ano: 2002,
      area: "joanino",
      dificuldade: "intermediario",
      resumo: "Do terremoto de Lisboa à Independência, a trajetória da Real Biblioteca portuguesa, transferida para o Rio e que daria origem à Biblioteca Nacional.",
      porque: "Usa um objeto concreto para contar a história da monarquia, da cultura letrada e da separação entre Brasil e Portugal.",
      temas: ["Biblioteca Nacional", "cultura", "monarquia"],
      historias: ["joanino"],
      link: ol("A longa viagem da biblioteca dos reis Schwarcz")
    },
    {
      id: "a-outra-independencia",
      titulo: "A Outra Independência: o federalismo pernambucano de 1817 a 1824",
      autor: "Evaldo Cabral de Mello",
      ano: 2004,
      area: "primeiro-reinado",
      dificuldade: "avancado",
      resumo: "Evaldo Cabral de Mello mostra que havia projetos alternativos ao do Rio de Janeiro: o federalismo pernambucano de 1817 e da Confederação do Equador.",
      porque: "Questiona a ideia de uma Independência inevitavelmente centralizada e dá voz às províncias derrotadas.",
      temas: ["federalismo", "Pernambuco", "Independência"],
      historias: ["revolucao-pernambucana-1817", "confederacao-do-equador-1824", "primeiro-reinado", "joanino"],
      link: ol("A Outra Independência Evaldo Cabral de Mello")
    },

    // Independência e Primeiro Reinado
    {
      id: "1822-laurentino-gomes",
      capa: {
        arquivo: "/assets/livros/capas/1822-laurentino-gomes.jpg",
        credito: "Murilo (CC BY-SA 3.0)",
        fonte: "https://commons.wikimedia.org/wiki/File:Livro1822.jpg"
      },
      titulo: "1822",
      autor: "Laurentino Gomes",
      ano: 2010,
      area: "primeiro-reinado",
      dificuldade: "introdutorio",
      resumo: "Narrativa jornalística da Independência, de D. Pedro e de José Bonifácio, que dá atenção às guerras nas províncias e aos improvisos do novo Estado.",
      porque: "Boa porta de entrada para entender que a Independência não se resumiu ao 7 de setembro.",
      temas: ["Independência", "D. Pedro I", "divulgação"],
      historias: ["primeiro-reinado", "independencia-do-brasil-1822"],
      link: ol("1822 Laurentino Gomes")
    },
    {
      id: "insultos-impressos",
      titulo: "Insultos Impressos: a guerra dos jornalistas na Independência",
      autor: "Isabel Lustosa",
      ano: 2000,
      area: "primeiro-reinado",
      dificuldade: "intermediario",
      resumo: "Estudo dos jornais e panfletos que travaram a disputa política entre 1821 e 1823, quando a imprensa se tornou arena da separação.",
      porque: "Mostra a Independência como debate público e conflito de projetos, com linguagem viva e pesquisa sólida.",
      temas: ["imprensa", "opinião pública", "Independência"],
      historias: ["independencia-do-brasil-1822", "primeiro-reinado"],
      link: ol("Insultos Impressos Isabel Lustosa")
    },
    {
      id: "d-pedro-i-lustosa",
      titulo: "D. Pedro I: um herói sem nenhum caráter",
      autor: "Isabel Lustosa",
      ano: 2006,
      area: "primeiro-reinado",
      dificuldade: "introdutorio",
      resumo: "Biografia do primeiro imperador que acompanha sua formação, a Independência, a Constituição de 1824, a crise do reinado e a volta a Portugal.",
      porque: "Perfil equilibrado de uma figura cercada de mitos, útil para entender as escolhas pessoais e políticas que levaram à abdicação.",
      temas: ["biografia", "D. Pedro I", "abdicação"],
      historias: ["primeiro-reinado", "constituicao-do-imperio-1824", "abdicacao-de-d-pedro-i-1831"],
      link: ol("D. Pedro I Isabel Lustosa")
    },
    {
      id: "independencia-historia-e-historiografia",
      titulo: "Independência: história e historiografia",
      autor: "István Jancsó (org.)",
      ano: 2005,
      area: "primeiro-reinado",
      dificuldade: "avancado",
      resumo: "Coletânea de especialistas sobre a crise do Antigo Regime português e a formação do Estado e da nação no Brasil.",
      porque: "Reúne o melhor da pesquisa universitária sobre 1822 e mostra como a interpretação da Independência mudou ao longo do tempo.",
      temas: ["historiografia", "nação", "Estado"],
      historias: ["primeiro-reinado", "independencia-do-brasil-1822", "joanino"],
      link: ol("Independência história e historiografia Jancsó")
    },

    // Período Regencial
    {
      id: "o-tempo-saquarema",
      titulo: "O Tempo Saquarema",
      autor: "Ilmar Rohloff de Mattos",
      ano: 1987,
      area: "regencias",
      dificuldade: "avancado",
      resumo: "Análise de como o grupo conservador fluminense, os saquaremas, construiu a ordem imperial e o Estado centralizado a partir do fim das Regências.",
      porque: "Obra-chave para entender a vitória do projeto centralizador e sua ligação com a defesa da escravidão.",
      temas: ["conservadores", "centralização", "ordem imperial"],
      historias: ["regencias", "golpe-da-maioridade-1840", "segundo-reinado"],
      link: ol("O Tempo Saquarema Ilmar Rohloff de Mattos")
    },
    {
      id: "rebeliao-escrava-no-brasil",
      titulo: "Rebelião Escrava no Brasil: a história do levante dos malês em 1835",
      autor: "João José Reis",
      ano: 1986,
      area: "regencias",
      dificuldade: "intermediario",
      resumo: "Reconstituição do levante de africanos muçulmanos em Salvador, em 1835, de sua organização, de seus participantes e da repressão que se seguiu.",
      porque: "Referência sobre resistência escrava urbana e sobre o medo senhorial que marcou a política das Regências.",
      temas: ["malês", "resistência escrava", "Bahia"],
      historias: ["regencias", "inicio-da-cabanagem-e-farroupilha-1835"],
      link: ol("Rebelião escrava no Brasil João José Reis")
    },
    {
      id: "a-revolucao-farroupilha",
      titulo: "A Revolução Farroupilha",
      autor: "Sandra Jatahy Pesavento",
      ano: 1985,
      area: "regencias",
      dificuldade: "introdutorio",
      resumo: "Introdução curta à guerra de 1835 a 1845 no Rio Grande do Sul, com atenção aos interesses dos estancieiros e à economia do charque.",
      porque: "Separa a revolta real do mito regional e explica por que o conflito durou dez anos.",
      temas: ["Farroupilha", "Rio Grande do Sul", "charque"],
      historias: ["inicio-da-cabanagem-e-farroupilha-1835", "regencias"],
      link: ol("A Revolução Farroupilha Sandra Pesavento")
    },
    {
      id: "o-brasil-imperial",
      titulo: "O Brasil Imperial (3 volumes)",
      autor: "Keila Grinberg e Ricardo Salles (orgs.)",
      ano: 2009,
      area: "regencias",
      dificuldade: "avancado",
      resumo: "Coleção que reúne especialistas sobre o Império de 1808 a 1889: política, escravidão, economia, revoltas, guerra e cultura.",
      porque: "Atualiza o conhecimento sobre o século XIX brasileiro e é ótima obra de consulta para qualquer tema do Império.",
      temas: ["Império", "historiografia", "consulta"],
      historias: ["regencias", "segundo-reinado", "ato-adicional-1834"],
      link: ol("O Brasil Imperial Grinberg Salles")
    },

    // Segundo Reinado
    {
      id: "as-barbas-do-imperador",
      titulo: "As Barbas do Imperador: D. Pedro II, um monarca nos trópicos",
      autor: "Lilia M. Schwarcz",
      ano: 1998,
      area: "segundo-reinado",
      dificuldade: "intermediario",
      resumo: "Estudo da construção da imagem de D. Pedro II e da monarquia brasileira: rituais, retratos, fotografia, ciência e símbolos de um império nos trópicos.",
      porque: "Mostra como a monarquia se legitimava por meio da cultura e da imagem, ajudando a explicar a memória positiva do imperador.",
      temas: ["D. Pedro II", "imagem do poder", "fotografia"],
      historias: ["segundo-reinado", "dom-pedro-ii-abolicao-e-queda-do-imperio", "golpe-da-maioridade-1840"],
      link: ol("As barbas do imperador Schwarcz")
    },
    {
      id: "d-pedro-ii-jose-murilo",
      titulo: "D. Pedro II: ser ou não ser",
      autor: "José Murilo de Carvalho",
      ano: 2007,
      area: "segundo-reinado",
      dificuldade: "introdutorio",
      resumo: "Biografia concisa que acompanha o imperador da infância ao exílio, entre o dever do cargo e a vocação de homem de letras e ciências.",
      porque: "Curta, precisa e escrita por um dos maiores historiadores do Império. Ideal para quem quer conhecer o homem além do mito.",
      temas: ["biografia", "D. Pedro II", "monarquia"],
      historias: ["segundo-reinado", "dom-pedro-ii-abolicao-e-queda-do-imperio"],
      link: ol("D. Pedro II José Murilo de Carvalho")
    },
    {
      id: "a-construcao-da-ordem",
      titulo: "A Construção da Ordem / Teatro de Sombras",
      autor: "José Murilo de Carvalho",
      ano: 1980,
      area: "segundo-reinado",
      dificuldade: "avancado",
      resumo: "Estudo da elite política imperial, de sua formação em Coimbra e nas faculdades de Direito, e de como ela operou o Estado monárquico.",
      porque: "Explica o funcionamento real do sistema político do Império: gabinetes, Poder Moderador, eleições e a dependência mútua entre Coroa e grandes proprietários.",
      temas: ["elite política", "Poder Moderador", "Estado imperial"],
      historias: ["segundo-reinado", "dom-pedro-ii-abolicao-e-queda-do-imperio", "constituicao-do-imperio-1824"],
      link: ol("A construção da ordem José Murilo de Carvalho")
    },
    {
      id: "maldita-guerra",
      titulo: "Maldita Guerra: nova história da Guerra do Paraguai",
      autor: "Francisco Doratioto",
      ano: 2002,
      area: "segundo-reinado",
      dificuldade: "intermediario",
      resumo: "História diplomática e militar da guerra de 1864 a 1870, baseada em arquivos dos países envolvidos, que revê interpretações simplificadoras do conflito.",
      porque: "A obra de referência sobre a guerra. Desmonta tanto a versão patriótica quanto a tese de que o conflito teria sido simplesmente obra do imperialismo britânico.",
      temas: ["Guerra do Paraguai", "diplomacia", "Exército"],
      historias: ["inicio-da-guerra-do-paraguai-1864", "segundo-reinado", "dom-pedro-ii-abolicao-e-queda-do-imperio"],
      link: ol("Maldita Guerra Francisco Doratioto")
    },
    {
      id: "o-abolicionismo-nabuco",
      titulo: "O Abolicionismo",
      autor: "Joaquim Nabuco",
      ano: 1883,
      area: "segundo-reinado",
      dificuldade: "intermediario",
      resumo: "Manifesto escrito no exílio em Londres que expõe a escravidão como base de todo o atraso nacional e defende sua abolição pela via parlamentar.",
      porque: "Documento central da campanha abolicionista, escrito por um de seus líderes. Leia como argumento político de época, atento a seus limites de classe.",
      temas: ["abolicionismo", "Parlamento", "escravidão"],
      historias: ["lei-aurea-1888", "segundo-reinado", "dom-pedro-ii-abolicao-e-queda-do-imperio"],
      link: ol("O Abolicionismo Joaquim Nabuco")
    },
    {
      id: "flores-votos-e-balas",
      titulo: "Flores, Votos e Balas: o movimento abolicionista brasileiro (1868-88)",
      autor: "Angela Alonso",
      ano: 2015,
      area: "segundo-reinado",
      dificuldade: "intermediario",
      resumo: "História do abolicionismo como movimento social: conferências, teatro, imprensa, eleições e, no fim, apoio a fugas e confrontos diretos.",
      porque: "Mostra que a abolição foi conquistada por mobilização pública, e não concedida. Excelente para entender a radicalização dos anos 1880.",
      temas: ["movimento social", "abolição", "mobilização"],
      historias: ["lei-aurea-1888", "lei-do-ventre-livre-1871", "dom-pedro-ii-abolicao-e-queda-do-imperio", "segundo-reinado"],
      link: ol("Flores votos e balas Angela Alonso")
    },
    {
      id: "the-sacred-cause",
      titulo: "The Sacred Cause",
      autor: "Jeffrey D. Needell",
      ano: 2020,
      area: "segundo-reinado",
      dificuldade: "avancado",
      resumo: "Needell examina o abolicionismo no Rio de Janeiro e a mobilização afro-brasileira que pressionou a política imperial até 1888 (em inglês).",
      porque: "Contribuição recente que liga mobilização negra, imprensa e crise da elite imperial, tema central do fim da monarquia.",
      temas: ["mobilização afro-brasileira", "abolicionismo", "Rio de Janeiro"],
      historias: ["dom-pedro-ii-abolicao-e-queda-do-imperio", "lei-aurea-1888"],
      link: ol("The Sacred Cause Needell")
    },
    {
      id: "visoes-da-liberdade",
      titulo: "Visões da Liberdade",
      autor: "Sidney Chalhoub",
      ano: 1990,
      area: "segundo-reinado",
      dificuldade: "intermediario",
      resumo: "A partir de processos judiciais da Corte, Chalhoub mostra como pessoas escravizadas negociavam, resistiam e interpretavam a liberdade nas últimas décadas da escravidão.",
      porque: "Coloca os escravizados como sujeitos que pressionaram o fim do sistema, e não como beneficiários passivos da lei.",
      temas: ["escravidão urbana", "liberdade", "Justiça"],
      historias: ["lei-do-ventre-livre-1871", "lei-aurea-1888", "dom-pedro-ii-abolicao-e-queda-do-imperio"],
      link: ol("Visões da Liberdade Sidney Chalhoub")
    },
    {
      id: "orfeu-de-carapinha",
      titulo: "Orfeu de Carapinha: a trajetória de Luiz Gama",
      autor: "Elciene Azevedo",
      ano: 1999,
      area: "segundo-reinado",
      dificuldade: "intermediario",
      resumo: "Biografia de Luiz Gama, que foi escravizado ilegalmente na infância e se tornou poeta, jornalista e advogado de centenas de pessoas em ações de liberdade.",
      porque: "Revela a luta jurídica contra a escravidão e o papel de intelectuais negros no abolicionismo.",
      temas: ["Luiz Gama", "ações de liberdade", "São Paulo"],
      historias: ["dom-pedro-ii-abolicao-e-queda-do-imperio", "lei-aurea-1888"],
      link: ol("Orfeu de carapinha Elciene Azevedo")
    },
    {
      id: "da-senzala-a-colonia",
      titulo: "Da Senzala à Colônia",
      autor: "Emília Viotti da Costa",
      ano: 1966,
      area: "segundo-reinado",
      dificuldade: "avancado",
      resumo: "Estudo da transição do trabalho escravo para o trabalho livre nas áreas cafeeiras de São Paulo, com ênfase nas condições materiais e nas resistências.",
      porque: "Clássico sobre o fim da escravidão no centro mais dinâmico da economia imperial e sobre a chegada dos imigrantes.",
      temas: ["café", "trabalho livre", "imigração"],
      historias: ["segundo-reinado", "lei-aurea-1888"],
      link: ol("Da Senzala à Colônia Emília Viotti da Costa")
    },
    {
      id: "da-monarquia-a-republica",
      titulo: "Da Monarquia à República: momentos decisivos",
      autor: "Emília Viotti da Costa",
      ano: 1977,
      area: "segundo-reinado",
      dificuldade: "intermediario",
      resumo: "Ensaios sobre a Independência, a Lei de Terras, a abolição e a Proclamação da República que relacionam transformações econômicas, sociais e políticas.",
      porque: "Excelente para compreender por que o Império se enfraqueceu: a análise vai além da escravidão e das biografias.",
      temas: ["crise do Império", "Lei de Terras", "República"],
      historias: ["dom-pedro-ii-abolicao-e-queda-do-imperio", "proclamacao-da-republica-1889", "segundo-reinado"],
      link: ol("Da Monarquia à República Emília Viotti da Costa")
    },
    {
      id: "o-ocaso-do-imperio",
      titulo: "O Ocaso do Império",
      autor: "Oliveira Vianna",
      ano: 1925,
      area: "segundo-reinado",
      dificuldade: "avancado",
      resumo: "Interpretação clássica da crise final da monarquia, atribuída à abolição, à questão militar, à questão religiosa e ao avanço das ideias republicanas.",
      porque: "Fonte importante para a historiografia da queda do Império. Deve ser lida criticamente: o autor tinha posições autoritárias e racistas, típicas de parte do pensamento de seu tempo.",
      temas: ["queda da monarquia", "questão militar", "pensamento conservador"],
      historias: ["dom-pedro-ii-abolicao-e-queda-do-imperio", "proclamacao-da-republica-1889"],
      link: ol("O Ocaso do Império Oliveira Vianna")
    },

    // Primeira República
    {
      id: "os-bestializados",
      titulo: "Os Bestializados: o Rio de Janeiro e a República que não foi",
      autor: "José Murilo de Carvalho",
      ano: 1987,
      area: "primeira-republica",
      dificuldade: "intermediario",
      resumo: "Análise da relação entre o novo regime e a população do Rio de Janeiro, excluída da política formal, mas ativa em revoltas e formas próprias de participação.",
      porque: "Clássico sobre os limites da cidadania na República nascente; inclui a Revolta da Vacina.",
      temas: ["cidadania", "Rio de Janeiro", "participação popular"],
      historias: ["proclamacao-da-republica-1889", "revolta-da-vacina-1904", "primeira-republica", "dom-pedro-ii-abolicao-e-queda-do-imperio"],
      link: ol("Os Bestializados José Murilo de Carvalho")
    },
    {
      id: "a-formacao-das-almas",
      titulo: "A Formação das Almas: o imaginário da República no Brasil",
      autor: "José Murilo de Carvalho",
      ano: 1990,
      area: "primeira-republica",
      dificuldade: "intermediario",
      resumo: "Estudo dos símbolos com que os republicanos tentaram legitimar o regime: heróis (como Tiradentes), bandeira, hino e alegorias.",
      porque: "Mostra a disputa pela memória da Proclamação e a construção de mitos nacionais que ainda usamos.",
      temas: ["símbolos", "Tiradentes", "memória"],
      historias: ["proclamacao-da-republica-1889", "inconfidencia-mineira-1789", "primeira-republica"],
      link: ol("A formação das almas José Murilo de Carvalho")
    },
    {
      id: "coronelismo-enxada-e-voto",
      titulo: "Coronelismo, Enxada e Voto",
      autor: "Victor Nunes Leal",
      ano: 1949,
      area: "primeira-republica",
      dificuldade: "avancado",
      resumo: "Análise do coronelismo como compromisso entre o poder público fortalecido e o poder privado decadente dos chefes locais, sustentado pelo controle do voto rural.",
      porque: "Obra fundadora da ciência política brasileira. Indispensável para entender a política dos governadores e a herança do clientelismo.",
      temas: ["coronelismo", "voto", "municípios"],
      historias: ["primeira-republica", "constituicao-republicana-1891"],
      link: ol("Coronelismo Enxada e Voto Victor Nunes Leal")
    },
    {
      id: "os-sertoes",
      capa: {
        arquivo: "/assets/livros/capas/os-sertoes.jpg",
        credito: "Euclides da Cunha (1866-1909) (Public domain)",
        fonte: "https://commons.wikimedia.org/wiki/File:Os_Sert%C3%B5es_livro_1902.jpg"
      },
      titulo: "Os Sertões",
      autor: "Euclides da Cunha",
      ano: 1902,
      area: "primeira-republica",
      dificuldade: "avancado",
      resumo: "Relato e ensaio sobre a Guerra de Canudos, dividido em \"A Terra\", \"O Homem\" e \"A Luta\", que denuncia o massacre cometido pelas forças republicanas.",
      porque: "Monumento literário e documento histórico. Leia atento às teorias raciais da época, que o próprio relato da guerra acaba por contradizer.",
      temas: ["Canudos", "sertão", "literatura"],
      historias: ["guerra-de-canudos-1896-1897", "primeira-republica"],
      link: ol("Os Sertões Euclides da Cunha")
    },
    {
      id: "a-revolta-da-vacina",
      titulo: "A Revolta da Vacina: mentes insanas em corpos rebeldes",
      autor: "Nicolau Sevcenko",
      ano: 1984,
      area: "primeira-republica",
      dificuldade: "introdutorio",
      resumo: "Livro curto sobre a revolta de 1904 no Rio, que liga a vacinação obrigatória às demolições, remoções e ao autoritarismo da reforma urbana.",
      porque: "Explica uma revolta frequentemente reduzida a \"ignorância\" e mostra o choque entre modernização e população pobre.",
      temas: ["Revolta da Vacina", "reforma urbana", "saúde pública"],
      historias: ["revolta-da-vacina-1904", "primeira-republica"],
      link: ol("A Revolta da Vacina Nicolau Sevcenko")
    },
    {
      id: "os-militares-e-a-republica",
      titulo: "Os Militares e a República",
      autor: "Celso Castro",
      ano: 1995,
      area: "primeira-republica",
      dificuldade: "intermediario",
      resumo: "Estudo da \"mocidade militar\" formada na Escola Militar da Praia Vermelha, seu positivismo e sua participação no golpe de 15 de novembro.",
      porque: "Mostra por que jovens oficiais aderiram à República e como o Exército passou a se ver como ator político.",
      temas: ["Exército", "positivismo", "15 de novembro"],
      historias: ["proclamacao-da-republica-1889", "dom-pedro-ii-abolicao-e-queda-do-imperio", "primeira-republica"],
      link: ol("Os militares e a República Celso Castro")
    },
    {
      id: "messianismo-e-conflito-social",
      titulo: "Messianismo e Conflito Social: a guerra sertaneja do Contestado",
      autor: "Maurício Vinhas de Queiroz",
      ano: 1966,
      area: "primeira-republica",
      dificuldade: "avancado",
      resumo: "Análise da Guerra do Contestado (1912-1916), no Sul do país, ligando a religiosidade popular à expropriação de terras e à ferrovia.",
      porque: "Referência sobre um conflito pouco conhecido, que guarda paralelos com Canudos.",
      temas: ["Contestado", "terra", "messianismo"],
      historias: ["primeira-republica", "guerra-de-canudos-1896-1897"],
      link: ol("Messianismo e conflito social Vinhas de Queiroz")
    },
    {
      id: "a-revolta-da-chibata",
      titulo: "A Revolta da Chibata",
      autor: "Edmar Morel",
      ano: 1959,
      area: "primeira-republica",
      dificuldade: "introdutorio",
      resumo: "Reportagem histórica sobre a revolta dos marinheiros de 1910, liderada por João Cândido, contra os castigos físicos na Marinha.",
      porque: "Recuperou a memória de João Cândido e de uma revolta que expôs a herança escravista nas Forças Armadas.",
      temas: ["Marinha", "João Cândido", "castigos físicos"],
      historias: ["primeira-republica"],
      link: ol("A Revolta da Chibata Edmar Morel")
    },
    {
      id: "1922-a-semana-que-nao-terminou",
      titulo: "1922: a semana que não terminou",
      autor: "Marcos Augusto Gonçalves",
      ano: 2012,
      area: "primeira-republica",
      dificuldade: "introdutorio",
      resumo: "Reconstituição da Semana de Arte Moderna, de seus bastidores, participantes e da memória que transformou o evento em mito fundador.",
      porque: "Leitura acessível que separa o que aconteceu em 1922 do que foi construído depois sobre o modernismo.",
      temas: ["modernismo", "Semana de 22", "São Paulo"],
      historias: ["semana-de-arte-moderna-1922", "primeira-republica"],
      link: ol("1922 a semana que não terminou")
    },

    // Era Vargas
    {
      id: "getulio-lira-neto",
      titulo: "Getúlio (trilogia)",
      autor: "Lira Neto",
      ano: 2012,
      area: "vargas",
      dificuldade: "intermediario",
      resumo: "Biografia em três volumes (2012-2014) que acompanha Vargas da juventude em São Borja ao suicídio em 1954.",
      porque: "A mais completa biografia de Vargas, de leitura fluente. Permite acompanhar a Revolução de 1930, o Estado Novo e o retorno ao poder em detalhe.",
      temas: ["Getúlio Vargas", "biografia", "Estado Novo"],
      historias: ["vargas", "revolucao-de-1930", "estado-novo-1937", "republica-1946"],
      link: ol("Getúlio Lira Neto")
    },
    {
      id: "a-revolucao-de-1930-fausto",
      titulo: "A Revolução de 1930: historiografia e história",
      autor: "Boris Fausto",
      ano: 1970,
      area: "vargas",
      dificuldade: "avancado",
      resumo: "Fausto questiona a leitura de 1930 como revolução da burguesia industrial e propõe a ideia de um \"Estado de compromisso\" entre frações das elites.",
      porque: "Livro decisivo para entender a natureza da ruptura de 1930 e o tipo de Estado que dela saiu.",
      temas: ["Revolução de 1930", "Estado de compromisso", "oligarquias"],
      historias: ["revolucao-de-1930", "vargas", "primeira-republica"],
      link: ol("A Revolução de 1930 Boris Fausto")
    },
    {
      id: "a-invencao-do-trabalhismo",
      titulo: "A Invenção do Trabalhismo",
      autor: "Angela de Castro Gomes",
      ano: 1988,
      area: "vargas",
      dificuldade: "avancado",
      resumo: "Estudo de como o Estado varguista construiu um pacto com os trabalhadores, combinando direitos sociais, sindicalismo oficial e propaganda.",
      porque: "Revê a ideia de que os trabalhadores foram apenas manipulados e mostra a relação de troca que sustentou o trabalhismo.",
      temas: ["trabalhismo", "sindicatos", "direitos sociais"],
      historias: ["consolidacao-das-leis-do-trabalho-1943", "vargas", "estado-novo-1937"],
      link: ol("A invenção do trabalhismo Angela de Castro Gomes")
    },
    {
      id: "estado-novo-ideologia-e-poder",
      titulo: "Estado Novo: ideologia e poder",
      autor: "Lúcia Lippi Oliveira, Mônica P. Velloso e Angela de Castro Gomes",
      ano: 1982,
      area: "vargas",
      dificuldade: "avancado",
      resumo: "Ensaios sobre as ideias, os intelectuais e a propaganda que deram sustentação ao regime de 1937.",
      porque: "Ajuda a entender como o autoritarismo do Estado Novo foi pensado e justificado por seus ideólogos.",
      temas: ["Estado Novo", "intelectuais", "propaganda"],
      historias: ["estado-novo-1937", "vargas"],
      link: ol("Estado Novo ideologia e poder")
    },
    {
      id: "cidadania-e-justica",
      titulo: "Cidadania e Justiça",
      autor: "Wanderley Guilherme dos Santos",
      ano: 1979,
      area: "vargas",
      dificuldade: "avancado",
      resumo: "Formula o conceito de \"cidadania regulada\": no pós-1930, direitos sociais dependiam de ter profissão reconhecida pelo Estado e carteira de trabalho.",
      porque: "Conceito indispensável para entender quem foi incluído e quem ficou de fora da proteção social varguista.",
      temas: ["cidadania regulada", "política social", "trabalho"],
      historias: ["consolidacao-das-leis-do-trabalho-1943", "vargas", "constituicao-de-1934"],
      link: ol("Cidadania e Justiça Wanderley Guilherme dos Santos")
    },
    {
      id: "memorias-do-carcere",
      titulo: "Memórias do Cárcere",
      autor: "Graciliano Ramos",
      ano: 1953,
      area: "vargas",
      dificuldade: "intermediario",
      resumo: "Relato do escritor sobre sua prisão em 1936, sem acusação formal, na repressão que se seguiu ao levante comunista de 1935.",
      porque: "Testemunho literário da escalada autoritária que levou ao Estado Novo.",
      temas: ["repressão", "testemunho", "literatura"],
      historias: ["estado-novo-1937", "vargas"],
      link: ol("Memórias do Cárcere Graciliano Ramos")
    },
    {
      id: "olga",
      titulo: "Olga",
      autor: "Fernando Morais",
      ano: 1985,
      area: "vargas",
      dificuldade: "introdutorio",
      resumo: "Biografia de Olga Benário, militante comunista alemã presa no Brasil após o levante de 1935 e entregue grávida ao governo nazista.",
      porque: "Mostra, a partir de uma trajetória individual, a repressão do governo Vargas e suas relações com a Alemanha nazista antes da guerra.",
      temas: ["repressão", "1935", "biografia"],
      historias: ["vargas", "estado-novo-1937"],
      link: ol("Olga Fernando Morais")
    },

    // República de 1946
    {
      id: "de-getulio-a-castelo",
      titulo: "Brasil: de Getúlio a Castelo",
      autor: "Thomas E. Skidmore",
      ano: 1967,
      area: "republica-1946",
      dificuldade: "intermediario",
      resumo: "História política do Brasil entre 1930 e 1964, com foco na experiência democrática de 1946 e na crise que levou ao golpe.",
      porque: "Clássico da \"brasilianista\" que segue útil como narrativa de conjunto do período democrático.",
      temas: ["República de 1946", "populismo", "crise de 1964"],
      historias: ["republica-1946", "ruptura-institucional-1964", "criacao-da-petrobras-1953", "renuncia-de-janio-quadros-1961"],
      link: ol("Politics in Brazil 1930-1964 Skidmore")
    },
    {
      id: "o-governo-kubitschek",
      titulo: "O Governo Kubitschek",
      autor: "Maria Victoria de Mesquita Benevides",
      ano: 1976,
      area: "republica-1946",
      dificuldade: "avancado",
      resumo: "Análise de como JK combinou crescimento econômico acelerado, Plano de Metas e estabilidade política com apoio de PSD, PTB e Forças Armadas.",
      porque: "Explica por que o governo JK foi o único do período a terminar o mandato sem ruptura.",
      temas: ["Plano de Metas", "JK", "estabilidade política"],
      historias: ["inicio-do-governo-juscelino-kubitschek-1956", "inauguracao-de-brasilia-1960", "republica-1946"],
      link: ol("O governo Kubitschek Benevides")
    },
    {
      id: "o-populismo-na-politica-brasileira",
      titulo: "O Populismo na Política Brasileira",
      autor: "Francisco Weffort",
      ano: 1978,
      area: "republica-1946",
      dificuldade: "avancado",
      resumo: "Ensaios que interpretam o período 1930-1964 a partir da noção de populismo, relação entre líderes carismáticos e massas urbanas.",
      porque: "Conceito central — e muito criticado — do debate sobre a República de 1946. Leia junto com as revisões de Angela de Castro Gomes e Jorge Ferreira.",
      temas: ["populismo", "massas urbanas", "Estado"],
      historias: ["republica-1946", "vargas"],
      link: ol("O populismo na política brasileira Weffort")
    },
    {
      id: "joao-goulart-uma-biografia",
      titulo: "João Goulart: uma biografia",
      autor: "Jorge Ferreira",
      ano: 2011,
      area: "republica-1946",
      dificuldade: "intermediario",
      resumo: "Biografia de Jango que acompanha sua trajetória no PTB, a crise da posse em 1961, as reformas de base e o golpe de 1964.",
      porque: "Ajuda a entender o governo Goulart sem cair nas caricaturas produzidas pelos dois lados da polarização.",
      temas: ["João Goulart", "reformas de base", "PTB"],
      historias: ["renuncia-de-janio-quadros-1961", "ruptura-institucional-1964", "republica-1946"],
      link: ol("João Goulart uma biografia Jorge Ferreira")
    },
    {
      id: "1964-a-conquista-do-estado",
      titulo: "1964: a conquista do Estado",
      autor: "René Armand Dreifuss",
      ano: 1981,
      area: "republica-1946",
      dificuldade: "avancado",
      resumo: "Pesquisa sobre a articulação civil-empresarial (IPES e IBAD) que preparou e apoiou o golpe de 1964.",
      porque: "Mostra que 1964 não foi obra apenas dos quartéis e documenta a participação de empresários e associações civis.",
      temas: ["golpe de 1964", "empresariado", "IPES"],
      historias: ["ruptura-institucional-1964", "republica-1946"],
      link: ol("1964 A conquista do Estado Dreifuss")
    },
    {
      id: "sessenta-e-quatro-anatomia-da-crise",
      titulo: "Sessenta e Quatro: anatomia da crise",
      autor: "Wanderley Guilherme dos Santos",
      ano: 1986,
      area: "republica-1946",
      dificuldade: "avancado",
      resumo: "Análise da paralisia decisória do sistema político entre 1961 e 1964, com fragmentação partidária e radicalização.",
      porque: "Complementa as explicações econômicas e conspiratórias do golpe com uma análise institucional.",
      temas: ["paralisia decisória", "partidos", "crise institucional"],
      historias: ["ruptura-institucional-1964", "republica-1946"],
      link: ol("Sessenta e quatro anatomia da crise")
    },

    // Regime Militar
    {
      id: "colecao-ditadura-gaspari",
      titulo: "A Ditadura Envergonhada (coleção O Brasil da Ditadura)",
      autor: "Elio Gaspari",
      ano: 2002,
      area: "regime-militar",
      dificuldade: "intermediario",
      resumo: "Primeiro volume de uma coleção em cinco livros (2002-2016) que narra o regime militar a partir de arquivos de Geisel e Golbery e de ampla pesquisa documental.",
      porque: "A narrativa mais detalhada do regime, do golpe ao fim do governo Figueiredo. Os volumes seguintes tratam do AI-5, da repressão e da abertura.",
      temas: ["regime militar", "repressão", "abertura"],
      historias: ["regime-militar", "ruptura-institucional-1964", "ai-5-1968", "lei-da-anistia-1979"],
      link: ol("A Ditadura Envergonhada Elio Gaspari")
    },
    {
      id: "brasil-nunca-mais",
      titulo: "Brasil: Nunca Mais",
      autor: "Arquidiocese de São Paulo",
      ano: 1985,
      area: "regime-militar",
      dificuldade: "intermediario",
      resumo: "Resultado de um projeto clandestino que copiou processos da Justiça Militar e documentou, com as palavras dos próprios processos, a tortura praticada pelo regime.",
      porque: "Documento histórico fundamental sobre as violações de direitos humanos, produzido ainda durante a transição.",
      temas: ["tortura", "direitos humanos", "Justiça Militar"],
      historias: ["regime-militar", "ai-5-1968", "lei-da-anistia-1979"],
      link: ol("Brasil Nunca Mais")
    },
    {
      id: "1968-o-ano-que-nao-terminou",
      titulo: "1968: o ano que não terminou",
      autor: "Zuenir Ventura",
      ano: 1988,
      area: "regime-militar",
      dificuldade: "introdutorio",
      resumo: "Reportagem sobre o ano de 1968 no Brasil: movimento estudantil, cultura, Passeata dos Cem Mil e o caminho até o AI-5.",
      porque: "Leitura envolvente para entender o clima político e cultural que antecedeu o endurecimento do regime.",
      temas: ["1968", "movimento estudantil", "AI-5"],
      historias: ["ai-5-1968", "regime-militar"],
      link: ol("1968 o ano que não terminou Zuenir Ventura")
    },
    {
      id: "de-castelo-a-tancredo",
      titulo: "Brasil: de Castelo a Tancredo",
      autor: "Thomas E. Skidmore",
      ano: 1988,
      area: "regime-militar",
      dificuldade: "intermediario",
      resumo: "História política do regime de 1964 a 1985, com atenção à economia, às disputas internas das Forças Armadas e à abertura.",
      porque: "Boa visão de conjunto, que articula política e economia do milagre à crise da dívida.",
      temas: ["regime militar", "milagre econômico", "transição"],
      historias: ["regime-militar", "transicao-para-o-governo-civil-1985", "diretas-ja-1983-1984"],
      link: ol("The Politics of Military Rule in Brazil Skidmore")
    },
    {
      id: "estado-e-oposicao-no-brasil",
      titulo: "Estado e Oposição no Brasil (1964-1984)",
      autor: "Maria Helena Moreira Alves",
      ano: 1984,
      area: "regime-militar",
      dificuldade: "avancado",
      resumo: "Análise da Doutrina de Segurança Nacional, dos atos institucionais e das formas de oposição — legais e clandestinas — ao regime.",
      porque: "Explica a engenharia institucional do autoritarismo e como a sociedade civil reagiu a ela.",
      temas: ["segurança nacional", "atos institucionais", "oposição"],
      historias: ["regime-militar", "ai-5-1968", "diretas-ja-1983-1984"],
      link: ol("Estado e oposição no Brasil Moreira Alves")
    },
    {
      id: "combate-nas-trevas",
      titulo: "Combate nas Trevas",
      autor: "Jacob Gorender",
      ano: 1987,
      area: "regime-militar",
      dificuldade: "intermediario",
      resumo: "História da esquerda brasileira e da luta armada contra o regime, escrita por um historiador que foi militante e preso político.",
      porque: "Análise crítica, inclusive de dentro, das organizações que optaram pela guerrilha.",
      temas: ["luta armada", "esquerda", "repressão"],
      historias: ["regime-militar", "ai-5-1968"],
      link: ol("Combate nas trevas Gorender")
    },
    {
      id: "ditadura-e-democracia-no-brasil",
      titulo: "Ditadura e Democracia no Brasil",
      autor: "Daniel Aarão Reis",
      ano: 2014,
      area: "regime-militar",
      dificuldade: "introdutorio",
      resumo: "Síntese do período 1964-1988 que discute o apoio civil ao regime, a memória da ditadura e a transição negociada.",
      porque: "Leitura curta e provocativa, publicada nos 50 anos do golpe, que questiona memórias confortáveis sobre o período.",
      temas: ["memória", "apoio civil", "transição"],
      historias: ["regime-militar", "lei-da-anistia-1979", "constituicao-federal-1988"],
      link: ol("Ditadura e democracia no Brasil Daniel Aarão Reis")
    },
    {
      id: "relatorio-cnv",
      titulo: "Relatório da Comissão Nacional da Verdade",
      autor: "Comissão Nacional da Verdade",
      ano: 2014,
      area: "regime-militar",
      dificuldade: "avancado",
      resumo: "Relatório oficial que apurou graves violações de direitos humanos entre 1946 e 1988, com ênfase no regime militar, e identificou vítimas e responsáveis.",
      porque: "Documento de Estado, disponível gratuitamente, essencial para conhecer mortes, desaparecimentos e a estrutura da repressão.",
      temas: ["direitos humanos", "desaparecidos", "memória"],
      historias: ["regime-militar", "lei-da-anistia-1979", "ai-5-1968"],
      link: "http://cnv.memoriasreveladas.gov.br/"
    },

    // Nova República
    {
      id: "cidadania-no-brasil",
      titulo: "Cidadania no Brasil: o longo caminho",
      autor: "José Murilo de Carvalho",
      ano: 2001,
      area: "nova-republica",
      dificuldade: "introdutorio",
      resumo: "Percurso dos direitos civis, políticos e sociais no Brasil, mostrando que aqui os direitos sociais vieram antes dos políticos e civis.",
      porque: "Leitura essencial para entender a Constituição de 1988 e os limites da cidadania brasileira.",
      temas: ["cidadania", "direitos", "democracia"],
      historias: ["nova-republica", "constituicao-federal-1988", "primeira-republica"],
      link: ol("Cidadania no Brasil o longo caminho")
    },
    {
      id: "a-real-historia-do-real",
      titulo: "A Real História do Real",
      autor: "Maria Clara R. M. do Prado",
      ano: 2005,
      area: "nova-republica",
      dificuldade: "introdutorio",
      resumo: "Reportagem sobre a concepção e a implantação do Plano Real, com os bastidores da equipe econômica e da URV.",
      porque: "Explica de forma acessível como a hiperinflação foi vencida e por que planos anteriores fracassaram.",
      temas: ["Plano Real", "inflação", "URV"],
      historias: ["plano-real-1994", "nova-republica"],
      link: ol("A real história do Real Maria Clara do Prado")
    },
    {
      id: "noticias-do-planalto",
      titulo: "Notícias do Planalto: a imprensa e Fernando Collor",
      autor: "Mario Sergio Conti",
      ano: 1999,
      area: "nova-republica",
      dificuldade: "introdutorio",
      resumo: "Reportagem sobre a relação entre os grandes veículos de imprensa e Fernando Collor, da eleição de 1989 ao impeachment de 1992.",
      porque: "Mostra o papel da imprensa na ascensão e na queda do primeiro presidente eleito diretamente depois da ditadura.",
      temas: ["imprensa", "Collor", "impeachment"],
      historias: ["impeachment-de-fernando-collor-1992", "primeira-eleicao-presidencial-direta-desde-1960-1989"],
      link: ol("Notícias do Planalto Mario Sergio Conti")
    },
    {
      id: "executivo-e-legislativo",
      titulo: "Executivo e Legislativo na Nova Ordem Constitucional",
      autor: "Argelina Figueiredo e Fernando Limongi",
      ano: 1999,
      area: "nova-republica",
      dificuldade: "avancado",
      resumo: "Com dados de votações, os autores mostram que, após 1988, presidentes conseguem governar com partidos disciplinados graças aos poderes de agenda.",
      porque: "Contraria a ideia de um sistema ingovernável e é referência para entender o presidencialismo brasileiro.",
      temas: ["Congresso", "presidencialismo", "partidos"],
      historias: ["nova-republica", "constituicao-federal-1988"],
      link: ol("Executivo e Legislativo na nova ordem constitucional")
    },
    {
      id: "presidencialismo-de-coalizao",
      titulo: "Presidencialismo de Coalizão",
      autor: "Sérgio Abranches",
      ano: 2018,
      area: "nova-republica",
      dificuldade: "intermediario",
      resumo: "O autor do conceito revisita o presidencialismo de coalizão, da República de 1946 aos impeachments de Collor e Dilma.",
      porque: "Explica como governos montam maiorias no Congresso e por que as crises de coalizão terminaram duas vezes em impeachment.",
      temas: ["coalizões", "impeachment", "sistema político"],
      historias: ["nova-republica", "impeachment-de-dilma-rousseff-2016", "impeachment-de-fernando-collor-1992"],
      link: ol("Presidencialismo de coalizão Sérgio Abranches")
    },
    {
      id: "os-sentidos-do-lulismo",
      titulo: "Os Sentidos do Lulismo",
      autor: "André Singer",
      ano: 2012,
      area: "nova-republica",
      dificuldade: "intermediario",
      resumo: "Singer analisa o realinhamento eleitoral de 2006, quando os mais pobres passaram a votar em Lula, e o projeto de reformismo fraco que o sustentou.",
      porque: "Leitura central para entender a política brasileira dos anos 2000 e a base social dos governos petistas.",
      temas: ["lulismo", "realinhamento eleitoral", "pobreza"],
      historias: ["inicio-do-primeiro-governo-lula-2003", "eleicao-de-dilma-rousseff-2010", "nova-republica"],
      link: ol("Os sentidos do lulismo André Singer")
    },
    {
      id: "o-lulismo-em-crise",
      titulo: "O Lulismo em Crise",
      autor: "André Singer",
      ano: 2018,
      area: "nova-republica",
      dificuldade: "intermediario",
      resumo: "Análise do governo Dilma Rousseff, de seu \"ensaio desenvolvimentista\", das manifestações de 2013 e do caminho até o impeachment de 2016.",
      porque: "Interpretação influente da crise política de 2013-2016, escrita por um autor próximo ao campo que analisa; leia em diálogo com visões divergentes.",
      temas: ["governo Dilma", "2013", "impeachment"],
      historias: ["impeachment-de-dilma-rousseff-2016", "nova-republica"],
      link: ol("O lulismo em crise André Singer")
    },
    {
      id: "o-brasil-dobrou-a-direita",
      titulo: "O Brasil Dobrou à Direita",
      autor: "Jairo Nicolau",
      ano: 2020,
      area: "nova-republica",
      dificuldade: "introdutorio",
      resumo: "Radiografia da eleição de 2018 baseada em dados: quem votou em Jair Bolsonaro, onde e por quê.",
      porque: "Usa estatística eleitoral para substituir impressões por evidências sobre uma eleição decisiva.",
      temas: ["eleição de 2018", "comportamento eleitoral", "direita"],
      historias: ["eleicao-presidencial-2018", "nova-republica"],
      link: ol("O Brasil dobrou à direita Jairo Nicolau")
    },

    // Política e instituições
    {
      id: "os-donos-do-poder",
      titulo: "Os Donos do Poder",
      autor: "Raymundo Faoro",
      ano: 1958,
      area: "politica",
      dificuldade: "avancado",
      resumo: "Faoro interpreta a história brasileira, de Portugal a Vargas, como domínio de um estamento burocrático que se apropria do Estado.",
      porque: "Clássico sobre patrimonialismo, muito citado no debate público. A tese é contestada por quem vê no Estado brasileiro outras lógicas; leia com espírito crítico.",
      temas: ["patrimonialismo", "estamento", "Estado"],
      historias: ["colonial", "segundo-reinado", "vargas"],
      link: ol("Os Donos do Poder Raymundo Faoro")
    },
    {
      id: "como-as-democracias-morrem",
      titulo: "Como as Democracias Morrem",
      autor: "Steven Levitsky e Daniel Ziblatt",
      ano: 2018,
      area: "politica",
      dificuldade: "introdutorio",
      resumo: "Os autores comparam casos históricos para mostrar que democracias hoje costumam ruir por dentro, por governantes eleitos que corroem regras e instituições.",
      porque: "Ferramenta útil para pensar crises institucionais recentes, inclusive no Brasil, sem perder a perspectiva comparada.",
      temas: ["democracia", "autoritarismo", "instituições"],
      historias: ["ataques-de-8-de-janeiro-2023", "condenacao-de-bolsonaro-pelo-stf-2025", "ruptura-institucional-1964"],
      link: ol("How Democracies Die Levitsky Ziblatt")
    },
    {
      id: "o-principe",
      capa: {
        arquivo: "/assets/livros/capas/o-principe.jpg",
        credito: "Niccolò Machiavelli (Public domain)",
        fonte: "https://commons.wikimedia.org/wiki/File:Nicolo_Machiavelli,_Il_Principe,_1550,_title_page.jpg"
      },
      titulo: "O Príncipe",
      autor: "Nicolau Maquiavel",
      ano: 1532,
      area: "politica",
      dificuldade: "intermediario",
      resumo: "Tratado sobre como conquistar e conservar o poder que separa a análise política da moral religiosa e examina a força, a fortuna e a virtù.",
      porque: "Fundador do realismo político moderno. Leia com atenção ao contexto das cidades italianas e a seus escritos republicanos.",
      temas: ["poder", "realismo político", "Estado"],
      historias: [],
      link: ol("O Príncipe Maquiavel")
    },
    {
      id: "o-federalista",
      titulo: "O Federalista",
      autor: "Alexander Hamilton, James Madison e John Jay",
      ano: 1788,
      area: "politica",
      dificuldade: "avancado",
      resumo: "Artigos escritos em defesa da Constituição dos Estados Unidos sobre federalismo, separação de poderes, freios e contrapesos e o perigo das facções.",
      porque: "Referência para o desenho de repúblicas federativas e presidencialistas, modelo que inspirou a Constituição brasileira de 1891.",
      temas: ["federalismo", "separação de poderes", "constituição"],
      historias: ["constituicao-republicana-1891", "primeira-republica"],
      link: ol("The Federalist Papers")
    },
    {
      id: "a-democracia-na-america",
      capa: {
        arquivo: "/assets/livros/capas/a-democracia-na-america.jpg",
        credito: "Alexis de Tocqueville (Public domain)",
        fonte: "https://commons.wikimedia.org/wiki/File:Democracy_in_America_by_Alexis_de_Tocqueville_title_page.jpg"
      },
      titulo: "A Democracia na América",
      autor: "Alexis de Tocqueville",
      ano: 1835,
      area: "politica",
      dificuldade: "avancado",
      resumo: "Análise da sociedade e das instituições norte-americanas (dois volumes, 1835 e 1840) que discute igualdade de condições, associações e a tirania da maioria.",
      porque: "Clássico sobre as condições sociais que sustentam ou ameaçam a democracia.",
      temas: ["democracia", "igualdade", "associações"],
      historias: [],
      link: ol("Democracy in America Tocqueville")
    },
    {
      id: "ciencia-e-politica-weber",
      titulo: "Ciência e Política: duas vocações",
      autor: "Max Weber",
      ano: 1919,
      area: "politica",
      dificuldade: "intermediario",
      resumo: "Duas conferências em que Weber define o Estado pelo monopólio da violência legítima e discute ética da convicção e ética da responsabilidade.",
      porque: "Textos curtos e fundamentais para pensar legitimidade, burocracia e a responsabilidade de quem governa.",
      temas: ["Estado", "legitimidade", "ética política"],
      historias: [],
      link: ol("Politics as a Vocation Weber")
    },
    {
      id: "poliarquia",
      titulo: "Poliarquia",
      autor: "Robert A. Dahl",
      ano: 1971,
      area: "politica",
      dificuldade: "avancado",
      resumo: "Dahl define as democracias reais como poliarquias, combinando contestação pública e direito de participação, e analisa as condições para sua emergência.",
      porque: "Referência da ciência política para medir e comparar regimes, útil para pensar as transições brasileiras.",
      temas: ["democracia", "participação", "contestação"],
      historias: ["transicao-para-o-governo-civil-1985"],
      link: ol("Polyarchy Robert Dahl")
    },
    {
      id: "modelos-de-democracia",
      titulo: "Modelos de Democracia",
      autor: "Arend Lijphart",
      ano: 1999,
      area: "politica",
      dificuldade: "avancado",
      resumo: "Comparação de 36 democracias que contrapõe o modelo majoritário ao consensual e mede seus efeitos sobre o desempenho dos governos.",
      porque: "Ajuda a situar o sistema brasileiro — multipartidário, federativo e proporcional — no mapa das democracias.",
      temas: ["instituições", "sistemas eleitorais", "democracia comparada"],
      historias: ["constituicao-federal-1988"],
      link: ol("Patterns of Democracy Lijphart")
    },
    {
      id: "origens-do-totalitarismo",
      titulo: "Origens do Totalitarismo",
      autor: "Hannah Arendt",
      ano: 1951,
      area: "politica",
      dificuldade: "avancado",
      resumo: "Arendt investiga o antissemitismo, o imperialismo e os regimes totalitários nazista e stalinista, com destaque para o papel do terror e da ideologia.",
      porque: "Leitura de fundo para entender o contexto ideológico dos anos 1930, que também marcou o Brasil do Estado Novo e do integralismo.",
      temas: ["totalitarismo", "ideologia", "terror"],
      historias: ["estado-novo-1937"],
      link: ol("The Origins of Totalitarianism Arendt")
    },
    {
      id: "por-que-as-nacoes-fracassam",
      titulo: "Por que as Nações Fracassam",
      autor: "Daron Acemoglu e James A. Robinson",
      ano: 2012,
      area: "politica",
      dificuldade: "introdutorio",
      resumo: "Os autores defendem que instituições políticas e econômicas inclusivas, e não geografia ou cultura, explicam a prosperidade das nações.",
      porque: "Ponto de partida para discutir como a herança colonial e escravista afetou as instituições latino-americanas.",
      temas: ["instituições", "desenvolvimento", "economia política"],
      historias: ["colonial"],
      link: ol("Why Nations Fail Acemoglu Robinson")
    }
  ];

  root.AtlasData = root.AtlasData || {};
  root.AtlasData.livros = livros;
  root.AtlasData.areas = root.AtlasData.areas || {};
  root.AtlasData.areas.livros = areas.map(({ id, rotulo }) => ({ id, rotulo }));
  root.AtlasData.capaLivro = capaLivro;
  root.AtlasData.coresLivros = Object.fromEntries(areas.map(({ id, cor }) => [id, cor]));

  if (typeof module === "object" && module.exports) module.exports = { livros, areas, capaLivro };
})(typeof globalThis !== "undefined" ? globalThis : this);
