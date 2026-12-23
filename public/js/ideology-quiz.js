document.addEventListener("DOMContentLoaded", () => {
  const root = document.getElementById("ideology-quiz");
  if (!root) return;

  const intro = root.querySelector(".quiz-intro");
  const questionView = document.getElementById("quiz-question-view") || root.querySelector(".quiz-question-view");
  const resultsView = document.getElementById("quiz-results");
  const error = document.getElementById("quiz-error");
  const progress = document.getElementById("quiz-progress");
  const progressSegments = document.getElementById("quiz-progress-segments");
  const progressPercent = document.getElementById("quiz-progress-percent");
  const progressLabel = document.getElementById("quiz-progress-label");
  const axisLabel = document.getElementById("quiz-axis-label");
  const axisIcon = document.getElementById("quiz-axis-icon");
  const questionCard = document.getElementById("quiz-question-card");
  const questionNumber = document.getElementById("quiz-question-number");
  const questionText = document.getElementById("quiz-question");
  const answersField = document.getElementById("quiz-answers");
  const answersLegend = document.getElementById("quiz-answers-legend");
  const backButton = document.getElementById("quiz-back");
  const nextButton = document.getElementById("quiz-next");
  const autoAdvance = document.getElementById("quiz-auto-advance");
  const autoAdvanceLabel = document.getElementById("quiz-auto-advance-label");
  const swapButton = document.getElementById("quiz-swap");
  const leaveButton = document.getElementById("quiz-leave");
  const helpButton = document.getElementById("quiz-help-button");
  const helpDialog = document.getElementById("quiz-help-dialog");
  const helpContent = document.getElementById("quiz-help-content");
  const helpClose = document.getElementById("quiz-help-close");
  const resultHelpDialog = document.getElementById("result-help-dialog");
  const resultHelpKicker = document.getElementById("result-help-dialog-kicker");
  const resultHelpTitle = document.getElementById("result-help-dialog-title");
  const resultHelpSubtitle = document.getElementById("result-help-dialog-subtitle");
  const resultHelpContent = document.getElementById("result-help-content");
  const resultHelpClose = document.getElementById("result-help-close");
  const archetypeQuestions = Array.isArray(window.KINGS_ARCHETYPE_QUESTIONS)
    ? window.KINGS_ARCHETYPE_QUESTIONS
    : [];
  const answerChoices = [
    { value: 100, label: "Concordo totalmente", tone: "agree" },
    { value: 75, label: "Concordo", tone: "agree" },
    { value: 50, label: "Nem concordo nem discordo" },
    { value: 25, label: "Discordo", tone: "disagree" },
    { value: 0, label: "Discordo totalmente", tone: "disagree" }
  ];
  const axisIcons = globalThis.AxisIcons;
  const axisPillHost = axisIcon ? axisIcon.parentElement : null;
  const resolveMediaPath = (value) => typeof globalThis.mediaUrl === "function" ? globalThis.mediaUrl(value) : value;

  // Ícones dos polos do eixo; usa o sprite 12 Axes quando disponível.
  const axisIconNode = (axis, pole, size = 15, fallback = "fa-compass") => {
    if (axisIcons && axis?.id) return axisIcons.create(axis.id, pole, size);
    if (!fallback) return null;
    const icon = document.createElement("i");
    icon.className = `fas ${fallback}`;
    icon.setAttribute("aria-hidden", "true");
    return icon;
  };

  const showAxisPillPair = (axis) => {
    if (!axisPillHost || !axisIcon) return;
    if (!axisIcons || !axis?.id) {
      axisPillHost.replaceChildren(axisIcon);
      axisIcon.className = "fas fa-compass";
      return;
    }
    axisPillHost.replaceChildren(...["a", "b"].map((pole) => {
      const chip = document.createElement("span");
      chip.style.background = axis[`${pole}Color`] || "var(--primary)";
      chip.append(axisIcons.create(axis.id, pole, 15));
      return chip;
    }));
  };

  const showArchetypePillIcon = (name) => {
    if (!axisPillHost || !axisIcon) return;
    axisPillHost.replaceChildren(axisIcon);
    axisIcon.className = `fas ${name || "fa-compass"}`;
  };

  // Cabeçalho editorial das seções do resultado, no mesmo padrão das demais páginas.
  const createSectionHeading = ({ title, lead, id, level = 2, compact = false }) => {
    const wrapper = document.createElement("div");
    wrapper.className = compact ? "results-subheading" : "section-heading";
    const text = document.createElement("div");
    const heading = document.createElement(level === 3 ? "h3" : "h2");
    if (id) heading.id = id;
    heading.textContent = title;
    text.append(heading);
    wrapper.append(text);
    if (lead) {
      const description = document.createElement("p");
      description.textContent = lead;
      wrapper.append(description);
    }
    return wrapper;
  };
  let catalog;
  let selectedQuestions = [];
  let answers = [];
  let current = 0;
  let selectedMode = "short";
  let stage = "questions";
  let archetypeIndex = 0;
  let archetypeAnswers = {};
  let archetypeTimer = 0;

  const questionsPerAxis = (mode) => mode === "short" ? 3 : mode === "standard" ? 5 : 20;

  // Progresso e último resultado ficam só neste navegador: quem sai do site ou
  // recarrega a página continua de onde parou. continue-reading.js lê o mesmo
  // progresso para o cartão "Continue de onde parou" da página inicial.
  const PROGRESS_KEY = "kn:quiz:progress";
  const RESULT_KEY = "kn:quiz:result";
  const COMPARE_KEY = "kn:quiz:compare-with";
  const PROGRESS_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
  const storeGet = (key) => {
    try {
      return JSON.parse(window.localStorage.getItem(key) || "null");
    } catch {
      return null;
    }
  };
  const storeSet = (key, value) => {
    try {
      if (value === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Sem armazenamento (modo privado, cota cheia): o teste funciona sem memória.
    }
  };
  const saveProgress = () => {
    if (!selectedQuestions.length) return;
    const answered = answers.filter((value) => value !== undefined).length + Object.keys(archetypeAnswers).length;
    storeSet(PROGRESS_KEY, {
      v: 1,
      mode: selectedMode,
      answers: selectedQuestions.map((_, index) => answers[index] ?? null),
      ids: selectedQuestions.map(({ id }) => id),
      current,
      stage,
      archetypeIndex,
      archetypeAnswers,
      answered,
      total: selectedQuestions.length + archetypeQuestions.length,
      t: Date.now()
    });
  };
  const clearProgress = () => storeSet(PROGRESS_KEY, null);
  const readProgress = () => {
    const saved = storeGet(PROGRESS_KEY);
    if (!saved || saved.v !== 1 || !["short", "standard", "deep"].includes(saved.mode)) return null;
    if (!Array.isArray(saved.answers) || Date.now() - saved.t > PROGRESS_MAX_AGE) return null;
    if (saved.answers.length !== catalog.axes.length * questionsPerAxis(saved.mode)) return null;
    if (!saved.answers.some((value) => value !== null) && !Object.keys(saved.archetypeAnswers || {}).length) return null;
    return saved;
  };

  const clearAnswerOptions = () => {
    answersField.querySelectorAll(".quiz-answer-option, .quiz-archetype-option, .quiz-archetype-tile")
      .forEach((option) => option.remove());
  };

  const setOverlayState = (state) => {
    root.dataset.state = state;
  };


  const roundProfile = (values) => values.map((value) => Math.round(value * 10) / 10);

  const legacyToAtlas = (values) => catalog.axes.map((axis, index) =>
    axis.invert ? 100 - values[index] : values[index]);

  const safeDecodeProfile = (param = "perfil", params = new URLSearchParams(window.location.search)) => {
    try {
      const encoded = params.get(param);
      if (!encoded || !/^[A-Za-z0-9_-]{16,160}$/.test(encoded)) return null;
      const binary = atob(encoded.replace(/-/g, "+").replace(/_/g, "/"));
      const values = JSON.parse(decodeURIComponent(Array.from(binary, (char) =>
        `%${char.charCodeAt(0).toString(16).padStart(2, "0")}`).join("")));
      if (!Array.isArray(values) || values.length !== 12 || !values.every((value) => Number.isFinite(value) && value >= 0 && value <= 100)) return null;
      const isAtlasScale = param !== "perfil" || params.get("v") === "2";
      return roundProfile(isAtlasScale ? values : legacyToAtlas(values));
    } catch {
      return null;
    }
  };

  const referenceProfile = (params = new URLSearchParams(window.location.search)) => {
    const keys = ["est", "rep", "pod", "imi", "dip", "int", "eco", "con", "com", "rel", "mor", "tec"];
    const values = keys.map((key) => Number(params.get(key)));
    if (keys.some((key) => !params.has(key)) || values.some((value) => !Number.isFinite(value) || value < 0 || value > 100)) return null;
    return roundProfile(legacyToAtlas(values));
  };

  const encodeProfile = (values) => {
    const bytes = new TextEncoder().encode(JSON.stringify(values));
    let binary = "";
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  };

  // Link do resultado: quem abrir vê este perfil e pode compará-lo com o próprio.
  const profileLink = (profile) => {
    const url = new URL("/resultado-politico", window.location.origin);
    url.searchParams.set("perfil", encodeProfile(profile));
    url.searchParams.set("v", "2");
    return url.toString();
  };

  // Lê o perfil de um link de resultado colado; null quando o texto não é um deles.
  const profileFromLink = (text) => {
    try {
      const { searchParams } = new URL(String(text).trim(), window.location.origin);
      return safeDecodeProfile("perfil", searchParams) || referenceProfile(searchParams);
    } catch {
      return null;
    }
  };

  const bindCopyLink = (button, label, link) => {
    const reset = () => { button.innerHTML = `<i class="fas fa-link" aria-hidden="true"></i> ${label}`; };
    let timer = 0;
    reset();
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(link);
        button.innerHTML = '<i class="fas fa-check" aria-hidden="true"></i> Link copiado';
        window.clearTimeout(timer);
        timer = window.setTimeout(reset, 2600);
      } catch {
        window.prompt("Copie este link para compartilhar o resultado:", link);
      }
    });
  };

  const evenlySpaced = (items, count) => {
    if (count >= items.length) return [...items];
    if (count <= 1) return items.length ? [items[Math.floor(items.length / 2)]] : [];
    return Array.from({ length: count }, (_, index) =>
      items[Math.round((index * (items.length - 1)) / (count - 1))]);
  };

  const questionSet = (mode) => {
    const perAxis = questionsPerAxis(mode);
    return catalog.axes.flatMap((axis) => {
      const axisQuestions = catalog.questions.filter((question) => question.axis === axis.id);
      const towardLow = axisQuestions.filter((question) => question.polarity < 0);
      const towardHigh = axisQuestions.filter((question) => question.polarity > 0);
      const lowCount = Math.ceil(perAxis / 2);
      const highCount = perAxis - lowCount;
      const lows = evenlySpaced(towardLow, lowCount);
      const highs = evenlySpaced(towardHigh, highCount);
      const chosen = [];
      for (let index = 0; index < perAxis; index += 1) {
        if (index % 2 === 0 && lows.length) chosen.push(lows.shift());
        else if (highs.length) chosen.push(highs.shift());
        else if (lows.length) chosen.push(lows.shift());
      }
      return chosen.map((question) => ({ ...question, axisName: axis.name }));
    });
  };

  const resultsEmpty = document.getElementById("results-empty");

  // Um eixo por vez: a pergunta em disputa e os dois lados, cada um com a sua cor.
  const renderAxisGuide = (axes) => {
    const host = document.getElementById("quiz-axis-explorer");
    if (!host || !Array.isArray(axes)) return;
    const side = (axis, key) => {
      const box = document.createElement("div");
      box.className = "quiz-axis-side";
      box.style.setProperty("--pole", axis[`${key}Color`] || "var(--primary)");
      const icon = axisIconNode(axis, key);
      const name = document.createElement("h4");
      name.textContent = axis[key];
      const text = document.createElement("p");
      text.textContent = axis[`${key}Desc`] || "";
      if (icon) box.append(icon);
      box.append(name, text);
      return box;
    };
    const indexFromHash = () => axes.findIndex(({ id }) => window.location.hash === `#eixo-${id}`);
    const { tabs, panel, select } = createTabs({
      id: "eixos",
      label: "Eixos",
      start: Math.max(0, indexFromHash()),
      modes: axes.map((axis) => ({ key: axis.id, label: axis.name, tabId: `eixo-${axis.id}` })),
      onSelect: (key, target) => {
        const axis = axes.find(({ id }) => id === key);
        const question = document.createElement("h3");
        question.textContent = axis.pergunta;
        const sides = document.createElement("div");
        sides.className = "quiz-axis-sides";
        sides.append(side(axis, "a"), side(axis, "b"));
        target.replaceChildren(question, sides);
      }
    });
    window.addEventListener("hashchange", () => {
      const index = indexFromHash();
      if (index >= 0) select(index);
    });
    host.replaceChildren(tabs, panel);
  };

  const setError = () => {
    root.hidden = false;
    error.hidden = false;
    intro.hidden = true;
    questionView.hidden = true;
    resultsView.hidden = true;
    if (resultsEmpty) resultsEmpty.hidden = true;
    root.dataset.state = "error";
  };

  const showEmptyState = () => {
    if (!resultsEmpty) return;
    root.hidden = true;
    resultsEmpty.hidden = false;
    root.dataset.state = "empty";
  };

  const renderProgressSegments = (completed, total) => {
    if (!progressSegments) return;
    // Um trecho por eixo.
    const segmentCount = catalog.axes.length;
    const perSegment = total / segmentCount;
    progressSegments.replaceChildren(...Array.from({ length: segmentCount }, (_, index) => {
      const start = index * perSegment;
      const end = start + perSegment;
      const segment = document.createElement("span");
      if (completed >= end) {
        segment.className = "is-complete";
      } else if (completed >= start) {
        segment.className = "is-partial";
        const fill = document.createElement("i");
        fill.style.width = `${((completed - start) / perSegment) * 100}%`;
        segment.append(fill);
      }
      return segment;
    }));
  };

  // Outras afirmações do mesmo eixo e do mesmo lado, para o cálculo seguir equilibrado.
  const spareQuestions = () => {
    const { axis, polarity } = selectedQuestions[current];
    const used = new Set(selectedQuestions.map(({ id }) => id));
    return catalog.questions.filter((question) =>
      question.axis === axis && Math.sign(question.polarity) === Math.sign(polarity) && !used.has(question.id));
  };

  const swapQuestion = () => {
    const spare = spareQuestions();
    if (!spare.length) return;
    const now = selectedQuestions[current];
    const position = catalog.questions.findIndex(({ id }) => id === now.id);
    // Segue a ordem do catálogo, para passar por todas antes de repetir.
    const next = spare.find(({ id }) => catalog.questions.findIndex((question) => question.id === id) > position) || spare[0];
    selectedQuestions[current] = { ...next, axisName: now.axisName };
    answers[current] = undefined;
    renderQuestion();
  };

  const renderQuestion = () => {
    const question = selectedQuestions[current];
    stage = "questions";
    progress.max = selectedQuestions.length;
    progress.value = current + 1;
    progressLabel.textContent = `Pergunta ${current + 1} de ${selectedQuestions.length}`;
    progressPercent.textContent = `${Math.round((current / selectedQuestions.length) * 100)}% concluído`;
    questionNumber.textContent = String(current + 1).padStart(2, "0");
    renderProgressSegments(current, selectedQuestions.length);
    axisLabel.textContent = question.axisName;
    showAxisPillPair(catalog.axes.find((axis) => axis.id === question.axis));
    questionText.textContent = question.text;
    backButton.disabled = false;
    nextButton.innerHTML = current === selectedQuestions.length - 1
      ? 'Ver meu perfil <i class="fas fa-arrow-right" aria-hidden="true"></i>'
      : 'Avançar <i class="fas fa-arrow-right" aria-hidden="true"></i>';
    nextButton.disabled = answers[current] === undefined;
    nextButton.hidden = false;
    if (autoAdvanceLabel) autoAdvanceLabel.hidden = false;
    if (swapButton) swapButton.hidden = !spareQuestions().length;
    questionView?.classList.remove("is-archetype");
    questionCard?.classList.remove("is-archetype");
    answersField.classList.remove("quiz-archetype-options", "is-tiles");
    if (answersLegend) answersLegend.textContent = "Selecione seu grau de concordância";
    clearAnswerOptions();
    progress.setAttribute("aria-label", selectedMode === "short"
      ? "Progresso do questionário rápido"
      : "Progresso do questionário");

    answerChoices.forEach((choice, index) => {
      const label = document.createElement("label");
      label.className = `quiz-answer-option ${choice.tone || "neutral"}`;
      const input = document.createElement("input");
      input.type = "radio";
      input.name = `answer-${current}`;
      input.value = String(choice.value);
      input.checked = answers[current] === choice.value;
      input.setAttribute("aria-label", choice.label);
      input.addEventListener("change", () => {
        answers[current] = choice.value;
        saveProgress();
        nextButton.disabled = false;
        if (autoAdvance.checked) window.setTimeout(() => nextButton.click(), 180);
      });
      const visibleLabel = document.createElement("span");
      visibleLabel.className = "quiz-answer-label";
      const answerIcon = document.createElement("i");
      answerIcon.className = `fas ${choice.tone === "agree" ? "fa-check" : choice.tone === "disagree" ? "fa-xmark" : "fa-minus"}`;
      answerIcon.setAttribute("aria-hidden", "true");
      const answerText = document.createElement("b");
      answerText.textContent = choice.label;
      visibleLabel.append(answerIcon, answerText);
      label.append(visibleLabel, input);
      answersField.append(label);
      if (index === 0 && answers[current] === undefined) input.tabIndex = 0;
    });
    if (helpButton) helpButton.hidden = !question.help;
    if (helpButton) helpButton.onclick = () => {
      if (!question.help) return;
      helpContent.replaceChildren();
      [["Se você concorda", question.help.agree, question.help.agreeExample, "agree"], ["Se você discorda", question.help.disagree, question.help.disagreeExample, "disagree"], ["Vale lembrar", question.help.note, "", "note"]]
        .filter(([, text]) => text)
        .forEach(([title, text, example, tone]) => {
          const block = document.createElement("div");
          block.className = `quiz-help-block ${tone}`;
          const paragraph = document.createElement("p");
          if (tone === "note") {
            const label = document.createElement("strong");
            label.textContent = `${title}: `;
            paragraph.append(label, document.createTextNode(text));
            block.append(paragraph);
            helpContent.append(block);
            return;
          }
          const heading = document.createElement("h3");
          const headingIcon = document.createElement("i");
          headingIcon.className = `fas ${tone === "agree" ? "fa-check" : "fa-xmark"}`;
          headingIcon.setAttribute("aria-hidden", "true");
          heading.append(headingIcon, document.createTextNode(title));
          paragraph.textContent = text;
          block.append(heading, paragraph);
          if (example) {
            const exampleText = document.createElement("p");
            const exampleLabel = document.createElement("strong");
            exampleLabel.textContent = "Exemplo: ";
            exampleText.className = "quiz-help-example";
            exampleText.append(exampleLabel, document.createTextNode(example));
            block.append(exampleText);
          }
          helpContent.append(block);
        });
      if (typeof helpDialog.showModal === "function") helpDialog.showModal();
      else helpDialog.setAttribute("open", "");
      helpClose.focus();
    };
    setOverlayState("question");
    saveProgress();
    requestAnimationFrame(() => questionText.focus());
  };

  const renderArchetypeProgress = () => {
    if (!progressSegments) return;
    const axisSegments = catalog.axes.map(() => {
      const segment = document.createElement("span");
      segment.className = "is-complete";
      return segment;
    });
    const extra = document.createElement("span");
    extra.className = "is-partial";
    const fill = document.createElement("i");
    fill.style.width = `${((archetypeIndex + 1) / archetypeQuestions.length) * 100}%`;
    extra.append(fill);
    progressSegments.replaceChildren(...axisSegments, extra);
  };

  const renderArchetype = () => {
    const question = archetypeQuestions[archetypeIndex];
    if (!question) return;
    stage = "archetype";
    progress.max = selectedQuestions.length + archetypeQuestions.length;
    progress.value = selectedQuestions.length + archetypeIndex + 1;
    progressLabel.textContent = "Identificando seu arquétipo";
    progressPercent.textContent = `${archetypeIndex + 1} de ${archetypeQuestions.length}`;
    progress.setAttribute("aria-label", "Progresso da etapa de arquétipo");
    questionNumber.textContent = String(archetypeIndex + 1).padStart(2, "0");
    renderArchetypeProgress();
    axisLabel.textContent = question.label;
    showArchetypePillIcon(question.icon);
    questionText.textContent = question.text;
    questionView?.classList.add("is-archetype");
    questionCard?.classList.add("is-archetype");
    answersField.classList.add("quiz-archetype-options");
    answersField.classList.toggle("is-tiles", question.layout === "tiles");
    if (answersLegend) answersLegend.textContent = "Escolha uma alternativa";
    if (helpButton) helpButton.hidden = true;
    if (nextButton) nextButton.hidden = true;
    if (autoAdvanceLabel) autoAdvanceLabel.hidden = true;
    if (swapButton) swapButton.hidden = true;
    backButton.disabled = false;
    clearAnswerOptions();

    question.options.forEach((option) => {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "radio";
      input.name = `archetype-${question.id}`;
      input.value = option.id;
      input.checked = archetypeAnswers[question.id] === option.id;
      const chooseOption = () => {
        archetypeAnswers[question.id] = option.id;
        saveProgress();
        scheduleArchetypeAdvance();
      };
      // O clique cobre o caso de voltar a uma pergunta já respondida, em que
      // marcar a mesma opção não dispara "change".
      input.addEventListener("click", chooseOption);
      input.addEventListener("change", chooseOption);

      if (question.layout === "tiles") {
        label.className = `quiz-archetype-tile${option.wide ? " is-wide" : ""}`;
        const content = document.createElement("span");
        content.className = "quiz-archetype-tile-content";
        const iconHost = document.createElement("span");
        iconHost.className = "quiz-archetype-tile-icon";
        const icon = document.createElement("i");
        icon.className = `fas ${option.icon || "fa-place-of-worship"}`;
        icon.setAttribute("aria-hidden", "true");
        iconHost.append(icon);
        const text = document.createElement("b");
        text.textContent = option.text;
        content.append(iconHost, text);
        label.append(input, content);
      } else {
        label.className = "quiz-archetype-option";
        const row = document.createElement("span");
        row.className = "quiz-archetype-option-row";
        const letter = document.createElement("span");
        letter.className = "quiz-archetype-letter";
        letter.textContent = option.id;
        letter.setAttribute("aria-hidden", "true");
        const text = document.createElement("b");
        text.className = "quiz-archetype-option-text";
        text.textContent = option.text;
        const indicator = document.createElement("span");
        indicator.className = "quiz-archetype-indicator";
        indicator.setAttribute("aria-hidden", "true");
        row.append(letter, text, indicator);
        label.append(input, row);
      }
      answersField.append(label);
    });
    setOverlayState("archetype");
    saveProgress();
    requestAnimationFrame(() => questionText.focus());
  };

  const scheduleArchetypeAdvance = () => {
    window.clearTimeout(archetypeTimer);
    archetypeTimer = window.setTimeout(() => {
      archetypeTimer = 0;
      advanceArchetype();
    }, 220);
  };

  const advanceArchetype = () => {
    window.clearTimeout(archetypeTimer);
    archetypeTimer = 0;
    if (archetypeIndex < archetypeQuestions.length - 1) {
      archetypeIndex += 1;
      renderArchetype();
      return;
    }
    finishQuiz();
  };

  const enterArchetype = () => {
    if (!archetypeQuestions.length) {
      finishQuiz();
      return;
    }
    archetypeIndex = 0;
    renderArchetype();
  };

  const finishQuiz = () => {
    window.clearTimeout(archetypeTimer);
    archetypeTimer = 0;
    const profile = calculateProfile();
    clearProgress();
    storeSet(RESULT_KEY, { perfil: encodeProfile(profile), t: Date.now() });
    showResults(profile);
  };

  const calculateProfile = () => {
    const perAxis = questionsPerAxis(selectedMode);
    const legacyProfile = catalog.axes.map((axis) => {
      const axisQuestions = selectedQuestions
        .map((question, index) => ({ question, answer: answers[index] }))
        .filter(({ question }) => question.axis === axis.id);
      const towardHigh = axisQuestions.filter(({ question }) => question.polarity > 0).map(({ answer }) => answer);
      const towardLow = axisQuestions.filter(({ question }) => question.polarity < 0).map(({ answer }) => 100 - answer);
      const groupAverage = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
      const balanced = [groupAverage(towardHigh), groupAverage(towardLow)].filter((value) => value !== null);
      return balanced.length
        ? balanced.reduce((sum, value) => sum + value, 0) / balanced.length
        : 50;
    });

    // No 12 Axes, cada alternativa de arquétipo vale como uma resposta adicional
    // em cada eixo que toca. Os efeitos originais apontam para o polo esquerdo
    // do eixo canônico; a régua interna do questionário usa o complemento.
    // A pergunta de religião não tem efeitos e, por isso, fica fora do cálculo.
    const archetypeEffects = catalog.axes.map(() => []);
    archetypeQuestions.forEach((question) => {
      const selected = question.options.find((option) => option.id === archetypeAnswers[question.id]);
      if (!selected || !selected.effects) return;
      Object.entries(selected.effects).forEach(([axisId, effect]) => {
        const index = catalog.axes.findIndex((axis) => axis.id === axisId);
        if (index >= 0) archetypeEffects[index].push(100 - effect);
      });
    });
    const blendedProfile = legacyProfile.map((value, index) => {
      const effects = archetypeEffects[index];
      if (!effects.length) return value;
      const effectTotal = effects.reduce((sum, effect) => sum + effect, 0);
      return (value * perAxis + effectTotal) / (perAxis + effects.length);
    });
    return roundProfile(legacyToAtlas(blendedProfile));
  };

  const matchScore = (profile, vector) => {
    const center = 50;
    let axisSimilarity = 0;
    let dot = 0;
    let userNorm = 0;
    let targetNorm = 0;
    let userIntensity = 0;
    let targetIntensity = 0;
    let maxDiff = 0;
    profile.forEach((value, index) => {
      const target = vector[index] ?? center;
      const diff = Math.abs(value - target);
      let similarity = Math.max(0, 1 - (diff / 50) ** 2);
      if ((value - center) * (target - center) < 0) {
        similarity *= 1 - 0.45 * Math.tanh(Math.abs(value - center) / 25) * Math.tanh(Math.abs(target - center) / 25);
      }
      axisSimilarity += similarity;
      const userCentered = value - center;
      const targetCentered = target - center;
      dot += userCentered * targetCentered;
      userNorm += userCentered ** 2;
      targetNorm += targetCentered ** 2;
      userIntensity += Math.abs(userCentered);
      targetIntensity += Math.abs(targetCentered);
      maxDiff = Math.max(maxDiff, diff);
    });
    const count = profile.length;
    const augment = count * 8 ** 2;
    const direction = 50 + 50 * ((dot + augment) / Math.sqrt((userNorm + augment) * (targetNorm + augment)));
    const magnitude = 100 - 2 * Math.abs((userIntensity - targetIntensity) / count);
    const outlier = 100 * Math.max(0, 1 - (maxDiff / 100) ** 2.5);
    const score = 0.42 * (100 * axisSimilarity / count) + 0.33 * direction + 0.18 * magnitude + 0.07 * outlier;
    return Math.round(Math.max(0, Math.min(100, score)) * 10) / 10;
  };

  const formatPercent = (value) => `${Number(value.toFixed(1)).toLocaleString("pt-BR")}%`;

  const quantile = (values, position) => {
    if (!values.length) return 50;
    const sorted = [...values].sort((first, second) => first - second);
    const index = (sorted.length - 1) * position;
    const base = Math.floor(index);
    const rest = index - base;
    return sorted[base] + (sorted[base + 1] !== undefined ? (sorted[base + 1] - sorted[base]) * rest : 0);
  };

  const axisDistribution = (axisIndex, value) => {
    const axis = catalog.axes[axisIndex];
    const samples = catalog.profiles.ideologies
      .map((item) => item.axes[axisIndex])
      .filter((sample) => Number.isFinite(sample));
    const median = quantile(samples, 0.5);
    const iqr = quantile(samples, 0.75) - quantile(samples, 0.25);
    const poleHigh = value >= 50;
    return {
      axis,
      value,
      median,
      iqr,
      relative: Math.abs(value - median) / Math.max(iqr, 1),
      pole: poleHigh ? axis.a : axis.b,
      intensity: poleHigh ? value : 100 - value,
      percentile: samples.length
        ? (poleHigh
          ? samples.filter((sample) => sample < value).length
          : samples.filter((sample) => sample > value).length) / samples.length * 100
        : 0
    };
  };

  const valueScore = (item, profile) => {
    const indices = (item.knownAxes || [])
      .map((axisId) => catalog.axes.findIndex((axis) => axis.id === axisId))
      .filter((index) => index >= 0);
    if (!indices.length) return 0;
    // No 12 Axes, valor e perfil compartilham a mesma régua e orientação
    // depois da conversão para o atlas. A comparação é direta e considera
    // apenas os eixos que o valor declara.
    const similarity = indices.reduce((sum, index) => {
      const target = item.axes[index];
      const diff = Math.abs(profile[index] - target);
      return sum + Math.max(0, 1 - (diff / 50) ** 2);
    }, 0);
    return Math.round((100 * similarity / indices.length) * 10) / 10;
  };

  const isUnverifiedImage = (item) => Boolean(item.imageLicenseUnverified) ||
    /não verificada|deve ser conferida/i.test(`${item.imageNote || ""} ${item.logoNote || ""}`);

  const countryName = (id) => {
    if (!id) return "";
    const record = [...catalog.profiles.countries, ...catalog.profiles.regimes].find((item) => item.id === id);
    return record?.name || id.replaceAll("-", " ");
  };

  const CATALOG_TABS = {
    countries: "paises",
    regimes: "paises",
    figures: "personalidades",
    parties: "partidos",
    ideologies: "ideologias",
    values: "valores"
  };

  // Ideologias e valores ficam no catálogo político; as demais categorias têm página própria.
  const CATALOG_PAGES = {
    ideologias: "/catalogo-politico?catalogo=ideologias",
    valores: "/catalogo-politico?catalogo=valores",
    personalidades: "/personalidades",
    paises: "/paises",
    partidos: "/partidos"
  };

  const catalogPageUrl = (tab) => CATALOG_PAGES[tab] || CATALOG_PAGES.ideologias;

  const catalogProfileUrl = (group, item) =>
    `${catalogPageUrl(CATALOG_TABS[group])}#${encodeURIComponent(item.id)}`;

  const appendRichText = (container, text) => {
    const value = String(text ?? "");
    const normalized = value && /^[a-zà-ÿ]/.test(value)
      ? value.charAt(0).toLocaleUpperCase("pt-BR") + value.slice(1)
      : value;
    normalized.split(/(\*\*[^*]+\*\*)/g).forEach((part) => {
      if (!part) return;
      if (part.startsWith("**") && part.endsWith("**")) {
        const strong = document.createElement("strong");
        strong.textContent = part.slice(2, -2);
        container.append(strong);
        return;
      }
      container.append(document.createTextNode(part));
    });
  };

  let resultScrollY = 0;
  const lockResultScroll = () => {
    if (document.body.classList.contains("quiz-modal-open")) return;
    resultScrollY = window.scrollY;
    document.body.style.setProperty("--quiz-scroll-lock-top", `-${resultScrollY}px`);
    document.body.classList.add("quiz-modal-open");
  };
  const unlockResultScroll = () => {
    if (!document.body.classList.contains("quiz-modal-open")) return;
    document.body.classList.remove("quiz-modal-open");
    document.body.style.removeProperty("--quiz-scroll-lock-top");
    window.scrollTo(0, resultScrollY);
  };

  const openResultHelp = ({
    kicker = "",
    title,
    subtitle = "",
    cover = null,
    blocks = [],
    content = null,
    link = null,
    note = ""
  }) => {
    if (!resultHelpDialog || !resultHelpTitle || !resultHelpContent) return;
    if (resultHelpKicker) {
      resultHelpKicker.textContent = kicker;
      resultHelpKicker.hidden = !kicker;
    }
    resultHelpTitle.textContent = title;
    if (resultHelpSubtitle) {
      resultHelpSubtitle.textContent = subtitle;
      resultHelpSubtitle.hidden = !subtitle;
    }
    const nodes = [];
    if (cover) nodes.push(cover);
    blocks.filter(Boolean).forEach(({ heading, text, icon = "fa-circle-info", symbol, tone, note: isNote }) => {
      const block = document.createElement("section");
      block.className = `quiz-help-block${isNote ? " note" : ""}`;
      if (tone) block.style.setProperty("--tone", tone);
      if (heading) {
        const headingNode = document.createElement("h3");
        const iconNode = document.createElement("i");
        iconNode.className = `fas ${icon}`;
        iconNode.setAttribute("aria-hidden", "true");
        const labelNode = document.createElement("span");
        labelNode.textContent = heading;
        headingNode.append(symbol || iconNode, labelNode);
        block.append(headingNode);
      }
      const paragraph = document.createElement("p");
      appendRichText(paragraph, text);
      block.append(paragraph);
      nodes.push(block);
    });
    if (content) nodes.push(content);
    if (note || link) {
      const footer = document.createElement("div");
      footer.className = "quiz-help-footer";
      if (note) {
        const noteNode = document.createElement("p");
        noteNode.className = "quiz-help-note";
        noteNode.textContent = note;
        footer.append(noteNode);
      }
      if (link) {
        const anchor = document.createElement("a");
        const external = link.external ?? /^https?:\/\//i.test(link.href);
        anchor.className = "quiz-result-help-link";
        anchor.href = link.href;
        if (external) {
          anchor.target = "_blank";
          anchor.rel = "noopener noreferrer";
        }
        anchor.append(document.createTextNode(link.label));
        const linkIcon = document.createElement("i");
        linkIcon.className = `fas ${external ? "fa-arrow-up-right-from-square" : "fa-arrow-right"}`;
        linkIcon.setAttribute("aria-hidden", "true");
        anchor.append(linkIcon);
        footer.append(anchor);
      }
      nodes.push(footer);
    }
    resultHelpContent.replaceChildren(...nodes);
    lockResultScroll();
    if (!resultHelpDialog.open) {
      if (typeof resultHelpDialog.showModal === "function") resultHelpDialog.showModal();
      else resultHelpDialog.setAttribute("open", "");
    }
    resultHelpDialog.querySelector(".quiz-help-dialog-shell")?.scrollTo({ top: 0 });
    resultHelpDialog.scrollTo({ top: 0 });
    resultHelpClose?.focus();
  };

  if (resultHelpDialog && resultHelpClose) {
    resultHelpClose.addEventListener("click", () => resultHelpDialog.close());
    resultHelpDialog.addEventListener("click", (event) => {
      if (event.target === resultHelpDialog) resultHelpDialog.close();
    });
    resultHelpDialog.addEventListener("close", unlockResultScroll);
  }

  const SVG_NS = "http://www.w3.org/2000/svg";

  const rankItems = (profile, items) => items
    .map((item) => ({ item, score: matchScore(profile, item.axes) }))
    .sort((first, second) => second.score - first.score);

  const rankedProfiles = (profile, group) => rankItems(profile, catalog.profiles[group]);

  // Abas em pílula, com navegação por setas. onSelect recebe a chave da aba e o painel.
  const createTabs = ({ id, label, modes, onSelect, start = 0 }) => {
    const tabs = document.createElement("div");
    tabs.className = "quiz-areas-tabs";
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", label);
    const panel = document.createElement("div");
    panel.className = "quiz-areas-panel";
    panel.id = `${id}-panel`;
    panel.setAttribute("role", "tabpanel");
    panel.tabIndex = 0;
    const buttons = modes.map((mode) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "quiz-areas-tab";
      button.id = mode.tabId || `${id}-tab-${mode.key}`;
      button.setAttribute("role", "tab");
      button.setAttribute("aria-controls", panel.id);
      button.textContent = mode.label;
      return button;
    });
    const select = (index, focus = false) => {
      buttons.forEach((button, position) => {
        const active = position === index;
        button.setAttribute("aria-selected", String(active));
        button.tabIndex = active ? 0 : -1;
        if (active && focus) button.focus();
      });
      panel.setAttribute("aria-labelledby", buttons[index].id);
      onSelect(modes[index].key, panel);
    };
    buttons.forEach((button, index) => {
      button.addEventListener("click", () => select(index));
      button.addEventListener("keydown", (event) => {
        const next = {
          ArrowLeft: (index - 1 + buttons.length) % buttons.length,
          ArrowRight: (index + 1) % buttons.length,
          Home: 0,
          End: buttons.length - 1
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        select(next, true);
      });
    });
    tabs.append(...buttons);
    select(start);
    return { tabs, panel, select };
  };

  const setupManualExplorer = () => {
    const host = document.getElementById("manual-explorer");
    const sliderHost = document.getElementById("manual-sliders");
    const matchHost = document.getElementById("manual-matches");
    const resetButton = document.getElementById("manual-reset");
    if (!host || !sliderHost || !matchHost) return;

    const familyById = new Map((catalog.families || []).map((family) => [family.id, family]));
    const profile = catalog.axes.map(() => 50);

    const renderMatches = () => {
      const ranked = rankedProfiles(profile, "ideologies").slice(0, 5);
      matchHost.replaceChildren(...ranked.map(({ item, score }, index) => {
        const family = familyById.get(item.familia);
        const row = document.createElement("li");
        row.className = "manual-match";
        const link = document.createElement("a");
        link.href = `/catalogo-politico?catalogo=ideologias#${encodeURIComponent(item.id)}`;
        const position = document.createElement("span");
        position.className = "manual-match-position";
        position.textContent = String(index + 1).padStart(2, "0");
        const name = document.createElement("strong");
        name.textContent = item.name || item.nome;
        const meta = document.createElement("span");
        meta.className = "manual-match-family";
        meta.textContent = family?.rotulo || "Corrente política";
        if (family?.cor) meta.style.setProperty("--family", family.cor);
        const value = document.createElement("span");
        value.className = "manual-match-score";
        value.textContent = formatPercent(score);
        link.append(position, name, meta, value);
        row.append(link);
        return row;
      }));
    };

    const sliders = catalog.axes.map((axis, index) => {
      const row = document.createElement("div");
      row.className = "manual-axis";
      const heading = document.createElement("div");
      heading.className = "manual-axis-head";
      const label = document.createElement("label");
      label.htmlFor = `manual-axis-${axis.id}`;
      label.textContent = axis.name;
      const output = document.createElement("output");
      output.htmlFor = label.htmlFor;
      output.textContent = `50% · ${axis.a}`;
      heading.append(label, output);

      const input = document.createElement("input");
      input.type = "range";
      input.id = label.htmlFor;
      input.min = "0";
      input.max = "100";
      input.step = "1";
      input.value = "50";
      input.setAttribute("aria-label", `${axis.name}: de ${axis.a} a ${axis.b}`);
      input.addEventListener("input", () => {
        const value = Number(input.value);
        profile[index] = value;
        output.textContent = `${formatPercent(value)} · ${value >= 50 ? axis.a : axis.b}`;
        renderMatches();
      });

      const poles = document.createElement("div");
      poles.className = "manual-axis-poles";
      const low = document.createElement("span");
      low.textContent = axis.a;
      const high = document.createElement("span");
      high.textContent = axis.b;
      poles.append(low, high);

      row.append(heading, input, poles);
      sliderHost.append(row);
      return input;
    });

    resetButton?.addEventListener("click", () => {
      sliders.forEach((input, index) => {
        input.value = "50";
        profile[index] = 50;
        const output = input.parentElement.querySelector("output");
        if (output) output.textContent = `50% · ${catalog.axes[index].a}`;
      });
      renderMatches();
      sliders[0]?.focus();
    });

    host.hidden = false;
    renderMatches();
  };

  // Endereço com um perfil fictício, para quem quer ver o resultado antes de fazer o teste.
  const EXAMPLE_PATH = "/resultado-exemplo";
  const EXAMPLE_VALUES = [62, 78, 45, 40, 42, 58, 42, 36, 38, 62, 56, 66];
  const isExamplePage = () => window.location.pathname.replace(/\/$/, "") === EXAMPLE_PATH;

  // A cor do resultado é a do marcador da bússola: página, arquétipo e cartão usam a mesma.
  const applyResultColor = (compass) => {
    root.style.setProperty("--result-color", compass.markerColor);
  };

  /*
   * Arquétipos da King's Newsletter. Cada um é um ponto em três medidas tiradas
   * dos 12 eixos (0–100): mercado, autoridade e tradição. O resultado recebe o
   * arquétipo mais próximo; os textos descrevem os dois lados de cada um.
   */
  const ARCHETYPES = [
    { id: "mediador", name: "O Mediador", point: [50, 50, 50],
      text: "Desconfia de soluções únicas. Pesa argumentos dos dois lados e prefere acordos que durem a vitórias que se desfaçam na eleição seguinte.",
      strength: "Enxerga o que há de razoável em posições opostas.", caution: "Pode adiar uma escolha quando ela precisa ser feita." },
    { id: "reformador", name: "O Reformador", point: [30, 35, 25],
      text: "Acredita em mudar a sociedade pelas instituições. Quer serviços públicos fortes, direitos ampliados e regras que valham para todos.",
      strength: "Transforma causas em leis e políticas concretas.", caution: "Pode confiar demais na capacidade do Estado de resolver." },
    { id: "construtor", name: "O Construtor", point: [25, 70, 48],
      text: "Vê o Estado como motor do desenvolvimento. Pensa em obras, indústria e planejamento, e aceita comando forte para chegar lá.",
      strength: "Pensa em longo prazo e em projeto de país.", caution: "Pode tratar limites ao poder como obstáculo." },
    { id: "vanguardista", name: "O Vanguardista", point: [15, 75, 20],
      text: "Quer transformação profunda e rápida, conduzida de forma organizada. Para ele, corrigir aos poucos mantém o problema de pé.",
      strength: "Tem clareza de objetivo e senso de urgência.", caution: "Pode aceitar concentração de poder em nome da mudança." },
    { id: "guardiao", name: "O Guardião", point: [32, 75, 80],
      text: "Defende um Estado que protege: a ordem, os costumes e também quem trabalha. Comunidade e autoridade andam juntas na sua visão.",
      strength: "Valoriza coesão e proteção coletiva.", caution: "Pode estranhar quem vive fora do padrão." },
    { id: "comunitario", name: "O Comunitário", point: [32, 34, 72],
      text: "Aposta na solidariedade que nasce perto: família, fé, bairro, cooperativa. Quer justiça social sem abrir mão das raízes.",
      strength: "Une cuidado com o próximo e senso de pertencimento.", caution: "Pode subestimar conflitos dentro da própria comunidade." },
    { id: "insubmisso", name: "O Insubmisso", point: [22, 12, 20],
      text: "Desconfia de toda hierarquia, no governo ou na empresa. Prefere decisões tomadas por quem vive o problema, sem intermediários.",
      strength: "Questiona o poder que os outros aceitam por hábito.", caution: "Pode ter dificuldade em propor o que funciona em grande escala." },
    { id: "pioneiro", name: "O Pioneiro", point: [80, 25, 25],
      text: "Quer liberdade para empreender e para viver do seu jeito. Acredita que inovação e escolha individual resolvem mais do que regra.",
      strength: "Confia na iniciativa e aceita o novo.", caution: "Pode minimizar quem larga atrás na competição." },
    { id: "herdeiro", name: "O Herdeiro", point: [75, 32, 75],
      text: "Junta economia livre, governo limitado e apego ao que foi testado pelo tempo. Prefere conservar o que funciona a experimentar.",
      strength: "Dá valor ao que levou gerações para ser construído.", caution: "Pode demorar a reconhecer quando algo deixou de funcionar." },
    { id: "estrategista", name: "O Estrategista", point: [72, 70, 32],
      text: "Pragmático, combina mercado com Estado firme e olhar moderno. O que importa é o resultado, com regras claras e execução.",
      strength: "Foca em eficiência e em cumprir o que foi prometido.", caution: "Pode deixar a participação popular em segundo plano." },
    { id: "sentinela", name: "O Sentinela", point: [75, 76, 78],
      text: "Coloca ordem, propriedade e tradição na base de tudo. Quer autoridade presente na segurança e discreta na economia.",
      strength: "É firme em princípios e em previsibilidade.", caution: "Pode ler mudança como ameaça." }
  ];

  const archetypeMeasures = (profile) => {
    const value = (id) => {
      const index = catalog.axes.findIndex((axis) => axis.id === id);
      return Number.isFinite(profile[index]) ? profile[index] : 50;
    };
    return [
      100 - (value("economia") * 0.6 + value("controle") * 0.4),
      (value("poder") + (100 - value("representacao")) + (100 - value("estrutura")) * 0.5) / 2.5,
      ((100 - value("moral")) * 0.5 + (100 - value("religiao")) * 0.3 + (100 - value("imigracao")) * 0.2)
    ];
  };

  const rankedArchetypes = (profile) => {
    const measures = archetypeMeasures(profile);
    return ARCHETYPES.map((item) => {
      const distance = Math.sqrt(item.point.reduce((sum, point, index) => sum + (point - measures[index]) ** 2, 0) / 3);
      return { item, score: Math.max(0, 100 - distance) };
    }).sort((first, second) => second.score - first.score);
  };

  // Os três polos mais marcados do perfil, em ordem de intensidade.
  const strongestPoles = (profile, count) => catalog.axes
    .map((axis, index) => ({ axis, value: profile[index], strength: Math.abs(profile[index] - 50) }))
    .sort((first, second) => second.strength - first.strength)
    .slice(0, count);

  // Pinturas em domínio público, uma por arquétipo, recortadas em 4:5 (1080 × 1350).
  const archetypeImage = (item, small = false) => `/assets/arquetipos/${item.id}${small ? "-480" : ""}.webp`;

  const archetypePicture = (item, { small = false, lazy = true } = {}) => {
    const image = document.createElement("img");
    image.src = archetypeImage(item, small);
    image.width = small ? 480 : 1080;
    image.height = small ? 600 : 1350;
    image.alt = "";
    image.decoding = "async";
    if (lazy) image.loading = "lazy";
    return image;
  };

  // Post do arquétipo: a pintura inteira com o nome por cima.
  const archetypePost = (entry) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "quiz-archetype-post";
    const name = document.createElement("strong");
    name.textContent = entry.item.name;
    const score = document.createElement("span");
    score.textContent = formatPercent(entry.score);
    button.append(archetypePicture(entry.item, { small: true }), name, score);
    button.addEventListener("click", () => openArchetype(entry));
    return button;
  };

  const openArchetype = ({ item }) => {
    const cover = document.createElement("div");
    cover.className = "quiz-archetype-cover";
    cover.append(archetypePicture(item, { lazy: false }));
    openResultHelp({
      kicker: "Arquétipo",
      title: item.name,
      cover,
      blocks: [
        { text: item.text },
        { heading: "Força", text: item.strength, icon: "fa-circle-check" },
        { heading: "Ponto de atenção", text: item.caution, icon: "fa-triangle-exclamation" }
      ]
    });
  };

  const createArchetypeSection = (profile) => {
    const ranked = rankedArchetypes(profile);
    const [top, ...others] = ranked;
    const section = document.createElement("section");
    section.className = "quiz-panel quiz-archetype";
    section.id = "arquetipo";
    section.setAttribute("aria-labelledby", "arquetipo-title");
    const heading = createSectionHeading({
      title: "Seu arquétipo",
      lead: "O personagem que mais combina com o conjunto das suas posições.",
      id: "arquetipo-title"
    });

    const hero = document.createElement("div");
    hero.className = "quiz-archetype-hero";
    const poster = document.createElement("div");
    poster.className = "quiz-archetype-poster";
    const name = document.createElement("h3");
    name.textContent = top.item.name;
    poster.append(archetypePicture(top.item), name);
    const copy = document.createElement("div");
    copy.className = "quiz-archetype-copy";
    const score = document.createElement("p");
    score.className = "quiz-archetype-score";
    score.textContent = `${formatPercent(top.score)} de proximidade`;
    const text = document.createElement("p");
    text.textContent = top.item.text;
    const traits = document.createElement("ul");
    traits.className = "quiz-archetype-traits";
    strongestPoles(profile, 3).filter(({ strength }) => strength >= 7.5).forEach(({ axis, value }) => {
      const trait = document.createElement("li");
      trait.textContent = value >= 50 ? axis.a : axis.b;
      traits.append(trait);
    });
    copy.append(score, text);
    if (traits.childElementCount) {
      const traitsTitle = document.createElement("h4");
      traitsTitle.textContent = "O que você mais valoriza";
      copy.append(traitsTitle, traits);
    }
    hero.append(poster, copy);

    const sides = document.createElement("dl");
    sides.className = "quiz-archetype-sides";
    [["Força", top.item.strength], ["Ponto de atenção", top.item.caution]].forEach(([label, value]) => {
      const group = document.createElement("div");
      const term = document.createElement("dt");
      term.textContent = label;
      const description = document.createElement("dd");
      description.textContent = value;
      group.append(term, description);
      sides.append(group);
    });

    const alsoTitle = document.createElement("h3");
    alsoTitle.className = "quiz-dimensions-title";
    alsoTitle.textContent = "Você também tem um pouco de";
    const also = document.createElement("div");
    also.className = "quiz-archetype-posts";
    others.slice(0, 4).forEach((entry) => also.append(archetypePost(entry)));

    const all = document.createElement("button");
    all.type = "button";
    all.className = "quiz-catalog-link quiz-archetype-all";
    all.textContent = `Ver os ${ranked.length} arquétipos`;
    all.addEventListener("click", () => {
      const list = document.createElement("div");
      list.className = "quiz-archetype-posts";
      ranked.forEach((entry) => list.append(archetypePost(entry)));
      openResultHelp({
        kicker: "Arquétipos",
        title: "Todos os arquétipos",
        blocks: [{ heading: "Como calculamos", text: "Os eixos viram três medidas: mercado, autoridade e tradição. O seu arquétipo é o que fica mais perto de você nas três. É uma leitura editorial da King's Newsletter, não um diagnóstico." }],
        content: list
      });
    });
    section.append(heading, hero, sides, alsoTitle, also, all);
    return section;
  };

  const BOOK_LEVELS = { introdutorio: "Leitura introdutória", intermediario: "Leitura intermediária", avancado: "Leitura avançada" };

  // Leituras tiradas da biblioteca de /livros: uma obra para cada eixo mais marcado.
  const recommendedBooks = (profile, count = 4) => {
    const books = globalThis.AtlasData?.livros || [];
    const levels = Object.keys(BOOK_LEVELS);
    const chosen = new Map();
    strongestPoles(profile, catalog.axes.length).forEach(({ axis }) => {
      if (chosen.size >= count) return;
      const book = books
        .filter((entry) => entry.eixos?.includes(axis.id) && !chosen.has(entry.id))
        .sort((first, second) => levels.indexOf(first.dificuldade) - levels.indexOf(second.dificuldade))[0];
      if (book) chosen.set(book.id, { book, axis });
    });
    return [...chosen.values()];
  };

  const bookCover = (book) => {
    const cover = document.createElement("span");
    cover.className = "quiz-reading-cover";
    cover.setAttribute("aria-hidden", "true");
    cover.style.setProperty("--book", globalThis.AtlasData?.coresLivros?.[book.area] || "#064e46");
    const drawn = () => {
      const title = document.createElement("span");
      title.textContent = book.titulo.split(/[:(]/)[0].trim();
      cover.replaceChildren(title);
    };
    if (book.capa?.arquivo) {
      const image = document.createElement("img");
      image.src = book.capa.arquivo;
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      image.addEventListener("error", drawn, { once: true });
      cover.append(image);
    } else drawn();
    return cover;
  };

  const createBooksSection = (profile) => {
    const picks = recommendedBooks(profile);
    if (!picks.length) return null;
    const section = document.createElement("section");
    section.className = "quiz-panel quiz-reading";
    section.id = "resultado-livros";
    section.setAttribute("aria-labelledby", "resultado-livros-title");
    const heading = createSectionHeading({
      title: "Para ler",
      lead: "Livros sobre os temas que mais marcam o seu perfil. Tratam do assunto, sem supor que você concorde com o autor.",
      id: "resultado-livros-title"
    });
    const list = document.createElement("ul");
    list.className = "quiz-reading-list";
    picks.forEach(({ book, axis }) => {
      const entry = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "quiz-reading-item";
      const copy = document.createElement("span");
      copy.className = "quiz-reading-copy";
      const theme = document.createElement("small");
      theme.textContent = axis.name;
      const title = document.createElement("strong");
      title.textContent = book.titulo;
      const author = document.createElement("span");
      author.textContent = `${book.autor} · ${book.ano}`;
      copy.append(theme, title, author);
      button.append(bookCover(book), copy);
      button.addEventListener("click", () => openResultHelp({
        kicker: "Para ler",
        title: book.titulo,
        subtitle: `${book.autor} · ${book.ano} · ${BOOK_LEVELS[book.dificuldade] || ""}`.replace(/ · $/, ""),
        cover: bookCover(book),
        blocks: [
          { heading: "Sobre o livro", text: book.resumo },
          { heading: "Por que ler", text: book.porque }
        ],
        link: { href: `/livros#${encodeURIComponent(book.id)}`, label: "Ver na página de livros" }
      }));
      entry.append(button);
      list.append(entry);
    });
    const link = document.createElement("a");
    link.className = "quiz-catalog-link";
    link.href = "/livros";
    link.textContent = `Ver os ${globalThis.AtlasData.livros.length} livros da biblioteca`;
    section.append(heading, list, link);
    return section;
  };

  const createMatchRing = (name, score) => {
    const ring = document.createElement("div");
    ring.className = "quiz-profile-ring";
    ring.setAttribute("role", "img");
    ring.setAttribute("aria-label", `Proximidade de ${formatPercent(score)} com ${name}`);
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 120 120");
    svg.setAttribute("aria-hidden", "true");
    const [track, value] = ["quiz-ring-track", "quiz-ring-value"].map((className) => {
      const circle = document.createElementNS(SVG_NS, "circle");
      Object.entries({ class: className, cx: 60, cy: 60, r: 56, pathLength: 100 })
        .forEach(([attribute, setting]) => circle.setAttribute(attribute, setting));
      return circle;
    });
    value.style.strokeDasharray = `${Math.max(0, Math.min(100, Number(score) || 0))} 100`;
    svg.append(track, value);
    const text = document.createElement("div");
    const percentage = document.createElement("strong");
    percentage.textContent = formatPercent(score);
    const label = document.createElement("small");
    label.textContent = "afinidade";
    text.append(percentage, label);
    ring.append(svg, text);
    return ring;
  };

  // "+ Sobre": o texto se abre suavemente no próprio cartão, sem janela.
  const createInlineAbout = (label, text, panelId) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "quiz-profile-about";
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", panelId);
    const icon = document.createElement("span");
    icon.className = "quiz-profile-about-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "+";
    button.append(icon, document.createTextNode(label));
    const panel = document.createElement("div");
    panel.className = "quiz-inline-about";
    panel.id = panelId;
    const inner = document.createElement("div");
    const paragraph = document.createElement("p");
    appendRichText(paragraph, text);
    inner.append(paragraph);
    panel.append(inner);
    button.addEventListener("click", () => {
      const open = button.getAttribute("aria-expanded") !== "true";
      button.setAttribute("aria-expanded", String(open));
      panel.classList.toggle("is-open", open);
    });
    return { button, panel };
  };

  const createProfileHighlights = (profile, compass) => {
    const section = document.createElement("section");
    section.className = "quiz-profile-summary";
    section.setAttribute("aria-label", "Resumo do perfil");

    const closest = rankedProfiles(profile, "ideologies")[0];
    const affinity = document.createElement("article");
    affinity.className = "quiz-profile-affinity";

    const head = document.createElement("div");
    head.className = "quiz-profile-head";
    const identity = document.createElement("div");
    identity.className = "quiz-profile-identity";
    const kicker = document.createElement("div");
    kicker.className = "quiz-profile-kicker";
    const eyebrow = document.createElement("span");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = "Sua ideologia mais próxima";
    kicker.append(eyebrow);
    const tag = document.createElement("span");
    tag.className = "quiz-profile-tag";
    tag.textContent = compass.sentenceLabel;
    kicker.append(tag);
    const name = document.createElement("h2");
    name.className = "quiz-profile-name";
    name.textContent = closest.item.name;
    identity.append(kicker, name);

    const ring = createMatchRing(closest.item.name, closest.score);
    head.append(identity, ring);

    const body = document.createElement("div");
    body.className = "quiz-profile-body";
    const quote = document.createElement("figure");
    quote.className = "quiz-profile-quote";
    const quoteMark = document.createElement("span");
    quoteMark.className = "quiz-profile-quote-mark";
    quoteMark.setAttribute("aria-hidden", "true");
    quoteMark.textContent = "“";
    const quoteBody = document.createElement("div");
    const quoteLabel = document.createElement("p");
    quoteLabel.className = "eyebrow";
    quoteLabel.textContent = "Uma frase que te descreve";
    const blockquote = document.createElement("blockquote");
    blockquote.textContent = closest.item.phrase || closest.item.summary || closest.item.description || "";
    quoteBody.append(quoteLabel, blockquote);
    quote.append(quoteMark, quoteBody);
    body.append(quote);

    const summary = closest.item.summary || closest.item.description || "";
    affinity.append(head, body);
    if (summary) {
      const { button, panel } = createInlineAbout(`Sobre ${closest.item.name}`, summary, "perfil-sobre");
      body.append(button);
      affinity.append(panel);
    }
    section.append(affinity);
    return section;
  };

  // Texto que um eixo de destaque traz abaixo da régua.
  const distinctionText = (entry, unusual) => {
    const pole = entry.pole.toLowerCase();
    if (!unusual) {
      return Math.abs(entry.value - 50) < 2.5
        ? "Você fica no centro, e o catálogo também. É onde seu perfil menos se distingue."
        : `Aqui você está em terreno comum: sua posição é praticamente a mediana do catálogo.`;
    }
    const lead = entry.percentile >= 99.5
      ? `Nenhuma ideologia do catálogo puxa tanto para ${pole} quanto você.`
      : `Você puxa mais para ${pole} do que ${Math.round(entry.percentile)}% das ideologias do catálogo.`;
    return `${lead} É o traço que mais te diferencia.`;
  };

  const createDistinction = (profile) => {
    const entries = profile.map((value, index) => axisDistribution(index, value));
    const unusual = [...entries].sort((first, second) => second.relative - first.relative)[0];
    const common = [...entries].sort((first, second) => first.relative - second.relative)[0];

    const section = document.createElement("section");
    section.className = "quiz-panel quiz-distinction";
    section.id = "assinatura";
    section.setAttribute("aria-labelledby", "assinatura-title");

    const heading = createSectionHeading({
      title: "O que te distingue",
      lead: "Onde seu perfil mais se afasta — e onde ele mais se aproxima — do conjunto das ideologias do catálogo.",
      id: "assinatura-title"
    });

    const grid = document.createElement("div");
    grid.className = "axis-rows";
    grid.append(...[unusual, common].map((entry) => createAxisRow(entry.axis, [
      { name: "Você", you: true, value: entry.value },
      { name: "Mediana das ideologias", value: entry.median, avatar: () => globalThis.AxisRow.avatar({ icon: "fa-users" }) }
    ], {
      kicker: entry === unusual ? "Sua posição mais incomum" : "Sua posição mais comum",
      note: `${formatPoints(Math.abs(entry.value - entry.median))} de diferença`,
      text: distinctionText(entry, entry === unusual)
    })));

    const method = document.createElement("p");
    method.className = "quiz-distinction-caption";
    method.textContent = `Comparação com as ${catalog.profiles.ideologies.length} ideologias do catálogo.`;

    section.append(heading, grid, method);
    return section;
  };

  const createAreasSection = (profile) => {
    const areaById = new Map((catalog.areas || []).map((area) => [area.id, area]));
    const ranked = rankedProfiles(profile, "figures");
    const general = ranked.slice(0, 8);
    const byArea = new Map();
    ranked.forEach((entry) => {
      if (!byArea.has(entry.item.area)) byArea.set(entry.item.area, entry);
    });
    const byAreaRanked = [...byArea.values()].sort((first, second) => second.score - first.score);

    const section = document.createElement("section");
    section.className = "quiz-panel quiz-areas";
    section.id = "areas";
    section.setAttribute("aria-labelledby", "areas-title");

    const heading = createSectionHeading({
      title: "Os mais próximos dos seus resultados",
      lead: "As oito personalidades de maior compatibilidade com o seu perfil.",
      id: "areas-title"
    });
    const title = heading.querySelector("h2");
    const lead = heading.querySelector("p");

    const list = document.createElement("ol");
    list.className = "quiz-rank";

    const renderRows = (entries) => {
      list.replaceChildren(...entries.map((entry, index) => {
        const area = areaById.get(entry.item.area);
        const row = document.createElement("li");
        row.className = "quiz-rank-row";
        if (area?.cor) row.style.setProperty("--area-color", area.cor);

        const number = document.createElement("span");
        number.className = "quiz-rank-number";
        number.textContent = String(index + 1).padStart(2, "0");

        const avatar = document.createElement("span");
        avatar.className = "quiz-rank-avatar";
        const fallback = document.createElement("span");
        fallback.textContent = cardInitials(entry.item.name);
        fallback.setAttribute("aria-hidden", "true");
        if (entry.item.imagePath && !isUnverifiedImage(entry.item)) {
          const image = document.createElement("img");
          image.src = resolveMediaPath(entry.item.imagePath);
          image.alt = "";
          image.loading = "lazy";
          image.decoding = "async";
          image.addEventListener("error", () => image.replaceWith(fallback), { once: true });
          avatar.append(image);
        } else {
          avatar.append(fallback);
        }

        const info = document.createElement("div");
        info.className = "quiz-rank-info";
        const name = document.createElement("strong");
        name.textContent = entry.item.name;
        const areaLabel = document.createElement("small");
        areaLabel.textContent = entry.item.areaLabel || area?.rotulo || "Personalidade";
        const bar = document.createElement("span");
        bar.className = "quiz-rank-bar";
        bar.setAttribute("role", "img");
        bar.setAttribute("aria-label", `${entry.item.name}: ${formatPercent(entry.score)} de compatibilidade`);
        const fill = document.createElement("i");
        fill.style.width = `${Math.max(0, Math.min(100, entry.score))}%`;
        bar.append(fill);
        info.append(name, areaLabel, bar);

        const score = document.createElement("span");
        score.className = "quiz-rank-score";
        score.textContent = formatPercent(entry.score);

        row.append(number, avatar, info, score, createAboutTrigger(entry.item, "figures"));
        return row;
      }));
    };

    const { tabs, panel } = createTabs({
      id: "areas",
      label: "Modo de exibição das personalidades",
      modes: [
        { key: "general", label: "Compatibilidade geral" },
        { key: "area", label: "Área de atuação" }
      ],
      onSelect: (key) => {
        if (key === "general") {
          title.textContent = "Os mais próximos dos seus resultados";
          lead.textContent = "As oito personalidades de maior compatibilidade com o seu perfil.";
          renderRows(general);
        } else {
          title.textContent = "Os mais próximos por área de atuação";
          lead.textContent = "A personalidade mais próxima em cada uma das oito áreas de atuação.";
          renderRows(byAreaRanked);
        }
      }
    });

    panel.append(list);
    section.append(heading, tabs, panel);
    return section;
  };

  const VALUE_GROUP_ICONS = {
    politicos: "fa-landmark",
    externa: "fa-earth-americas",
    economicos: "fa-coins",
    imigracao: "fa-users",
    sociedade: "fa-heart",
    tecnologicos: "fa-microchip"
  };

  const createValuesSection = (profile) => {
    const groups = Array.isArray(catalog.valueGroups) ? catalog.valueGroups : [];
    const picks = groups.map((group) => {
      const candidates = catalog.profiles.values
        .filter((item) => item.groupId === group.id)
        .map((item) => ({ item, score: valueScore(item, profile) }))
        .sort((first, second) => second.score - first.score);
      return candidates[0] ? { group, ...candidates[0] } : null;
    }).filter(Boolean);
    if (!picks.length) return null;

    const section = document.createElement("section");
    section.className = "quiz-panel quiz-values";
    section.id = "valores";
    section.setAttribute("aria-labelledby", "valores-title");

    const heading = createSectionHeading({
      title: "Seus valores",
      lead: "Em cada família de valores, a posição que mais se aproxima das suas respostas.",
      id: "valores-title"
    });

    const grid = document.createElement("div");
    grid.className = "quiz-values-grid";
    picks.forEach(({ group, item, score }) => {
      const card = document.createElement("article");
      card.className = "quiz-value-card";
      const icon = document.createElement("span");
      icon.className = "quiz-value-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = `<i class="fas ${VALUE_GROUP_ICONS[group.id] || "fa-compass"}"></i>`;
      const groupLabel = document.createElement("span");
      groupLabel.className = "quiz-value-group";
      groupLabel.textContent = group.label;
      const name = document.createElement("h3");
      name.textContent = item.name;
      const aboutButton = document.createElement("button");
      aboutButton.type = "button";
      aboutButton.className = "quiz-help-trigger quiz-value-about";
      aboutButton.setAttribute("aria-label", `Sobre ${item.name}`);
      aboutButton.textContent = "Sobre";
      aboutButton.addEventListener("click", () => {
        openResultHelp({
          title: `Sobre ${item.name}`,
          blocks: [
            { heading: group.label, text: item.summary || item.description || "Este valor representa uma posição política dentro desta família." }
          ]
        });
      });
      const foot = document.createElement("div");
      foot.className = "quiz-value-foot";
      const bar = document.createElement("span");
      bar.className = "quiz-value-bar";
      bar.setAttribute("role", "img");
      bar.setAttribute("aria-label", `${group.label}: ${item.name}, ${formatPercent(score)} de afinidade`);
      const fill = document.createElement("span");
      fill.style.width = `${Math.max(0, Math.min(100, score))}%`;
      bar.append(fill);
      const scoreLabel = document.createElement("span");
      scoreLabel.className = "quiz-value-score";
      const strong = document.createElement("strong");
      strong.textContent = formatPercent(score);
      scoreLabel.append(strong, document.createTextNode(" de afinidade"));
      foot.append(bar, scoreLabel);
      card.append(icon, groupLabel, name, aboutButton, foot);
      grid.append(card);
    });

    const method = document.createElement("p");
    method.className = "quiz-values-caption";
    method.textContent = "Cada valor é comparado apenas nos eixos que declara; os demais ficam de fora. O percentual resume a proximidade entre suas respostas e o valor.";

    section.append(heading, grid, method);
    return section;
  };

  const formatPoints = (value) => `${Number(value.toFixed(1)).toLocaleString("pt-BR")} pts`;

  const openAxisHelp = (axis) => openResultHelp({
    title: `Sobre o eixo ${axis.name}`,
    blocks: [
      axis.description ? { heading: "O que mede", text: axis.description } : null,
      ...["a", "b"].map((pole) => axis[`${pole}Desc`] && {
        heading: axis[pole],
        text: axis[`${pole}Desc`],
        tone: axis[`${pole}Color`],
        symbol: axisIcons?.create(axis.id, pole, 18)
      }),
      axis.explanation?.topics ? { heading: "Temas avaliados", text: axis.explanation.topics } : null,
      axis.explanation?.operationalization
        ? { heading: "Como as afirmações medem o eixo", text: axis.explanation.operationalization, note: true }
        : null
    ]
  });

  // Régua única dos 12 eixos (ver /js/axis-row.js), com a ajuda de cada eixo.
  const createAxisRow = (axis, points, options = {}) => globalThis.AxisRow.create({
    axis,
    points,
    format: formatPercent,
    help: { label: `Entender o eixo ${axis.name}`, onClick: () => openAxisHelp(axis) },
    ...options
  });

  // Foto, bandeira ou símbolo do perfil comparado; sem imagem, as iniciais.
  const axisAvatar = (item, group) => {
    if (group === "friend") return globalThis.AxisRow.avatar({ icon: "fa-user-group" });
    const path = isUnverifiedImage(item) ? "" : item.logoPath || item.imagePath;
    const flag = group === "countries" || group === "regimes" || item.imageType === "flag";
    return globalThis.AxisRow.avatar({
      src: path ? resolveMediaPath(path) : "",
      initials: (flag || group === "parties") && item.sigla ? item.sigla : cardInitials(item.name),
      kind: item.logoPath ? "logo" : flag ? "flag" : ""
    });
  };

  // Pontos de uma régua comparada: você e, em seguida, cada perfil com o próprio ícone.
  const comparisonPoints = (profile, axisIndex, others) => [
    { name: "Você", you: true, value: profile[axisIndex] },
    ...others.map(({ item, group, name }) => ({
      name: name || item.name,
      value: item.axes[axisIndex],
      avatar: () => axisAvatar(item, group)
    }))
  ];

  const createAxisLegend = (points, className) => {
    const legend = document.createElement("div");
    legend.className = `axis-legend ${className}`;
    legend.append(...globalThis.AxisRow.legend(points));
    return legend;
  };

  const COMPASS_REGION_META = {
    "esq-radical": { base: "#830214", bg: "#ECD5D8", saturation: 85, lightness: 74 },
    terceira: { base: "#4B2A63", bg: "#E2D5EC", saturation: 65, lightness: 78 },
    "ext-direita": { base: "#001743", bg: "#D5DAE6", saturation: 85, lightness: 66 },
    esquerda: { base: "#035732", bg: "#D5ECE2", saturation: 65, lightness: 72 },
    centro: { base: "#4B5058", bg: "#DDE0E3", saturation: 10, lightness: 80 },
    direita: { base: "#2D4778", bg: "#D6E0F2", saturation: 90, lightness: 77 },
    anarquismo: { base: "#2B2B2B", bg: "#E2DFD8", saturation: 0, lightness: 72 },
    libertario: { base: "#946201", bg: "#F0E4C8", saturation: 90, lightness: 68, hue: 47 }
  };
  const COMPASS_SPECTRUM_LABELS = {
    "esq-radical": "Esquerda radical",
    esquerda: "Esquerda",
    centro: "Centrista",
    direita: "Direita",
    "ext-direita": "Extrema direita",
    terceira: "Terceira posição",
    libertario: "Libertário",
    anarquismo: "Anarquista"
  };
  const COMPASS_SOCIAL_LABELS = {
    veryProgressive: "Fortemente progressistas",
    progressive: "Progressistas",
    moderate: "Moderados",
    traditional: "Tradicionalistas",
    veryTraditional: "Fortemente tradicionalistas"
  };
  const COMPASS_NOTE_HINTS = {
    terceira: "A Terceira posição une Estado forte a nação e tradição. A bússola mede economia e poder; nação, moral e religião ficam de fora.",
    "ext-direita": "A Extrema direita se define por hierarquia e identidade. A bússola mede economia e poder; moral, religião e nação ficam de fora.",
    "esq-radical": "A Esquerda radical se define por revolução e coletivização. A bússola mede economia e poder; o projeto revolucionário fica de fora.",
    libertarian: "Sua ideologia fica na divisa entre duas regiões. A bússola mede economia e poder, e uma diferença pequena em um deles decide o lado.",
    categoria: "A bússola lê economia, controle, poder, representação e estrutura. A categoria do perfil vem do conjunto dos 12 eixos e pode apontar para outro lado.",
    generic: "A bússola mede 5 dos 12 eixos; os outros 7 ficam de fora."
  };
  const COMPASS_REGION_RECTS = [
    { key: "esq-radical", x: [0, 3], y: [0, 3] },
    { key: "terceira", x: [3, 6], y: [0, 3] },
    { key: "ext-direita", x: [6, 9], y: [0, 3] },
    { key: "esquerda", x: [0, 3], y: [3, 7] },
    { key: "centro", x: [3, 6], y: [3, 7] },
    { key: "direita", x: [6, 9], y: [3, 7] },
    { key: "anarquismo", x: [0, 4.5], y: [7, 9] },
    { key: "libertario", x: [4.5, 9], y: [7, 9] }
  ];

  const compassHexToRgb = (value) => {
    const match = /^#([0-9a-f]{6})$/i.exec(value || "");
    if (!match) return [16, 16, 16];
    const number = parseInt(match[1], 16);
    return [16, 8, 0].map((shift) => (number >> shift) & 255);
  };

  const compassRgb = (channels) => `rgb(${channels.map((value) => Math.round(value)).join(",")})`;

  const compassMix = (first, second, amount) => first.map((value, index) =>
    value + (second[index] - value) * amount);

  const compassMixMany = (first, second, third, amount) => amount < 0.5
    ? compassMix(first, second, amount * 2)
    : compassMix(second, third, (amount - 0.5) * 2);

  const compassHue = ([red, green, blue]) => {
    const max = Math.max(red, green, blue);
    const min = Math.min(red, green, blue);
    if (max === min) return 0;
    const delta = max - min;
    const result = max === red
      ? ((green - blue) / delta) % 6
      : max === green
        ? (blue - red) / delta + 2
        : (red - green) / delta + 4;
    return ((result * 60) + 360) % 360;
  };

  const compassHslToRgb = (hue, saturation, lightness) => {
    const chroma = (saturation / 100) * Math.min(lightness / 100, 1 - lightness / 100);
    const channel = (offset) => {
      const position = (offset + hue / 30) % 12;
      return (lightness / 100 - chroma * Math.max(-1, Math.min(position - 3, Math.min(9 - position, 1)))) * 255;
    };
    return [channel(0), channel(8), channel(4)];
  };

  const compassRegionColor = (key) => {
    const meta = COMPASS_REGION_META[key] || COMPASS_REGION_META.centro;
    const hue = meta.hue ?? compassHue(compassHexToRgb(meta.base));
    return compassHslToRgb(hue, meta.saturation, meta.lightness);
  };

  const compassGridColor = (x, y) => {
    const [centerX, centerY] = [x + 0.5, y + 0.5];
    const total = [0, 0, 0];
    let weight = 0;
    COMPASS_REGION_RECTS.forEach((region) => {
      const distanceX = Math.max(region.x[0] - centerX, 0, centerX - region.x[1]);
      const distanceY = Math.max(region.y[0] - centerY, 0, centerY - region.y[1]);
      const influence = Math.exp(-(distanceX ** 2 + distanceY ** 2) / (2 * 0.45 ** 2));
      if (influence < 0.03) return;
      weight += influence;
      compassRegionColor(region.key).forEach((channel, index) => {
        total[index] += channel * influence;
      });
    });
    return compassRgb(total.map((channel) => channel / weight));
  };

  const COMPASS_GRID_COLORS = Array.from({ length: 81 }, (_, index) =>
    compassGridColor(index % 9, Math.floor(index / 9)));
  const COMPASS_STRIP_COLORS = Array.from({ length: 9 }, (_, index) => {
    const pink = compassMix(compassHexToRgb("#D23E84"), [255, 255, 255], 0.72);
    const gray = compassMix([123, 127, 134], [255, 255, 255], 0.72);
    const brown = compassMix(compassHexToRgb("#74502C"), [255, 255, 255], 0.72);
    return compassRgb(compassMixMany(pink, gray, brown, index / 8));
  });

  const normalizeCompassRegion = (value) => {
    const key = String(value || "").trim().toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const map = {
      "esquerda radical": "esq-radical",
      esquerda: "esquerda",
      centro: "centro",
      direita: "direita",
      "extrema-direita": "ext-direita",
      "extrema direita": "ext-direita",
      "terceira posicao": "terceira",
      libertario: "libertario",
      anarquismo: "anarquismo",
      anarquista: "anarquismo"
    };
    return map[key] || "centro";
  };

  const compassCell = (value) => Math.max(0, Math.min(8, Math.floor((value / 100) * 9)));

  const compassRegionFor = (right, authoritarian) => {
    const x = compassCell(right);
    const y = compassCell(100 - authoritarian);
    if (y <= 2) return x <= 2 ? "esq-radical" : x <= 5 ? "terceira" : "ext-direita";
    if (y <= 6) return x <= 2 ? "esquerda" : x <= 5 ? "centro" : "direita";
    return x <= 3 ? "anarquismo" : x >= 5 ? "libertario" : right < 50 ? "anarquismo" : "libertario";
  };

  const compassCenterSide = (spectrumKey, regionKey) => {
    if (spectrumKey === regionKey) return null;
    const pair = [spectrumKey, regionKey];
    if (!pair.includes("centro")) return null;
    if (pair.includes("esquerda")) return "esquerda";
    if (pair.includes("direita")) return "direita";
    return null;
  };

  const compassPositionKey = (right, regionKey) => {
    if (regionKey !== "centro") return regionKey;
    if (right < 50) return "esquerda";
    if (right > 50) return "direita";
    return "centro";
  };

  const compassPositionLabel = (positionKey, regionKey) => {
    if (positionKey === "centro") return COMPASS_SPECTRUM_LABELS.centro;
    if (regionKey === "centro") {
      return positionKey === "esquerda" ? "Centro-esquerda" : "Centro-direita";
    }
    return COMPASS_SPECTRUM_LABELS[positionKey];
  };

  // Mesmos limites das colunas da bússola, para a leitura não contradizer a frase.
  const compassEconomicLabel = (right) => {
    const column = compassCell(right);
    if (column <= 2) return "Esquerda";
    if (column >= 6) return "Direita";
    return right < 50 ? "Centro-esquerda" : right > 50 ? "Centro-direita" : "Centro";
  };

  // Cinco faixas da mesma régua 0–100 usada pelo marcador da bússola.
  const compassScaleLabel = (value, labels) => labels[
    value < 30 ? 0 : value < 45 ? 1 : value <= 55 ? 2 : value <= 70 ? 3 : 4
  ];

  const compassSocialKey = (traditional) => {
    if (traditional < 20) return "veryProgressive";
    if (traditional < 40) return "progressive";
    if (traditional <= 60) return "moderate";
    if (traditional <= 80) return "traditional";
    return "veryTraditional";
  };

  const compassSocialChannels = (traditional) => compassMixMany(
    compassHexToRgb("#D23E84"),
    [123, 127, 134],
    compassHexToRgb("#74502C"),
    traditional / 100
  );

  const compassSocialColor = (traditional) => compassRgb(compassSocialChannels(traditional));

  // Marca mais escura para o marcador da régua social, que precisa de contraste com o X branco.
  const compassSocialMarkerColor = (traditional) => compassRgb(
    compassMix(compassSocialChannels(traditional), [16, 16, 16], 0.52)
  );

  const compassNoteHint = (spectrumKey, regionKey) => {
    if (spectrumKey === regionKey || compassCenterSide(spectrumKey, regionKey)) return null;
    const pair = [spectrumKey, regionKey];
    if (pair.includes("terceira")) return "terceira";
    if (pair.includes("ext-direita")) return "ext-direita";
    if (pair.includes("esq-radical")) return "esq-radical";
    if (pair.includes("anarquismo") || pair.includes("libertario")) return "libertarian";
    return "generic";
  };

  const computeCompass = (profile, category) => {
    const axisValue = (id) => {
      const index = catalog.axes.findIndex((axis) => axis.id === id);
      const value = index >= 0 ? profile[index] : 50;
      return Number.isFinite(value) ? value : 50;
    };
    const economy = axisValue("economia");
    const control = axisValue("controle");
    const power = axisValue("poder");
    const representation = axisValue("representacao");
    const structure = axisValue("estrutura");
    const moral = axisValue("moral");
    const right = 100 - (0.6 * economy + 0.4 * control);
    const authoritarian = (power + (100 - representation) + (100 - structure)) / 3;
    const traditional = 100 - moral;
    const regionKey = compassRegionFor(right, authoritarian);
    const positionKey = compassPositionKey(right, regionKey);
    const spectrumKey = normalizeCompassRegion(category);
    const socialKey = compassSocialKey(traditional);
    const markerColor = COMPASS_REGION_META[positionKey].base;
    return {
      right,
      authoritarian,
      traditional,
      regionKey,
      region: COMPASS_REGION_META[regionKey],
      positionKey,
      spectrumKey,
      sentenceLabel: compassPositionLabel(positionKey, regionKey),
      economicLabel: compassEconomicLabel(right),
      powerLabel: compassScaleLabel(authoritarian, ["Libertária", "Mais liberdade", "Equilibrada", "Mais autoridade", "Autoritária"]),
      sentenceColor: COMPASS_REGION_META[positionKey].base,
      socialKey,
      socialLabel: COMPASS_SOCIAL_LABELS[socialKey],
      socialColor: compassSocialColor(traditional),
      socialMarkerColor: compassSocialMarkerColor(traditional),
      markerColor,
      noteHint: compassNoteHint(spectrumKey, regionKey) ||
        (spectrumKey !== positionKey ? "categoria" : null)
    };
  };

  const createCompassSection = (compass) => {
    const section = document.createElement("section");
    section.className = "quiz-panel quiz-compass";
    section.id = "bussola";
    section.setAttribute("aria-labelledby", "bussola-title");

    const calibration = compass.calibration;
    const heading = createSectionHeading({
      title: "Bússola política",
      lead: calibration
        ? `Leitura calibrada pela ideologia de maior proximidade, ${calibration.name} (${formatPercent(calibration.score)}): economia no eixo esquerda–direita e poder no eixo autoritarismo–liberdade, com a camada de valores sociais.`
        : "Uma leitura bidimensional: economia no eixo esquerda–direita e poder no eixo autoritarismo–liberdade, com a camada de valores sociais.",
      id: "bussola-title"
    });

    const body = document.createElement("div");
    body.className = "quiz-compass-body";

    const chart = document.createElement("div");
    chart.className = "quiz-compass-chart";
    chart.setAttribute("role", "img");
    chart.setAttribute("aria-label", `${calibration
      ? `Posição calibrada por ${calibration.name} (${formatPercent(calibration.score)} de proximidade): ${compass.sentenceLabel.toLowerCase()}.`
      : `Sua posição: ${compass.sentenceLabel.toLowerCase()}.`} ${Math.round(compass.right)}% no eixo esquerda–direita, ${Math.round(compass.authoritarian)}% rumo ao autoritarismo e ${Math.round(compass.traditional)}% rumo ao tradicionalismo.`);
    const label = (text, modifier) => {
      const node = document.createElement("span");
      node.className = `quiz-compass-lbl ${modifier}`;
      node.textContent = text;
      return node;
    };
    const grid = document.createElement("div");
    grid.className = "quiz-compass-grid";
    COMPASS_GRID_COLORS.forEach((color) => {
      const cell = document.createElement("span");
      cell.style.background = color;
      grid.append(cell);
    });
    const xAxis = document.createElement("i");
    xAxis.className = "quiz-compass-axis is-x";
    xAxis.setAttribute("aria-hidden", "true");
    const yAxis = document.createElement("i");
    yAxis.className = "quiz-compass-axis is-y";
    yAxis.setAttribute("aria-hidden", "true");
    const compassCross = () => {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", "M6 6l12 12M18 6 6 18");
      svg.append(path);
      return svg;
    };
    const marker = document.createElement("span");
    marker.className = "quiz-compass-x";
    marker.style.left = `${Math.max(7, Math.min(93, compass.right))}%`;
    marker.style.top = `${Math.max(7, Math.min(93, 100 - compass.authoritarian))}%`;
    marker.style.background = compass.markerColor;
    marker.setAttribute("aria-hidden", "true");
    marker.append(compassCross());
    grid.append(xAxis, yAxis, marker);
    chart.append(
      label("Autoritarismo", "is-top"),
      label("Esquerda", "is-left"),
      grid,
      label("Direita", "is-right"),
      label("Anarquismo", "is-bottom")
    );

    const read = document.createElement("div");
    read.className = "quiz-compass-read";
    const sentence = document.createElement("p");
    sentence.className = "quiz-compass-sentence";
    const spectrum = document.createElement("span");
    spectrum.className = "quiz-compass-spectrum";
    spectrum.style.setProperty("--compass-spectrum", compass.sentenceColor);
    spectrum.textContent = compass.sentenceLabel;
    const connector = document.createElement("span");
    connector.className = "quiz-compass-conn";
    connector.textContent = " com valores sociais ";
    const social = document.createElement("mark");
    social.className = "quiz-compass-mark";
    social.style.background = compass.socialColor;
    social.textContent = compass.socialLabel;
    sentence.append(spectrum, connector, social);

    const bar = document.createElement("div");
    bar.className = "quiz-compass-bar";
    bar.setAttribute("aria-hidden", "true");
    const barLabels = document.createElement("div");
    barLabels.className = "quiz-compass-bar-lbls";
    const progressive = document.createElement("span");
    progressive.textContent = "Progressista";
    const traditional = document.createElement("span");
    traditional.textContent = "Tradicionalista";
    barLabels.append(progressive, traditional);
    const strip = document.createElement("div");
    strip.className = "quiz-compass-strip";
    COMPASS_STRIP_COLORS.forEach((color) => {
      const cell = document.createElement("span");
      cell.style.background = color;
      strip.append(cell);
    });
    const socialMarker = document.createElement("span");
    socialMarker.className = "quiz-compass-x";
    socialMarker.style.setProperty("--cell", String(compassCell(compass.traditional)));
    socialMarker.style.background = compass.socialMarkerColor;
    socialMarker.setAttribute("aria-hidden", "true");
    socialMarker.append(compassCross());
    strip.append(socialMarker);
    bar.append(barLabels, strip);
    const readings = document.createElement("ul");
    readings.className = "quiz-compass-readings";
    [
      { icon: "fa-coins", label: "Economicamente", value: compass.economicLabel },
      { icon: "fa-landmark", label: "Na relação com o poder", value: compass.powerLabel },
      { icon: "fa-users", label: "Socialmente", value: compass.socialLabel.replace(/s$/, "").replace(/s /, " ") }
    ].forEach(({ icon, label: readingLabel, value }) => {
      const reading = document.createElement("li");
      const readingIcon = document.createElement("span");
      readingIcon.className = "quiz-value-icon";
      readingIcon.setAttribute("aria-hidden", "true");
      readingIcon.innerHTML = `<i class="fas ${icon}"></i>`;
      const small = document.createElement("small");
      small.textContent = readingLabel;
      const strong = document.createElement("strong");
      strong.textContent = value;
      reading.append(readingIcon, small, strong);
      readings.append(reading);
    });
    read.append(sentence, bar, readings);

    const method = document.createElement("div");
    method.className = "quiz-compass-method";
    const methodButton = document.createElement("button");
    methodButton.type = "button";
    methodButton.className = "quiz-help-trigger quiz-compass-help";
    const methodIcon = document.createElement("span");
    methodIcon.className = "quiz-help-icon";
    methodIcon.setAttribute("aria-hidden", "true");
    methodIcon.textContent = "?";
    methodButton.append(methodIcon, document.createTextNode("Como a bússola é feita"));
    methodButton.addEventListener("click", () => {
      openResultHelp({
        title: "Como a bússola é feita",
        blocks: [
          {
            heading: "Calibração",
            icon: "fa-compass-drafting",
            text: compass.calibration
              ? `A posição é calibrada por ${compass.calibration.name} (${formatPercent(compass.calibration.score)} de proximidade), a ideologia mais próxima do seu perfil. A bússola usa os eixos economia, controle, poder, representação e estrutura desse vetor; os outros sete eixos ficam de fora.`
              : "A bússola usa os eixos economia, controle, poder, representação e estrutura; os outros sete eixos ficam de fora."
          },
          { heading: "O eixo autoritário × libertário", icon: "fa-shield-halved", text: "Mede o grau de concentração do poder político e de intervenção do Estado sobre a vida dos indivíduos. Considera liberdades individuais, representação política e estrutura do Estado." },
          { heading: "O eixo esquerda × direita", icon: "fa-coins", text: "Mede a posição pela organização da economia: de propriedade coletiva e planejamento estatal, de um lado, a propriedade privada e livre mercado, do outro. Considera economia e controle." },
          { heading: "O eixo social", icon: "fa-heart", text: "Mede a orientação dos valores entre progressismo e tradicionalismo, refletindo a posição em questões de costumes, cultura e valores sociais." }
        ]
      });
    });
    method.append(methodButton);

    body.append(chart, read);
    section.append(heading, body);

    if (compass.noteHint) {
      const note = document.createElement("aside");
      note.className = "quiz-compass-note";
      note.setAttribute("role", "note");
      note.style.setProperty("--note-bg", compass.region.bg);
      note.style.setProperty("--note-ink", compass.region.base);
      note.style.setProperty("--note-dot", compass.region.base);
      const noteTitle = document.createElement("strong");
      const dot = document.createElement("i");
      dot.setAttribute("aria-hidden", "true");
      noteTitle.append(dot, document.createTextNode(`Na bússola: ${compass.sentenceLabel}`));
      const noteText = document.createElement("span");
      noteText.textContent = COMPASS_NOTE_HINTS[compass.noteHint];
      note.append(noteTitle, noteText);
      section.append(note);
    }
    section.append(method);
    return section;
  };

  // Foto, bandeira ou símbolo no topo da janela de detalhes.
  const profileCover = (item, group) => {
    const imagePath = item.logoPath || item.imagePath;
    if (!imagePath || isUnverifiedImage(item)) return null;
    const cover = document.createElement("div");
    const flag = !item.logoPath && (item.imageType === "flag" || group === "countries" || group === "regimes");
    cover.className = `quiz-profile-cover${flag ? " is-flag" : item.logoPath ? " is-logo" : ""}`;
    const image = document.createElement("img");
    image.src = resolveMediaPath(imagePath);
    image.alt = "";
    image.decoding = "async";
    image.addEventListener("error", () => cover.remove(), { once: true });
    cover.append(image);
    return cover;
  };

  const aboutText = (item) => item.summary || item.description || item.longDescription || "O texto deste perfil ainda não está disponível.";

  // A janela mostra só o texto sobre o perfil: a proximidade já está no cartão que a abre.
  const openProfileDetails = (item, group) => openResultHelp({
    title: `Sobre ${item.name}`,
    cover: profileCover(item, group),
    blocks: [{ text: aboutText(item) }]
  });

  // Botão invisível que cobre o cartão: qualquer toque abre a janela "Sobre".
  const createAboutTrigger = (item, group) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "quiz-card-about";
    button.setAttribute("aria-label", `Sobre ${item.name}`);
    button.setAttribute("aria-haspopup", "dialog");
    button.addEventListener("click", () => openProfileDetails(item, group));
    return button;
  };

  // Recortes dos 12 eixos usados em "Também próximos, por dimensão".
  const MATCH_DIMENSIONS = [
    { label: "Politicamente", axes: ["estrutura", "representacao", "poder", "diplomacia", "intervencao"] },
    { label: "Socialmente", axes: ["imigracao", "religiao", "moral", "tecnologia"] },
    { label: "Economicamente", axes: ["economia", "controle", "comercio"] }
  ];

  // Bandeira do país do partido, pequena, ao lado do símbolo.
  const partyFlag = (item) => {
    const { countries, regimes } = catalog.profiles;
    const place = [...countries, ...regimes].find(({ id }) => id === item.paisId);
    if (!place?.imagePath || isUnverifiedImage(place)) return null;
    const flag = document.createElement("img");
    flag.className = "quiz-party-flag";
    flag.src = resolveMediaPath(place.imagePath);
    flag.alt = `Bandeira: ${place.name}`;
    flag.loading = "lazy";
    flag.decoding = "async";
    flag.addEventListener("error", () => flag.remove(), { once: true });
    return flag;
  };

  // O mais próximo em cada recorte, sem repetir nomes já mostrados.
  const dimensionMatches = (profile, items, shownIds) => {
    const used = new Set(shownIds);
    return MATCH_DIMENSIONS.map((dimension) => {
      const indices = dimension.axes
        .map((id) => catalog.axes.findIndex((axis) => axis.id === id))
        .filter((index) => index >= 0);
      const slice = (values) => indices.map((index) => values[index]);
      const own = slice(profile);
      const best = items
        .filter((item) => !used.has(item.id))
        .map((item) => ({ item, score: matchScore(own, slice(item.axes)) }))
        .sort((first, second) => second.score - first.score)[0];
      if (!best) return null;
      used.add(best.item.id);
      return { dimension, ...best };
    }).filter(Boolean);
  };

  const createDimensionMatches = (profile, group, shownIds, items = catalog.profiles[group]) => {
    const rows = dimensionMatches(profile, items, shownIds);
    if (!rows.length) return null;

    const wrapper = document.createElement("div");
    wrapper.className = "quiz-dimensions";
    const title = document.createElement("h3");
    title.className = "quiz-dimensions-title";
    title.textContent = "Também próximos, por dimensão";
    const list = document.createElement("ul");
    rows.forEach(({ dimension, item, score }) => {
      const entry = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "quiz-dimension";
      const cover = profileCover(item, group) || document.createElement("div");
      if (!cover.childNodes.length) {
        cover.className = "quiz-profile-cover is-empty";
        cover.textContent = cardInitials(item.name);
      }
      const flag = group === "parties" && partyFlag(item);
      if (flag) cover.append(flag);
      const label = document.createElement("small");
      label.textContent = dimension.label;
      const name = document.createElement("strong");
      name.textContent = item.name;
      const value = document.createElement("b");
      value.textContent = formatPercent(score);
      button.append(cover, label, name, value);
      button.addEventListener("click", () => openProfileDetails(item, group));
      entry.append(button);
      list.append(entry);
    });
    wrapper.append(title, list);
    return wrapper;
  };

  const SPECTRUM_ORDER = [
    ["ext-direita", "Extrema direita"],
    ["direita", "Direita"],
    ["libertario", "Libertário"],
    ["centro", "Centro"],
    ["anarquismo", "Anarquismo"],
    ["esquerda", "Esquerda"],
    ["esq-radical", "Esquerda radical"],
    ["terceira", "Terceira posição"]
  ];

  // Roda com a ideologia mais próxima em cada um dos oito espectros do catálogo.
  const createSpectrumSection = (profile) => {
    const ranked = rankedProfiles(profile, "ideologies");
    const entries = SPECTRUM_ORDER.map(([key, label]) => {
      const best = ranked.find(({ item }) => normalizeCompassRegion(item.category) === key);
      return best ? { key, label, ...best } : null;
    }).filter(Boolean);
    if (entries.length < 3) return null;

    const section = document.createElement("section");
    section.className = "quiz-panel quiz-spectrum";
    section.id = "espectros";
    section.setAttribute("aria-labelledby", "espectros-title");
    const heading = createSectionHeading({
      title: "Espectros políticos",
      lead: "A ideologia mais próxima de você em cada um dos oito espectros. Toque em um deles para saber mais.",
      id: "espectros-title"
    });

    const body = document.createElement("div");
    body.className = "quiz-spectrum-body";
    const chart = document.createElement("div");
    chart.className = "quiz-spectrum-chart";
    const svgNode = (name, attributes) => {
      const node = document.createElementNS("http://www.w3.org/2000/svg", name);
      Object.entries(attributes).forEach(([attribute, value]) => node.setAttribute(attribute, value));
      return node;
    };
    const svg = svgNode("svg", { viewBox: "0 0 400 400", "aria-hidden": "true" });
    const inner = 74;
    const outer = 196;
    const step = 360 / entries.length;
    const point = (radius, angle) => {
      const radians = (angle - 90) * Math.PI / 180;
      return `${(200 + radius * Math.cos(radians)).toFixed(2)} ${(200 + radius * Math.sin(radians)).toFixed(2)}`;
    };
    // A folga entre as fatias tem a mesma largura em qualquer raio.
    const wedge = (radius, index) => {
      const gap = (at) => Math.asin(3.5 / at) * 180 / Math.PI;
      const start = index * step;
      const end = start + step;
      return `M${point(inner, start + gap(inner))}L${point(radius, start + gap(radius))}A${radius} ${radius} 0 0 1 ${point(radius, end - gap(radius))}L${point(inner, end - gap(inner))}A${inner} ${inner} 0 0 0 ${point(inner, start + gap(inner))}Z`;
    };

    const center = document.createElement("div");
    center.className = "quiz-spectrum-center";
    const centerValue = document.createElement("strong");
    const centerLabel = document.createElement("span");
    center.append(centerValue, centerLabel);
    const list = document.createElement("ul");
    list.className = "quiz-spectrum-list";
    const wedges = new Map();
    const buttons = new Map();
    const select = (key) => {
      const active = entries.find((entry) => entry.key === key);
      centerValue.textContent = formatPercent(active.score);
      centerLabel.textContent = active.label;
      center.style.setProperty("--spectrum", COMPASS_REGION_META[key].base);
      wedges.forEach((node, id) => node.classList.toggle("is-active", id === key));
      buttons.forEach((node, id) => node.classList.toggle("is-active", id === key));
    };

    entries.forEach((entry, index) => {
      const group = svgNode("g", { class: "quiz-spectrum-wedge" });
      group.style.setProperty("--spectrum", COMPASS_REGION_META[entry.key].base);
      const score = Math.max(0, Math.min(100, entry.score));
      group.append(
        svgNode("path", { class: "is-track", d: wedge(outer, index) }),
        svgNode("path", { class: "is-value", d: wedge(inner + (outer - inner) * score / 100, index) })
      );
      group.addEventListener("click", () => select(entry.key));
      wedges.set(entry.key, group);
      svg.append(group);
    });
    [...entries].sort((first, second) => second.score - first.score).forEach((entry) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "quiz-spectrum-row";
      button.style.setProperty("--spectrum", COMPASS_REGION_META[entry.key].base);
      const name = document.createElement("strong");
      name.textContent = entry.label;
      const ideology = document.createElement("small");
      ideology.textContent = entry.item.name;
      const value = document.createElement("b");
      value.textContent = formatPercent(entry.score);
      const bar = document.createElement("span");
      bar.className = "quiz-spectrum-bar";
      bar.setAttribute("aria-hidden", "true");
      const fill = document.createElement("i");
      fill.style.width = `${entry.score}%`;
      bar.append(fill);
      button.append(name, ideology, value, bar);
      button.setAttribute("aria-haspopup", "dialog");
      button.addEventListener("click", () => {
        select(entry.key);
        openProfileDetails(entry.item, "ideologies");
      });
      buttons.set(entry.key, button);
      item.append(button);
      list.append(item);
    });
    chart.append(svg, center);
    body.append(chart, list);
    section.append(heading, body);
    select([...entries].sort((first, second) => second.score - first.score)[0].key);
    return section;
  };

  const createMatchCard = (profile, item, index, group) => {
    const card = document.createElement("article");
    card.className = "quiz-match-card";
    const titleLine = document.createElement("div");
    titleLine.className = "quiz-match-title";
    const name = document.createElement("h4");
    name.textContent = item.name;
    const score = document.createElement("span");
    const scoreValue = document.createElement("b");
    scoreValue.textContent = formatPercent(matchScore(profile, item.axes));
    score.append(scoreValue, document.createTextNode(" de proximidade"));
    titleLine.append(name, score);
    if (index === 0) {
      const badge = document.createElement("span");
      badge.className = "quiz-match-badge";
      badge.textContent = "Mais compatível";
      card.append(badge);
    }

    const imagePath = item.logoPath || item.imagePath;
    if (imagePath && !isUnverifiedImage(item)) {
      const isLogo = Boolean(item.logoPath);
      const isFlag = item.imageType === "flag" || group === "countries" || group === "regimes";
      const visual = document.createElement("figure");
      visual.className = `quiz-match-visual${isFlag ? " quiz-match-flag" : ""}${isLogo ? " quiz-match-logo" : ""}`;
      const image = document.createElement("img");
      image.src = resolveMediaPath(imagePath);
      image.alt = isLogo ? `Símbolo de ${item.name}` : isFlag ? `Bandeira ou símbolo de ${item.name}` : `Retrato de ${item.name}`;
      image.loading = "lazy";
      image.decoding = "async";
      image.addEventListener("error", () => visual.remove(), { once: true });
      visual.append(image);
      card.append(visual);
    }

    card.append(titleLine);
    if (item.gender) {
      const gender = document.createElement("span");
      gender.className = "quiz-gender-tag";
      gender.textContent = item.gender;
      card.append(gender);
    }
    const metaParts = [item.detail || item.areaLabel || item.role];
    if (item.period && !String(item.detail || "").includes(item.period)) metaParts.push(item.period);
    const metaText = metaParts.filter(Boolean).join(" · ");
    if (metaText) {
      const detail = document.createElement("span");
      detail.className = "quiz-profile-detail";
      detail.textContent = metaText;
      card.append(detail);
    }
    card.append(createAboutTrigger(item, group));
    if (index === 0) card.classList.add("quiz-match-top");
    return card;
  };

  const createMatchSection = (profile, key, options) => {
    const ranked = rankedProfiles(profile, key);
    const section = document.createElement("section");
    section.className = "quiz-match-group";
    section.id = `resultado-${options.sectionId}`;
    section.dataset.section = key;
    const heading = createSectionHeading({
      title: options.title,
      lead: options.lead(ranked.length),
      id: `resultado-${options.sectionId}-title`
    });
    section.append(heading);

    const grid = document.createElement("div");
    grid.className = "quiz-match-grid";
    ranked.slice(0, 3).forEach(({ item }, index) => grid.append(createMatchCard(profile, item, index, key)));
    section.append(grid);

    if (ranked.length > 3) {
      const catalogLink = document.createElement("a");
      catalogLink.className = "quiz-catalog-link";
      catalogLink.href = catalogPageUrl(options.catalogKey);
      catalogLink.textContent = `Ver os ${ranked.length} no catálogo completo`;
      section.append(catalogLink);
    }
    return section;
  };

  // Países imaginários, um por jeito de organizar a sociedade. O ponto segue a ordem dos
  // 12 eixos; as pinturas estão em domínio público, em tons de cinza, e recebem no CSS a
  // cor do resultado.
  const IDEAL_COUNTRIES = [
    { id: "bem-estar", name: "República do Bem-Estar Social", point: [55, 85, 45, 68, 28, 60, 65, 60, 42, 72, 70, 60],
      text: "Você imagina uma sociedade que funciona com saúde, educação e proteção para todos: democracia estável, direitos garantidos, mercado regulado e um Estado que cuida sem sufocar." },
    { id: "liberal", name: "República das Liberdades", point: [78, 78, 22, 60, 32, 70, 20, 14, 20, 62, 55, 62],
      text: "Você imagina um país em que cada pessoa decide o próprio caminho: leis iguais para todos, governo limitado, comércio aberto e liberdade para falar, criar e empreender." },
    { id: "fronteira", name: "Terra Livre da Fronteira", point: [88, 55, 6, 55, 28, 88, 6, 5, 22, 60, 50, 55],
      text: "Você imagina um lugar quase sem governo, em que tudo nasce de acordos voluntários: propriedade respeitada, impostos mínimos e ninguém mandando na vida do outro." },
    { id: "operaria", name: "União dos Trabalhadores", point: [25, 22, 75, 60, 55, 40, 93, 93, 70, 88, 65, 70],
      text: "Você imagina um país em que quem trabalha está no comando: fábricas e serviços públicos, economia planejada e um Estado forte para acabar com a divisão entre classes." },
    { id: "comuna", name: "Federação das Comunas", point: [92, 88, 8, 80, 20, 70, 85, 58, 60, 80, 85, 45],
      text: "Você imagina comunidades que se governam sozinhas: decisões em assembleia, terra e trabalho compartilhados e cooperação no lugar de chefes, no governo ou na empresa." },
    { id: "tradicao", name: "República da Tradição", point: [50, 62, 68, 25, 60, 45, 35, 30, 52, 25, 15, 48],
      text: "Você imagina um país que valoriza o que o tempo provou: família, costumes e instituições firmes, lei e ordem nas ruas e mudanças feitas com calma." },
    { id: "fe", name: "Reino da Fé", point: [35, 28, 68, 22, 50, 45, 50, 50, 60, 6, 6, 30],
      text: "Você imagina uma sociedade guiada por valores religiosos: autoridade respeitada, família no centro, senso de dever e uma moral comum que orienta também as leis." },
    { id: "potencia", name: "Estado Nacional Soberano", point: [15, 12, 90, 10, 85, 20, 65, 65, 85, 40, 15, 62],
      text: "Você imagina uma nação forte e unida acima de tudo: comando centralizado, defesa poderosa, fronteiras controladas e economia a serviço do interesse nacional." },
    { id: "tecnica", name: "República da Inovação", point: [40, 48, 62, 55, 45, 50, 38, 42, 18, 82, 66, 95],
      text: "Você imagina um país movido por ciência e tecnologia: decisões baseadas em dados, cidades inteligentes, abertura ao mundo e especialistas cuidando dos problemas difíceis." },
    { id: "verde", name: "Federação da Natureza", point: [72, 82, 30, 75, 12, 68, 66, 62, 62, 75, 76, 12],
      text: "Você imagina um país em paz com a natureza: florestas e rios protegidos, vida mais simples, produção local e limites claros para o que a tecnologia pode mudar." },
    { id: "industria", name: "República do Desenvolvimento", point: [38, 62, 60, 50, 50, 42, 72, 70, 80, 55, 48, 70],
      text: "Você imagina um país que cresce com projeto próprio: indústria nacional, grandes obras, emprego e um Estado que planeja e investe para diminuir a dependência de fora." },
    { id: "comunidade", name: "República Comunitária", point: [65, 75, 50, 45, 35, 60, 52, 48, 50, 28, 28, 38],
      text: "Você imagina um país feito de comunidades próximas: família, vizinhança e associações resolvendo juntas o que podem, com um Estado que apoia e uma economia com rosto humano." }
  ];

  const idealCountryFor = (profile) => IDEAL_COUNTRIES
    .map((country) => ({ item: country, score: matchScore(profile, country.point) }))
    .sort((first, second) => second.score - first.score)[0].item;

  const createIdealCountrySection = (profile) => {
    const item = idealCountryFor(profile);
    const section = document.createElement("section");
    section.className = "quiz-panel quiz-ideal";
    section.id = "pais-ideal";
    section.setAttribute("aria-labelledby", "pais-ideal-title");

    const card = document.createElement("div");
    card.className = "quiz-ideal-hero";
    const picture = document.createElement("div");
    picture.className = "quiz-ideal-picture";
    const image = document.createElement("img");
    image.src = `/assets/paises-ideais/${item.id}.webp`;
    image.width = 960;
    image.height = 960;
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    picture.append(image);
    const copy = document.createElement("div");
    copy.className = "quiz-ideal-copy";
    const name = document.createElement("h3");
    name.textContent = item.name;
    const text = document.createElement("p");
    text.textContent = item.text;
    copy.append(name, text, createImageButton({
      label: "Baixar imagem",
      className: "quiz-ideal-share",
      fileName: "meu-pais-ideal.png",
      scale: 1.5,
      build: () => buildIdealCard(profile, item)
    }));
    card.append(picture, copy);
    section.append(createSectionHeading({
      title: "Seu país ideal",
      lead: "Um país imaginário feito a partir das suas posições nos 12 eixos.",
      id: "pais-ideal-title"
    }), card);
    return section;
  };

  // Os últimos da classificação, em etiquetas que abrem a janela "Sobre".
  const createDistantList = (ranked, title, group) => {
    const wrapper = document.createElement("div");
    wrapper.className = "quiz-distant";
    const heading = document.createElement("h3");
    heading.className = "quiz-dimensions-title";
    heading.textContent = title;
    const list = document.createElement("ul");
    list.append(...ranked.slice(-3).reverse().map(({ item }) => {
      const entry = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-haspopup", "dialog");
      button.textContent = item.name;
      button.addEventListener("click", () => openProfileDetails(item, group));
      entry.append(button);
      return entry;
    }));
    wrapper.append(heading, list);
    return wrapper;
  };

  // O primeiro lugar da aba, com o texto que se abre no próprio cartão.
  const createLeadCard = ({ item, score }, group, sectionId, { place = false, detail: fixedDetail } = {}) => {
    const isPlace = place || group !== "figures";
    const about = createInlineAbout(`Saber mais sobre ${item.name}`, aboutText(item), `${sectionId}-sobre`);
    const card = document.createElement("div");
    card.className = `quiz-lead ${isPlace ? "is-place" : "is-figure quiz-match-top"}`;
    const cover = profileCover(item, group);
    const copy = document.createElement("div");
    copy.className = "quiz-lead-copy";
    const name = document.createElement("h3");
    name.textContent = item.name;
    const detail = document.createElement("p");
    detail.className = "quiz-lead-detail";
    const period = item.period || item.periodo;
    const role = item.detail || item.areaLabel || item.role;
    const country = group === "parties" ? countryName(item.paisId) : "";
    detail.textContent = fixedDetail || [role, group !== "countries" && !String(role || "").includes(period) && period, country].filter(Boolean).join(" · ");
    if (cover) card.append(cover);
    if (isPlace) {
      const flag = group === "parties" && partyFlag(item);
      if (flag) copy.append(flag);
      copy.append(name, detail);
      const foot = document.createElement("div");
      foot.className = "quiz-lead-foot";
      foot.append(about.button, about.panel);
      card.append(copy, createMatchRing(item.name, score), foot);
      return card;
    }
    const value = document.createElement("strong");
    value.className = "quiz-lead-score";
    value.textContent = formatPercent(score);
    const label = document.createElement("span");
    label.className = "quiz-lead-label";
    label.textContent = "Mais compatível";
    copy.append(value, label, name, detail, about.button, about.panel);
    card.append(copy);
    return card;
  };

  // Seção dividida em abas (atuais e históricos), cada uma com sua própria classificação.
  const createTabbedMatchSection = (profile, { sectionId, title, lead, tabsLabel, distantTitle, catalogKey, total, modes }) => {
    const section = document.createElement("section");
    section.className = "quiz-match-group";
    section.id = `resultado-${sectionId}`;
    const heading = createSectionHeading({ title, lead, id: `resultado-${sectionId}-title` });
    const { tabs, panel } = createTabs({
      id: section.id,
      label: tabsLabel,
      modes,
      onSelect: (key, target) => {
        const { group, items } = modes.find((mode) => mode.key === key);
        const ranked = rankItems(profile, items);
        const dimensions = createDimensionMatches(profile, group, [ranked[0].item.id], items);
        target.replaceChildren(...[
          createLeadCard(ranked[0], group, section.id),
          dimensions,
          createDistantList(ranked, distantTitle, group)
        ].filter(Boolean));
      }
    });
    const catalogLink = document.createElement("a");
    catalogLink.className = "quiz-catalog-link";
    catalogLink.href = catalogPageUrl(catalogKey);
    catalogLink.textContent = `Ver os ${total} no catálogo completo`;
    section.append(heading, tabs, panel, catalogLink);
    return section;
  };

  const createCountriesSection = (profile) => {
    const { countries, regimes } = catalog.profiles;
    return createTabbedMatchSection(profile, {
      sectionId: "paises",
      title: "Países mais próximos de você",
      lead: `Seu perfil comparado com ${countries.length} países e regiões de hoje e ${regimes.length} regimes históricos.`,
      tabsLabel: "Época dos países",
      distantTitle: "Os mais distantes de você",
      catalogKey: "paises",
      total: countries.length + regimes.length,
      modes: [
        { key: "atuais", label: "Atuais", group: "countries", items: countries },
        { key: "historicos", label: "Históricos", group: "regimes", items: regimes }
      ]
    });
  };

  // Vivo é quem tem o período em aberto: "1970–" ou "1967–presente".
  const isLiving = (item) => /(?:[–-]|presente)\s*$/i.test(item.lifespan || item.periodo || "");

  /*
   * Eleições com candidatos que têm perfil no catálogo. Só entram disputas em
   * que os principais nomes estão presentes. Resultado: [pessoa, partido].
   */
  const ELECTIONS = [
    { id: "brasil", label: "Brasil", date: "4 de outubro de 2026", note: "Encerrada", people: [
      ["lula", "pt", "PT"],
      ["flavio-bolsonaro", "pl", "PL"],
      ["augusto-cury", "avante", "Avante"],
      ["renan-santos", "partido-missao", "Missão"],
      ["ronaldo-caiado", "psd", "PSD"],
      ["romeu-zema", "novo", "Novo"],
      ["rui-costa-pimenta", "partido-da-causa-operaria", "PCO"]
    ] },
    { id: "hungria", label: "Hungria", date: "12 de abril de 2026", note: "Encerrada", people: [
      ["peter-magyar", "", "Tisza"],
      ["viktor-orban", "fidesz", "Fidesz"]
    ] }
  ];

  // Seletor de país: botão com a bandeira e lista desenhada no padrão do site.
  const createCountryPicker = (elections, onSelect) => {
    const flagOf = ({ country }) => {
      const flag = document.createElement("img");
      flag.src = resolveMediaPath(country?.imagePath || "");
      flag.alt = "";
      return flag;
    };
    const iconOf = (name) => {
      const icon = document.createElement("i");
      icon.className = `fas ${name}`;
      icon.setAttribute("aria-hidden", "true");
      return icon;
    };
    const picker = document.createElement("div");
    picker.className = "quiz-candidate-country";
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-haspopup", "listbox");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", "candidato-paises");
    const list = document.createElement("div");
    list.id = "candidato-paises";
    list.className = "quiz-candidate-countries";
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", "Eleição de qual país");
    list.hidden = true;

    const toggle = (open, refocus = false) => {
      list.hidden = !open;
      button.setAttribute("aria-expanded", String(open));
      if (open) {
        list.classList.remove("is-above");
        const room = window.innerHeight - button.getBoundingClientRect().bottom;
        list.classList.toggle("is-above", room < list.offsetHeight + 96);
        list.querySelector('[aria-selected="true"]').focus({ preventScroll: true });
      } else if (refocus) button.focus({ preventScroll: true });
    };
    const options = elections.map((election) => {
      const option = document.createElement("button");
      option.type = "button";
      option.setAttribute("role", "option");
      option.tabIndex = -1;
      const copy = document.createElement("span");
      const name = document.createElement("strong");
      name.textContent = election.label;
      const date = document.createElement("small");
      date.textContent = election.date;
      copy.append(name, date);
      option.append(flagOf(election), copy, iconOf("fa-check"));
      option.addEventListener("click", () => {
        select(election);
        toggle(false, true);
        onSelect(election);
      });
      return option;
    });
    const select = (chosen) => {
      options.forEach((option, index) => option.setAttribute("aria-selected", String(elections[index] === chosen)));
      button.setAttribute("aria-label", `Eleição de qual país: ${chosen.label}`);
      button.replaceChildren(flagOf(chosen), iconOf("fa-chevron-down"));
    };
    select(elections[0]);
    list.append(...options);
    button.addEventListener("click", () => toggle(list.hidden));
    picker.addEventListener("keydown", (event) => {
      if (list.hidden) {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        toggle(true);
        return;
      }
      if (event.key === "Escape") {
        toggle(false, true);
        return;
      }
      const current = options.indexOf(document.activeElement);
      const target = {
        ArrowDown: Math.min(current + 1, options.length - 1),
        ArrowUp: Math.max(current - 1, 0),
        Home: 0,
        End: options.length - 1
      }[event.key];
      if (target === undefined) return;
      event.preventDefault();
      options[target].focus();
    });
    picker.addEventListener("focusout", (event) => {
      if (!list.hidden && !picker.contains(event.relatedTarget)) toggle(false);
    });
    picker.append(button, list);
    return picker;
  };

  const createCandidateSection = (profile) => {
    const elections = ELECTIONS.map((election) => ({
      ...election,
      country: catalog.profiles.countries.find(({ id }) => id === election.id),
      candidates: election.people
        .map(([id]) => catalog.profiles.figures.find((item) => item.id === id))
        .filter(Boolean),
      party: (id) => {
        const [, partyId, name] = election.people.find(([person]) => person === id);
        return { name, item: catalog.profiles.parties.find((party) => party.id === partyId) };
      }
    })).filter(({ candidates }) => candidates.length > 1);
    if (!elections.length) return null;

    const section = document.createElement("section");
    section.className = "quiz-panel quiz-candidate";
    section.id = "candidato";
    section.setAttribute("aria-labelledby", "candidato-title");
    const when = document.createElement("p");
    when.className = "quiz-candidate-when";
    const result = document.createElement("div");
    result.setAttribute("aria-live", "polite");
    const actions = document.createElement("div");
    actions.className = "quiz-candidate-actions";
    const note = document.createElement("p");
    note.className = "quiz-candidate-note";

    let [election] = elections;
    let best;
    const render = () => {
      [best] = rankItems(profile, election.candidates);
      when.textContent = `${election.date} · ${election.note}`;
      const party = election.party(best.item.id);
      const card = createLeadCard(best, "figures", "candidato", {
        place: true,
        detail: `${best.item.role} · ${party.item?.name || party.name}`
      });
      const symbols = document.createElement("div");
      symbols.className = "quiz-candidate-symbols";
      [[election.country?.imagePath, `Bandeira: ${election.label}`, ""], [party.item?.logoPath || party.item?.imagePath, `Símbolo: ${party.name}`, "is-logo"]]
        .forEach(([path, alt, className]) => {
          if (!path) return;
          const image = document.createElement("img");
          image.src = resolveMediaPath(path);
          image.alt = alt;
          image.className = className;
          image.addEventListener("error", () => image.remove(), { once: true });
          symbols.append(image);
        });
      card.querySelector(".quiz-lead-copy").prepend(symbols);
      result.replaceChildren(card);
      note.textContent = `Comparado com os ${election.candidates.length} candidatos que têm perfil no catálogo. Não é recomendação de voto.`;
    };
    render();
    const picker = createCountryPicker(elections, (chosen) => {
      election = chosen;
      render();
    });
    actions.append(createImageButton({
      label: "Baixar imagem",
      className: "quiz-candidate-share",
      fileName: "meu-candidato-mais-proximo.png",
      scale: 1.5,
      build: () => buildCandidateCard(profile, best, election)
    }), picker);
    section.append(createSectionHeading({ title: "Candidato mais próximo de você", id: "candidato-title" }), when, result, actions, note);
    return section;
  };

  // Prévia de um cartão com o próprio botão de baixar; a imagem só é montada perto da tela.
  const createCardPreview = ({ name, note, size, fileName, build: draw }) => {
    const wrapper = document.createElement("div");
    wrapper.className = `quiz-full-option ${size}`;
    const frame = document.createElement("div");
    frame.className = "quiz-full-preview";
    let card;
    const build = () => {
      card ||= draw().catch((error) => {
        card = null;
        throw error;
      });
      return card;
    };
    const preview = async () => {
      try {
        const image = document.createElement("img");
        image.alt = `Prévia do ${name.toLowerCase()}`;
        image.src = svgToUrl(await build());
        image.addEventListener("load", () => URL.revokeObjectURL(image.src), { once: true });
        frame.replaceChildren(image);
      } catch (error) {
        // Sem a prévia, o botão ainda tenta gerar a imagem.
        console.error("Não foi possível mostrar a prévia.", error);
        frame.remove();
      }
    };
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
        observer.disconnect();
        preview();
      }, { rootMargin: "600px 0px" });
      observer.observe(frame);
    } else preview();
    const title = document.createElement("h3");
    title.textContent = name;
    const text = document.createElement("p");
    text.textContent = note;
    wrapper.append(frame, title, text, createImageButton({
      label: `Baixar ${name.toLowerCase()}`,
      className: "quiz-candidate-share",
      fileName,
      build
    }));
    return wrapper;
  };

  const createFullResultSection = (profile) => {
    const section = document.createElement("section");
    section.className = "quiz-panel quiz-full";
    section.id = "resultado-completo";
    section.setAttribute("aria-labelledby", "resultado-completo-title");
    const pair = document.createElement("div");
    pair.className = "quiz-full-pair";
    pair.append(
      createCardPreview({
        name: "Cartão simples",
        note: "Em pé, para stories",
        size: "is-simple",
        fileName: "meu-perfil-politico.png",
        build: () => buildSimpleCard(profile)
      }),
      createCardPreview({
        name: "Cartão completo",
        note: "Deitado, com todas as leituras",
        size: "is-complete",
        fileName: "meu-resultado-completo.png",
        build: () => buildFullCard(profile)
      })
    );
    section.append(createSectionHeading({
      title: "Seu resultado em imagem",
      lead: "Escolha o cartão para guardar ou publicar.",
      id: "resultado-completo-title"
    }), pair);
    return section;
  };

  const createFiguresSection = (profile) => {
    const { figures } = catalog.profiles;
    return createTabbedMatchSection(profile, {
      sectionId: "figuras",
      title: "Personalidades mais próximas de você",
      lead: `Seu perfil comparado com ${figures.length} personalidades, separadas entre históricas e atuais.`,
      tabsLabel: "Época das personalidades",
      distantTitle: "As mais distantes de você",
      catalogKey: "personalidades",
      total: figures.length,
      modes: [
        { key: "historicas", label: "Históricas", group: "figures", items: figures.filter((item) => !isLiving(item)) },
        { key: "atuais", label: "Atuais", group: "figures", items: figures.filter(isLiving) }
      ]
    });
  };

  // Cada lado reúne países e regimes do catálogo; os ids definem também as bandeiras.
  const createPartiesSection = (profile) => {
    const { parties } = catalog.profiles;
    const historical = parties.filter((item) => item.historico);
    const current = parties.filter((item) => !item.historico);
    return createTabbedMatchSection(profile, {
      sectionId: "partidos",
      title: "Partidos mais próximos de você",
      lead: `Seu perfil comparado com ${current.length} partidos e movimentos de hoje e ${historical.length} históricos.`,
      tabsLabel: "Época dos partidos",
      distantTitle: "Os mais distantes de você",
      catalogKey: "partidos",
      total: parties.length,
      modes: [
        { key: "atuais", label: "Atuais", group: "parties", items: current },
        { key: "historicos", label: "Históricos", group: "parties", items: historical }
      ]
    });
  };

  const CONFLICTS = [
    { id: "ordem-mundial", name: "Ordem mundial",
      a: { label: "Multipolar", color: "#b45309", ids: ["china", "russia", "ira"] },
      b: { label: "Ocidente", color: "#0f6f8f", ids: ["estados-unidos", "uniao-europeia", "ucrania"] } },
    { id: "segunda-guerra", name: "2ª Guerra Mundial",
      a: { label: "Aliados", color: "#1d6fd1", ids: ["eua-new-deal", "reino-unido-vitoriano-imperio-britanico", "uniao-sovietica"] },
      b: { label: "Eixo", color: "#7f1d1d", ids: ["alemanha-nazista", "italia-fascista", "imperio-do-japao"] } },
    { id: "china-taiwan", name: "China × Taiwan",
      a: { label: "China", color: "#c0261c", ids: ["china"] },
      b: { label: "Taiwan", color: "#0f7a5a", ids: ["taiwan"] } },
    { id: "primeira-guerra", name: "1ª Guerra Mundial",
      a: { label: "Entente", color: "#2f6f4f", ids: ["reino-unido-vitoriano-imperio-britanico", "terceira-republica-francesa", "imperio-russo-czarista"] },
      b: { label: "Centrais", color: "#6b4423", ids: ["imperio-alemao", "imperio-austro-hungaro", "imperio-otomano"] } },
    { id: "guerra-fria", name: "Guerra Fria",
      a: { label: "URSS", color: "#b91c1c", ids: ["uniao-sovietica"] },
      b: { label: "EUA", color: "#1e4fa3", ids: ["eua-de-reagan"] } },
    { id: "revolucao-francesa", name: "Revolução Francesa",
      a: { label: "Revolucionários", color: "#c2410c", ids: ["primeira-republica-francesa"] },
      b: { label: "Monarquistas", color: "#4338ca", ids: ["reino-da-franca"] } }
  ];

  // Bandeiras cujo símbolo fica no canto esquerdo: o recorte redondo parte dele.
  const CANTON_FLAGS = new Set(["china", "taiwan", "uniao-sovietica", "estados-unidos", "eua-new-deal", "eua-de-reagan"]);

  const createConflictsSection = (profile) => {
    const places = new Map([...catalog.profiles.countries, ...catalog.profiles.regimes].map((item) => [item.id, item]));
    const section = document.createElement("section");
    section.className = "quiz-panel quiz-conflicts";
    section.id = "conflitos";
    section.setAttribute("aria-labelledby", "conflitos-title");
    const grid = document.createElement("div");
    grid.className = "axis-rows";
    CONFLICTS.forEach((conflict) => {
      const side = ({ label, color, ids }) => {
        const members = ids.map((id) => places.get(id)).filter(Boolean);
        return {
          label,
          color,
          affinity: Math.max(...members.map((item) => matchScore(profile, item.axes))),
          icon: () => {
            const flags = document.createElement("span");
            flags.className = "quiz-conflict-flags";
            flags.append(...members.map((item) => {
              const flag = globalThis.AxisRow.avatar({
                src: item.imagePath ? resolveMediaPath(item.imagePath) : "",
                initials: cardInitials(item.name),
                kind: "flag"
              });
              if (CANTON_FLAGS.has(item.id)) flag.classList.add("is-canton");
              return flag;
            }));
            return flags;
          }
        };
      };
      const [a, b] = [side(conflict.a), side(conflict.b)];
      const value = Math.max(2, Math.min(98, Math.round(50 + a.affinity - b.affinity)));
      grid.append(globalThis.AxisRow.create({
        axis: {
          id: conflict.id, name: conflict.name,
          a: a.label, aColor: a.color, aIcon: a.icon,
          b: b.label, bColor: b.color, bIcon: b.icon
        },
        points: [{ name: "Você", you: true, value }],
        format: formatPercent
      }));
    });
    section.append(createSectionHeading({
      title: "Conflitos geopolíticos",
      lead: "De que lado seu perfil fica mais perto. É uma estimativa: compara suas respostas com os países e regimes de cada lado.",
      id: "conflitos-title"
    }), grid);
    return section;
  };

  let worldMapPromise = null;
  const loadWorldMap = () => {
    if (!worldMapPromise) {
      worldMapPromise = fetch("/data/world-map.json").then((response) => {
        if (!response.ok) throw new Error(`Mapa indisponível (${response.status})`);
        return response.json();
      });
      worldMapPromise.catch(() => { worldMapPromise = null; });
    }
    return worldMapPromise;
  };

  const MAP_LEVELS = 5;

  const renderWorldMap = (host, map, profile) => {
    const scores = new Map(rankedProfiles(profile, "countries").map((entry) => [entry.item.id, entry]));
    const listed = new Set(map.regions.flatMap(({ ids = [] }) => ids));
    const listedScores = [...listed].map((id) => scores.get(id)?.score).filter(Number.isFinite);
    const lowest = Math.min(...listedScores);
    const span = Math.max(1, Math.max(...listedScores) - lowest);
    const level = (score) => Math.max(1, Math.min(MAP_LEVELS, 1 + Math.floor((score - lowest) / span * MAP_LEVELS)));

    const tabs = document.createElement("div");
    tabs.className = "quiz-map-regions";
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", "Região do mapa");
    const summary = document.createElement("p");
    summary.className = "quiz-map-summary";
    summary.setAttribute("aria-live", "polite");

    const stage = document.createElement("div");
    stage.className = "quiz-map-stage";
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("aria-hidden", "true");
    const tooltip = document.createElement("span");
    tooltip.className = "quiz-map-tooltip";
    tooltip.hidden = true;
    const describe = ({ item, score }) => `${item.name}: ${formatPercent(score)}`;
    map.countries.forEach(({ id, d }) => {
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", d);
      const entry = scores.get(id);
      if (entry) {
        path.dataset.country = id;
        path.dataset.level = level(entry.score);
      }
      svg.append(path);
    });
    stage.append(svg, tooltip);

    const hideTooltip = () => {
      tooltip.hidden = true;
      svg.querySelector(".is-hover")?.classList.remove("is-hover");
    };
    stage.addEventListener("pointermove", (event) => {
      const path = event.target.closest?.("[data-country]");
      if (!path) return hideTooltip();
      if (!path.classList.contains("is-hover")) {
        hideTooltip();
        path.classList.add("is-hover");
        path.parentNode.append(path);
      }
      tooltip.textContent = describe(scores.get(path.dataset.country));
      tooltip.hidden = false;
      const bounds = stage.getBoundingClientRect();
      const half = tooltip.offsetWidth / 2;
      tooltip.style.left = `${Math.max(half, Math.min(bounds.width - half, event.clientX - bounds.left))}px`;
      tooltip.style.top = `${event.clientY - bounds.top}px`;
    });
    stage.addEventListener("pointerleave", hideTooltip);
    svg.addEventListener("click", (event) => {
      const path = event.target.closest("[data-country]");
      if (path) openProfileDetails(scores.get(path.dataset.country).item, "countries");
    });

    const legend = document.createElement("div");
    legend.className = "quiz-map-legend";
    legend.setAttribute("aria-hidden", "true");
    const swatches = Array.from({ length: MAP_LEVELS }, (_, index) => {
      const swatch = document.createElement("i");
      swatch.dataset.level = index + 1;
      return swatch;
    });
    legend.append("Menos", ...swatches, "Mais compatível");
    const list = document.createElement("ol");
    list.className = "quiz-map-list";

    const buttons = map.regions.map((region) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "quiz-map-region";
      button.textContent = region.label;
      button.addEventListener("click", () => select(region));
      return button;
    });
    const select = (region) => {
      buttons.forEach((button, index) => button.setAttribute("aria-pressed", String(map.regions[index] === region)));
      hideTooltip();
      svg.setAttribute("viewBox", region.box.join(" "));
      svg.dataset.region = region.key;
      const ranked = [...(region.ids || listed)].map((id) => scores.get(id)).filter(Boolean)
        .sort((first, second) => second.score - first.score);
      const winner = document.createElement("strong");
      winner.textContent = ranked[0].item.name;
      summary.replaceChildren(`${region.place}, o país mais próximo de você é `, winner, `, com ${formatPercent(ranked[0].score)} de compatibilidade.`);
      list.replaceChildren(...ranked.slice(0, 5).map(({ item, score }, index) => {
        const entry = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "quiz-map-row";
        button.setAttribute("aria-haspopup", "dialog");
        const position = document.createElement("span");
        position.className = "quiz-map-position";
        position.textContent = String(index + 1).padStart(2, "0");
        const name = document.createElement("strong");
        name.textContent = item.name;
        const value = document.createElement("b");
        value.textContent = formatPercent(score);
        const bar = document.createElement("span");
        bar.className = "quiz-map-bar";
        bar.setAttribute("aria-hidden", "true");
        const fill = document.createElement("i");
        fill.style.width = `${score}%`;
        bar.append(fill);
        button.append(position, profileCover(item, "countries") || document.createElement("span"), name, value, bar);
        button.addEventListener("click", () => openProfileDetails(item, "countries"));
        entry.append(button);
        return entry;
      }));
    };
    tabs.append(...buttons);
    select(map.regions[0]);
    host.replaceChildren(tabs, summary, stage, legend, list);
  };

  const createMapSection = (profile) => {
    const section = document.createElement("section");
    section.className = "quiz-panel quiz-map";
    section.id = "mapa";
    section.setAttribute("aria-labelledby", "mapa-title");
    const host = document.createElement("div");
    host.className = "quiz-map-body";
    section.append(createSectionHeading({
      title: "Mapa de compatibilidade",
      lead: "Quanto mais forte a cor, mais perto o país está do seu perfil. Toque em um país para saber mais.",
      id: "mapa-title"
    }), host);
    const load = () => loadWorldMap()
      .then((map) => renderWorldMap(host, map, profile))
      .catch(() => {
        const message = document.createElement("p");
        message.className = "quiz-map-summary";
        message.textContent = "O mapa não pôde ser carregado agora. Recarregue a página para tentar de novo.";
        host.classList.add("is-error");
        host.replaceChildren(message);
      });
    // Os contornos só são baixados quando a seção se aproxima da tela.
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
        observer.disconnect();
        load();
      }, { rootMargin: "800px 0px" });
      observer.observe(section);
    } else load();
    return section;
  };

  const createComparisonSection = (profile, friendProfile = null) => {
    const groups = [
      { group: "figures", type: "Personalidade", catalog: "personalidades" },
      { group: "countries", type: "País", catalog: "paises" },
      { group: "ideologies", type: "Ideologia", catalog: "ideologias" }
    ];
    const limit = 2;
    const section = document.createElement("section");
    section.className = "quiz-compare";
    section.id = "comparar";
    section.setAttribute("aria-labelledby", "comparar-title");

    // Cartão de entrada: texto de um lado, formulário do outro.
    const createBox = ({ id, title, text, marks, form }) => {
      const box = document.createElement("div");
      box.className = "quiz-panel quiz-compare-box";
      const copy = document.createElement("div");
      copy.className = "quiz-compare-copy";
      const pair = document.createElement("div");
      pair.className = "quiz-compare-marks";
      pair.setAttribute("aria-hidden", "true");
      pair.append(...marks);
      const heading = document.createElement("h2");
      heading.id = id;
      heading.textContent = title;
      const lead = document.createElement("p");
      lead.textContent = text;
      copy.append(pair, heading, lead);
      box.append(copy, form);
      return box;
    };
    const createField = ({ id, label, icon, type = "text", placeholder }) => {
      const wrapper = document.createElement("div");
      const caption = document.createElement("label");
      caption.htmlFor = id;
      caption.textContent = label;
      const field = document.createElement("div");
      field.className = "quiz-compare-field";
      const symbol = document.createElement("i");
      symbol.className = `fas ${icon}`;
      symbol.setAttribute("aria-hidden", "true");
      const control = document.createElement("input");
      control.className = "quiz-compare-input";
      control.id = id;
      control.type = type;
      control.placeholder = placeholder;
      control.autocomplete = "off";
      field.append(symbol, control);
      wrapper.append(caption, field);
      return { wrapper, field, control };
    };
    const createForm = (submitLabel) => {
      const form = document.createElement("form");
      form.className = "quiz-compare-form";
      form.noValidate = true;
      const submit = document.createElement("button");
      submit.type = "submit";
      submit.className = "quiz-compare-submit";
      submit.innerHTML = `${submitLabel} <i class="fas fa-arrow-right" aria-hidden="true"></i>`;
      return { form, submit };
    };

    const normalize = (value) => String(value ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    const initials = (name) => String(name)
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
    const isVector = (item) => Array.isArray(item.axes) &&
      item.axes.length === catalog.axes.length &&
      item.axes.every((value) => Number.isFinite(value) && value >= 0 && value <= 100);
    const familyById = new Map((catalog.families || []).map((family) => [family.id, family]));
    const describe = (group, item) => {
      if (group === "figures") {
        const primary = item.detail || item.role || item.areaLabel || "";
        const secondary = item.period || item.lifespan || "";
        if (!secondary || primary.includes(secondary)) return primary;
        return [primary, secondary].filter(Boolean).join(" · ");
      }
      if (group === "countries") {
        return [item.detail || item.category, item.period].filter(Boolean).join(" · ");
      }
      return [item.category || item.detail, item.period].filter(Boolean).join(" · ");
    };
    const entries = groups.flatMap(({ group, type, catalog: catalogKey }) =>
      (catalog.profiles[group] || []).filter(isVector).map((item) => ({
        key: `${group}:${item.id}`,
        group,
        type,
        catalogKey,
        item,
        name: item.name || item.nome,
        meta: describe(group, item),
        search: normalize([
          item.name, item.nome, item.sigla, item.regiao, item.period, item.lifespan,
          item.category, item.detail, item.role, item.areaLabel
        ].filter(Boolean).join(" ")),
        score: matchScore(profile, item.axes)
      })));
    // Resultado de outra pessoa, vindo de um link compartilhado (?comparar=).
    const createFriendEntry = (values, givenName = "") => {
      const total = entries.filter((entry) => entry.group === "friend").length;
      const name = givenName || (total ? `Resultado do link ${total + 1}` : "Resultado do link");
      return {
        key: `friend:${encodeProfile(values)}`,
        group: "friend",
        type: "Resultado compartilhado",
        catalogKey: null,
        item: { id: "friend", name, axes: values },
        name,
        meta: "Perfil de quem enviou o link",
        search: normalize("resultado link amigo compartilhado"),
        score: matchScore(profile, values)
      };
    };
    const friendEntry = friendProfile ? createFriendEntry(friendProfile) : null;
    if (friendEntry) entries.unshift(friendEntry);
    const topSuggestions = groups.flatMap(({ group }) => entries
      .filter((entry) => entry.group === group)
      .sort((first, second) => second.score - first.score)
      .slice(0, 2))
      .sort((first, second) => second.score - first.score);
    const selected = [];
    const selectedKeys = () => new Set(selected.map((entry) => entry.key));
    const seriesColor = (index) => index === 0 ? "var(--compare-a)" : "var(--compare-b)";
    const youEntry = {
      key: "you",
      type: "Você",
      name: "Seu perfil",
      meta: "Resultado deste teste",
      item: { axes: profile }
    };

    const profiles = document.createElement("div");
    profiles.className = "quiz-compare-profiles";

    // Personalidade, país ou ideologia do catálogo.
    const search = createField({
      id: "compare-search",
      label: "Personalidade, país ou ideologia",
      icon: "fa-magnifying-glass",
      type: "search",
      placeholder: "Ex.: Getúlio Vargas"
    });
    const input = search.control;
    const searchShell = search.wrapper;
    searchShell.className = "quiz-compare-search";
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-controls", "compare-options");
    input.setAttribute("aria-autocomplete", "list");
    const listbox = document.createElement("ul");
    listbox.className = "quiz-compare-options";
    listbox.id = "compare-options";
    listbox.setAttribute("role", "listbox");
    listbox.setAttribute("aria-label", "Perfis para comparar");
    listbox.hidden = true;
    search.field.append(listbox);
    const { form: searchForm, submit: searchSubmit } = createForm("Visualizar");
    searchForm.append(searchShell, searchSubmit);
    let pending = null;
    const setPending = (entry) => {
      pending = entry;
      searchSubmit.disabled = !entry;
    };
    searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (pending) choose(pending);
    });

    const limitNote = document.createElement("p");
    limitNote.className = "quiz-compare-limit";
    limitNote.hidden = true;
    limitNote.textContent = "Você já comparou com dois perfis. Remova um para escolher outro.";
    const status = document.createElement("p");
    status.className = "sr-only";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    // Outra pessoa: cola-se o link do resultado dela.
    const friendName = createField({ id: "compare-name", label: "Nome", icon: "fa-user", placeholder: "Ex.: João" });
    friendName.control.maxLength = 40;
    const friendLink = createField({ id: "compare-link", label: "Link do resultado", icon: "fa-link", type: "url", placeholder: "Cole o link aqui" });
    const linkInput = friendLink.control;
    linkInput.setAttribute("aria-describedby", "compare-link-error");
    const linkError = document.createElement("p");
    linkError.className = "quiz-compare-link-error";
    linkError.id = "compare-link-error";
    linkError.setAttribute("role", "alert");
    linkError.hidden = true;
    const { form: linkForm, submit: linkSubmit } = createForm("Comparar");
    const showLinkError = (message) => {
      linkError.textContent = message;
      linkError.hidden = !message;
      linkInput.setAttribute("aria-invalid", String(Boolean(message)));
    };
    if (navigator.clipboard?.readText) {
      const paste = document.createElement("button");
      paste.type = "button";
      paste.className = "quiz-compare-paste";
      paste.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg> Colar';
      paste.addEventListener("click", async () => {
        try {
          linkInput.value = (await navigator.clipboard.readText()).trim();
          showLinkError("");
        } catch {
          showLinkError("O navegador não deixou ler a área de transferência. Cole o link no campo.");
        }
        linkInput.focus();
      });
      friendLink.field.classList.add("has-paste");
      friendLink.field.append(paste);
    }
    linkForm.append(friendName.wrapper, friendLink.wrapper, linkError, linkSubmit);
    linkInput.addEventListener("input", () => showLinkError(""));
    linkForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const values = profileFromLink(linkInput.value);
      const encoded = values && encodeProfile(values);
      const known = entries.find((entry) => entry.key === `friend:${encoded}`);
      const givenName = friendName.control.value.trim();
      let message = "";
      if (!linkInput.value.trim()) message = "Cole o link do resultado da outra pessoa.";
      else if (!values) message = "Este link não é de um resultado do teste. Copie o endereço completo da página de resultado.";
      else if (encoded === encodeProfile(profile)) message = "Este é o link deste mesmo resultado. Cole o de outra pessoa.";
      else if (known && selectedKeys().has(known.key)) message = "Este resultado já está na comparação.";
      showLinkError(message);
      if (message) {
        linkInput.focus();
        return;
      }
      if (known) entries.splice(entries.indexOf(known), 1);
      const entry = createFriendEntry(values, givenName);
      entries.unshift(entry);
      friendName.control.value = "";
      linkInput.value = "";
      choose(entry);
    });

    const result = document.createElement("div");
    result.className = "quiz-compare-result";

    const avatarFor = (entry, small = false) => {
      const holder = document.createElement("span");
      holder.className = `quiz-compare-avatar${small ? " is-small" : ""}`;
      if (entry.group === "friend") {
        const friendIcon = document.createElement("i");
        friendIcon.className = "fas fa-user-group";
        friendIcon.setAttribute("aria-hidden", "true");
        holder.append(friendIcon);
        return holder;
      }
      if (entry.key === "you") {
        const crown = document.createElement("i");
        crown.className = "fas fa-crown";
        crown.setAttribute("aria-hidden", "true");
        holder.append(crown);
        return holder;
      }
      const item = entry.item;
      const isCountry = entry.group === "countries";
      const isIdeology = entry.group === "ideologies";
      if (isIdeology) {
        const family = familyById.get(item.familia);
        if (family?.cor) holder.style.setProperty("--compare-avatar", family.cor);
      }
      const fallback = document.createElement("span");
      fallback.className = "quiz-compare-avatar-fallback";
      fallback.textContent = isCountry ? (item.sigla || initials(entry.name)) : initials(entry.name);
      fallback.setAttribute("aria-hidden", "true");
      const imagePath = entry.group === "figures" && isUnverifiedImage(item) ? "" : item.imagePath;
      if (imagePath) {
        const image = document.createElement("img");
        image.src = resolveMediaPath(imagePath);
        image.alt = isCountry ? `Bandeira de ${entry.name}` : `Retrato de ${entry.name}`;
        image.loading = "lazy";
        image.decoding = "async";
        if (isCountry) holder.classList.add("is-flag");
        image.addEventListener("error", () => image.replaceWith(fallback), { once: true });
        holder.append(image);
      } else {
        holder.append(fallback);
      }
      return holder;
    };

    const createProfileCard = (entry, index, removable) => {
      const card = document.createElement("article");
      card.className = "quiz-compare-profile";
      if (!removable) card.classList.add("is-you");
      card.style.setProperty("--compare-color", removable ? seriesColor(index) : "var(--primary)");
      const main = document.createElement("div");
      main.className = "quiz-compare-profile-main";
      main.append(avatarFor(entry));
      const text = document.createElement("div");
      text.className = "quiz-compare-profile-text";
      const type = document.createElement("span");
      type.className = "quiz-compare-type";
      type.textContent = entry.type;
      const name = document.createElement("strong");
      name.className = "quiz-compare-name";
      name.textContent = entry.name;
      text.append(type, name);
      if (entry.meta) {
        const meta = document.createElement("span");
        meta.className = "quiz-compare-meta";
        meta.textContent = entry.meta;
        text.append(meta);
      }
      main.append(text);
      const foot = document.createElement("div");
      foot.className = "quiz-compare-profile-foot";
      if (removable) {
        const score = document.createElement("span");
        score.className = "quiz-compare-score";
        const strong = document.createElement("strong");
        strong.textContent = formatPercent(entry.score);
        score.append(strong, document.createTextNode(" de compatibilidade"));
        foot.append(score);
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "quiz-compare-remove";
        remove.setAttribute("aria-label", `Remover ${entry.name} da comparação`);
        remove.title = "Remover";
        const cross = document.createElement("span");
        cross.setAttribute("aria-hidden", "true");
        cross.textContent = "×";
        remove.append(cross);
        remove.addEventListener("click", () => removeEntry(entry.key));
        card.append(remove);
      } else {
        const note = document.createElement("span");
        note.className = "quiz-compare-score is-you";
        note.textContent = "Seu resultado";
        foot.append(note);
      }
      card.append(main, foot);
      return card;
    };

    let activeIndex = -1;
    let optionButtons = [];

    const closeSuggestions = () => {
      listbox.hidden = true;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      activeIndex = -1;
      optionButtons.forEach((button) => button.classList.remove("is-active"));
    };

    const setActive = (index) => {
      if (!optionButtons.length) return;
      activeIndex = (index + optionButtons.length) % optionButtons.length;
      optionButtons.forEach((button, buttonIndex) => {
        button.classList.toggle("is-active", buttonIndex === activeIndex);
        button.setAttribute("aria-selected", String(buttonIndex === activeIndex));
      });
      const active = optionButtons[activeIndex];
      input.setAttribute("aria-activedescendant", active.id);
      active.scrollIntoView({ block: "nearest" });
    };

    const choose = (entry) => {
      if (!entry || selected.length >= limit || selectedKeys().has(entry.key)) return;
      selected.push(entry);
      status.textContent = `${entry.name} adicionado à comparação.`;
      input.value = "";
      setPending(null);
      closeSuggestions();
      render();
      boardTitle.focus({ preventScroll: true });
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      board.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    };

    const removeEntry = (key) => {
      const index = selected.findIndex((entry) => entry.key === key);
      if (index < 0) return;
      const [removed] = selected.splice(index, 1);
      status.textContent = `${removed.name} removido da comparação.`;
      render();
      // O foco não pode abrir a lista de sugestões por cima do que restou.
      (selected.length ? boardTitle : input).focus({ preventScroll: selected.length > 0 });
      closeSuggestions();
    };

    const findEntries = (query) => {
      const normalized = normalize(query);
      const available = entries.filter((entry) => !selectedKeys().has(entry.key));
      if (!normalized) {
        return topSuggestions.filter((entry) => !selectedKeys().has(entry.key));
      }
      const tokens = normalized.split(/\s+/).filter(Boolean);
      return available
        .map((entry) => {
          const name = normalize(entry.name);
          const haystack = `${name} ${entry.search}`;
          if (!tokens.every((token) => haystack.includes(token))) return null;
          let rank = 3;
          if (name === normalized) rank = 0;
          else if (name.startsWith(normalized)) rank = 1;
          else if (tokens.every((token) => name.includes(token))) rank = 2;
          return { entry, rank, length: name.length };
        })
        .filter(Boolean)
        .sort((first, second) => first.rank - second.rank ||
          first.length - second.length ||
          first.entry.name.localeCompare(second.entry.name, "pt-BR"))
        .slice(0, 8)
        .map(({ entry }) => entry);
    };

    const createOption = (entry, index) => {
      const item = document.createElement("li");
      item.setAttribute("role", "presentation");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "quiz-compare-option";
      button.id = `compare-option-${index}`;
      button.setAttribute("role", "option");
      button.setAttribute("aria-selected", "false");
      button.tabIndex = -1;
      button.append(avatarFor(entry, true));
      const text = document.createElement("span");
      text.className = "quiz-compare-option-text";
      const name = document.createElement("span");
      name.className = "quiz-compare-option-name";
      name.textContent = entry.name;
      const meta = document.createElement("span");
      meta.className = "quiz-compare-option-meta";
      meta.textContent = entry.meta || entry.type;
      text.append(name, meta);
      const type = document.createElement("span");
      type.className = "quiz-compare-option-type";
      type.textContent = entry.type;
      button.append(text, type);
      button.addEventListener("mousedown", (event) => event.preventDefault());
      button.addEventListener("click", () => {
        input.value = entry.name;
        setPending(entry);
        closeSuggestions();
        searchSubmit.focus();
      });
      item.append(button);
      return item;
    };

    const renderSuggestions = () => {
      if (selected.length >= limit) {
        closeSuggestions();
        return;
      }
      const query = input.value;
      const matches = findEntries(query);
      optionButtons = [];
      listbox.replaceChildren();
      if (!matches.length) {
        if (query.trim()) {
          const noResults = document.createElement("li");
          noResults.className = "quiz-compare-no-results";
          noResults.setAttribute("role", "presentation");
          noResults.textContent = "Nenhum perfil encontrado.";
          listbox.append(noResults);
          listbox.hidden = false;
          input.setAttribute("aria-expanded", "true");
          input.removeAttribute("aria-activedescendant");
          activeIndex = -1;
        } else {
          closeSuggestions();
        }
        return;
      }
      if (!query.trim()) {
        const groupLabel = document.createElement("li");
        groupLabel.className = "quiz-compare-option-group";
        groupLabel.setAttribute("role", "presentation");
        groupLabel.textContent = "Próximos de você";
        listbox.append(groupLabel);
      }
      matches.forEach((entry, index) => {
        const option = createOption(entry, index);
        optionButtons.push(option.querySelector("button"));
        listbox.append(option);
      });
      listbox.hidden = false;
      input.setAttribute("aria-expanded", "true");
      activeIndex = -1;
      input.removeAttribute("aria-activedescendant");
    };

    const createValueChip = (name, value, color) => {
      const chip = document.createElement("span");
      chip.className = "quiz-compare-value";
      chip.style.setProperty("--marker", color);
      const dot = document.createElement("i");
      dot.setAttribute("aria-hidden", "true");
      const text = document.createElement("span");
      text.append(document.createTextNode(`${name} `));
      const strong = document.createElement("strong");
      strong.textContent = formatPercent(value);
      text.append(strong);
      chip.append(dot, text);
      return chip;
    };

    const createReadoutCard = ({ kicker, heading, text, href, values, className }) => {
      const card = document.createElement("article");
      card.className = `quiz-compare-readout-card${className ? ` ${className}` : ""}`;
      const label = document.createElement("span");
      label.className = "quiz-compare-kicker";
      label.textContent = kicker;
      const titleNode = document.createElement("h4");
      if (href) {
        const link = document.createElement("a");
        link.href = href;
        link.textContent = heading;
        titleNode.append(link);
      } else {
        titleNode.textContent = heading;
      }
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      card.append(label, titleNode, paragraph);
      if (values?.length) {
        const valueList = document.createElement("div");
        valueList.className = "quiz-compare-readout-values";
        values.forEach(({ name, value, color }) => valueList.append(createValueChip(name, value, color)));
        card.append(valueList);
      }
      return card;
    };

    const findCommonIdeology = () => {
      const vectors = [profile, ...selected.map((entry) => entry.item.axes)];
      let best = null;
      (catalog.profiles.ideologies || []).filter(isVector).forEach((item) => {
        const score = vectors.reduce((sum, vector) => sum + matchScore(vector, item.axes), 0) / vectors.length;
        if (!best || score > best.score) best = { item, score: Math.round(score * 10) / 10 };
      });
      return best;
    };

    const comparedProfiles = () => selected.map(({ item, group, name }) => ({ item, group, name }));

    const createComparisonAxis = (stat) => createAxisRow(
      stat.axis,
      comparisonPoints(profile, stat.index, comparedProfiles()),
      { note: `${formatPoints(stat.average)} ${selected.length === 1 ? "de diferença" : "em média"}` }
    );

    const renderResult = () => {
      const stats = catalog.axes.map((axis, index) => {
        const differences = selected.map((entry) => Math.abs(profile[index] - entry.item.axes[index]));
        return {
          axis,
          index,
          average: differences.reduce((sum, value) => sum + value, 0) / differences.length,
          opposite: selected.some((entry) => (profile[index] - 50) * (entry.item.axes[index] - 50) < 0)
        };
      });
      const agreement = stats.reduce((best, stat) => stat.average < best.average ? stat : best);
      const divergence = stats.reduce((best, stat) => stat.average > best.average ? stat : best);
      const opposite = stats.filter((stat) => stat.opposite);
      const common = findCommonIdeology();
      const names = selected.map((entry) => entry.name);
      const subject = names.length === 1 ? `Você e ${names[0]}` : `Você, ${names[0]} e ${names[1]}`;
      const cardValues = (stat) => [
        { name: "Você", value: profile[stat.index], color: "var(--primary)" },
        ...selected.map((entry, index) => ({
          name: entry.name,
          value: entry.item.axes[stat.index],
          color: seriesColor(index)
        }))
      ];

      const readoutTitle = document.createElement("h3");
      readoutTitle.className = "quiz-compare-subtitle";
      readoutTitle.textContent = "O que os distingue";
      const readout = document.createElement("div");
      readout.className = "quiz-compare-readout";
      if (common) {
        readout.append(createReadoutCard({
          kicker: "Ideologia em comum",
          heading: common.item.name,
          text: `${common.item.category || common.item.detail || "Corrente política"} · ${formatPercent(common.score)} de compatibilidade média ${selected.length === 1 ? "entre vocês" : "entre os três perfis"}.`,
          href: `/catalogo-politico?catalogo=ideologias#${encodeURIComponent(common.item.id)}`,
          className: "is-common"
        }));
      }
      readout.append(
        createReadoutCard({
          kicker: "Onde mais concordam",
          heading: agreement.axis.name,
          text: `${subject} ficam a ${formatPoints(agreement.average)} ${selected.length === 1 ? "um do outro" : "em média"} neste eixo.`,
          values: cardValues(agreement)
        }),
        createReadoutCard({
          kicker: "Onde mais divergem",
          heading: divergence.axis.name,
          text: `${subject} ficam a ${formatPoints(divergence.average)} ${selected.length === 1 ? "um do outro" : "em média"} neste eixo.`,
          values: cardValues(divergence)
        })
      );

      const oppositeNote = document.createElement("p");
      oppositeNote.className = "quiz-compare-opposite";
      if (!opposite.length) {
        oppositeNote.textContent = "Nenhum eixo coloca vocês em lados opostos.";
      } else {
        const axisNames = opposite.slice(0, 4).map((stat) => stat.axis.name);
        const more = opposite.length > 4 ? ` e mais ${opposite.length - 4}` : "";
        oppositeNote.textContent = selected.length === 1
          ? `Lados opostos em ${opposite.length} de ${catalog.axes.length} eixos: ${axisNames.join(", ")}${more}.`
          : `Em ${opposite.length} dos ${catalog.axes.length} eixos, ao menos um dos perfis fica do lado oposto ao seu: ${axisNames.join(", ")}${more}.`;
      }

      const axesHeader = document.createElement("div");
      axesHeader.className = "quiz-compare-subhead";
      const axesTitle = document.createElement("h3");
      axesTitle.className = "quiz-compare-subtitle";
      axesTitle.textContent = "Os 12 eixos";
      const legend = createAxisLegend(comparisonPoints(profile, 0, comparedProfiles()), "quiz-compare-legend");
      axesHeader.append(axesTitle, legend);

      const axes = document.createElement("div");
      axes.className = "axis-rows";
      axes.append(...stats.map(createComparisonAxis));
      const method = document.createElement("p");
      method.className = "quiz-compare-method";
      method.textContent = "A compatibilidade usa a mesma fórmula das seções de afinidade. A distância em pontos compara as posições no eixo; a barra segue a convenção visual desta página.";

      result.replaceChildren(readoutTitle, readout, oppositeNote, axesHeader, axes, method);
    };

    const render = () => {
      profiles.replaceChildren(
        createProfileCard(youEntry, 0, false),
        ...selected.map((entry, index) => createProfileCard(entry, index, true))
      );
      const full = selected.length >= limit;
      [input, ...linkForm.elements].forEach((control) => { control.disabled = full; });
      limitNote.hidden = !full;
      board.hidden = selected.length === 0;
      if (selected.length) renderResult();
      else result.replaceChildren();
      if (full) closeSuggestions();
    };

    input.addEventListener("input", () => {
      setPending(null);
      renderSuggestions();
    });
    input.addEventListener("focus", renderSuggestions);
    input.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeSuggestions();
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (listbox.hidden) {
          renderSuggestions();
          if (!optionButtons.length) return;
          setActive(event.key === "ArrowDown" ? 0 : optionButtons.length - 1);
          return;
        }
        if (!optionButtons.length) return;
        if (event.key === "ArrowDown") setActive(activeIndex < 0 ? 0 : activeIndex + 1);
        else setActive(activeIndex < 0 ? optionButtons.length - 1 : activeIndex - 1);
        return;
      }
      if (event.key === "Enter" && !listbox.hidden && optionButtons.length) {
        event.preventDefault();
        optionButtons[activeIndex >= 0 ? activeIndex : 0].click();
      }
    });
    document.addEventListener("pointerdown", (event) => {
      if (!searchShell.contains(event.target)) closeSuggestions();
    });
    document.addEventListener("focusin", (event) => {
      if (!searchShell.contains(event.target)) closeSuggestions();
    });

    const dots = ["is-you", "is-other"].map((name) => {
      const dot = document.createElement("span");
      dot.className = `quiz-compare-dot ${name}`;
      return dot;
    });
    const faces = entries
      .filter((entry) => entry.group === "figures" && entry.item.imagePath && !isUnverifiedImage(entry.item))
      .sort((first, second) => second.score - first.score)
      .slice(0, 2)
      .map((entry) => avatarFor(entry));
    const board = document.createElement("div");
    board.className = "quiz-panel quiz-compare-board";
    const boardTitle = document.createElement("h2");
    boardTitle.tabIndex = -1;
    boardTitle.textContent = "Lado a lado, nos 12 eixos";
    board.append(boardTitle, limitNote, profiles, result);
    section.append(
      createBox({
        id: "comparar-title",
        title: "Compare com outra pessoa",
        text: "Cole o link do resultado de outra pessoa e veja, eixo por eixo, onde vocês se aproximam ou se afastam.",
        marks: dots,
        form: linkForm
      }),
      createBox({
        id: "comparar-catalogo-title",
        title: "Análise comparativa",
        text: "Escolha uma personalidade, um país ou uma ideologia e veja, eixo por eixo, onde você se aproxima ou se afasta.",
        marks: faces,
        form: searchForm
      }),
      board,
      status
    );
    setPending(null);
    if (friendEntry) selected.push(friendEntry);
    render();
    return section;
  };

  const CARD_SERIF = "'Space Grotesk', Arial, sans-serif";
  const CARD_SANS = "'IBM Plex Sans', 'Segoe UI', Arial, sans-serif";
  const CARD_SANS_MEASURE = "'IBM Plex Sans', 'Segoe UI', Arial, sans-serif";
  const CARD_TEXT = "#101010";

  const cardNode = (name, attributes = {}) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", name);
    Object.entries(attributes).forEach(([key, value]) => {
      if (value !== undefined && value !== null) node.setAttribute(key, String(value));
    });
    return node;
  };

  const cardText = (parent, text, options) => {
    const { x, y, size = 14, fill = CARD_TEXT, weight = 400, family = CARD_SANS, anchor = "start", letterSpacing = 0, opacity = 1 } = options;
    const node = cardNode("text", {
      x,
      y,
      "font-family": family,
      "font-size": size,
      "font-weight": weight,
      fill,
      "text-anchor": anchor,
      "letter-spacing": letterSpacing,
      opacity
    });
    node.textContent = String(text);
    parent.append(node);
    return node;
  };

  const cardRect = (parent, options) => {
    const { x, y, width, height, rx = 0, fill = "none", fillOpacity = 1, stroke = "none", strokeOpacity = 1, strokeWidth = 1, clipPath } = options;
    const node = cardNode("rect", {
      x,
      y,
      width,
      height,
      rx,
      fill,
      "fill-opacity": fillOpacity,
      stroke,
      "stroke-opacity": strokeOpacity,
      "stroke-width": strokeWidth
    });
    if (clipPath) node.setAttribute("clip-path", `url(#${clipPath})`);
    parent.append(node);
    return node;
  };

  const cardLine = (parent, x1, y1, x2, y2, options = {}) => {
    const { stroke = CARD_TEXT, strokeOpacity = 0.14, strokeWidth = 1 } = options;
    const node = cardNode("line", { x1, y1, x2, y2, stroke, "stroke-opacity": strokeOpacity, "stroke-width": strokeWidth });
    parent.append(node);
    return node;
  };

  const cardCircle = (parent, options) => {
    const { cx, cy, r, fill = "none", fillOpacity = 1, stroke = "none", strokeOpacity = 1, strokeWidth = 1 } = options;
    const node = cardNode("circle", { cx, cy, r, fill, "fill-opacity": fillOpacity, stroke, "stroke-opacity": strokeOpacity, "stroke-width": strokeWidth });
    parent.append(node);
    return node;
  };

  let cardMeasureContext;
  const cardMeasure = (text, font) => {
    if (!cardMeasureContext) cardMeasureContext = document.createElement("canvas").getContext("2d");
    if (!cardMeasureContext) return String(text).length * 8;
    cardMeasureContext.font = font;
    return cardMeasureContext.measureText(String(text)).width;
  };

  const cardSansMeasure = (size, weight = 400) => `${weight} ${size}px ${CARD_SANS_MEASURE}`;

  const cardWrap = (text, maxWidth, font, maxLines = 2) => {
    const words = String(text).trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [""];
    const lines = [];
    let current = "";
    words.forEach((word) => {
      const candidate = current ? `${current} ${word}` : word;
      if (current && cardMeasure(candidate, font) > maxWidth) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    });
    if (current) lines.push(current);
    if (lines.length <= maxLines) return lines;
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length > 1 && cardMeasure(`${last}…`, font) > maxWidth) last = last.slice(0, -1).trimEnd();
    kept[maxLines - 1] = `${last}…`;
    return kept;
  };

  const cardTruncate = (text, maxWidth, font) => {
    const value = String(text);
    if (cardMeasure(value, font) <= maxWidth) return value;
    let result = value;
    while (result.length > 1 && cardMeasure(`${result}…`, font) > maxWidth) result = result.slice(0, -1);
    return `${result.trimEnd()}…`;
  };

  const cardInitials = (name) => String(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const cardParseHex = (value) => {
    const match = /^#([0-9a-f]{6})$/i.exec(value || "");
    return match ? parseInt(match[1], 16) : null;
  };

  const cardBlend = (value, target, amount = 0.5) => {
    const first = cardParseHex(value);
    const second = cardParseHex(target);
    if (first === null || second === null) return value || "#6B7F78";
    const channels = [16, 8, 0].map((shift) => {
      const a = (first >> shift) & 255;
      const b = (second >> shift) & 255;
      return Math.round(a * (1 - amount) + b * amount).toString(16).padStart(2, "0");
    });
    return `#${channels.join("")}`;
  };

  // Períodos da linha do tempo, com os marcos políticos de cada um.
  const HISTORY_ERAS = [
    { until: 476, name: "Antiguidade", range: "até 476", text: "As primeiras cidades, leis e formas de governo.", events: [["509 a.C.", "República Romana"], ["508 a.C.", "Democracia ateniense"], ["27 a.C.", "Império Romano"], ["476", "Queda de Roma no Ocidente"]] },
    { until: 1453, name: "Idade Média", range: "476 a 1453", text: "Feudalismo, reinos, impérios e o poder das religiões.", events: [["622", "Hégira e expansão do islã"], ["800", "Coroação de Carlos Magno"], ["1215", "Magna Carta"], ["1453", "Queda de Constantinopla"]] },
    { until: 1789, name: "Idade Moderna", range: "1453 a 1789", text: "Renascimento, navegações, absolutismo e Iluminismo.", events: [["1492", "Colombo chega à América"], ["1517", "Reforma Protestante"], ["1648", "Paz de Vestfália"], ["1776", "Independência dos Estados Unidos"]] },
    { until: 1914, name: "Era das revoluções", range: "1789 a 1914", text: "Revoluções, indústria e o nascimento das ideologias modernas.", events: [["1789", "Revolução Francesa"], ["1822", "Independência do Brasil"], ["1848", "Manifesto Comunista"], ["1888", "Abolição da escravidão no Brasil"]] },
    { until: 1945, name: "Guerras mundiais", range: "1914 a 1945", text: "O colapso dos impérios, a revolução e os regimes totalitários.", events: [["1914", "Primeira Guerra Mundial"], ["1917", "Revolução Russa"], ["1929", "Quebra da Bolsa de Nova York"], ["1945", "Fim da Segunda Guerra"]] },
    { until: 1991, name: "Guerra Fria", range: "1945 a 1991", text: "Capitalismo e socialismo disputam o mundo.", events: [["1948", "Declaração dos Direitos Humanos"], ["1964", "Golpe militar no Brasil"], ["1988", "Constituição brasileira"], ["1989", "Queda do Muro de Berlim"]] },
    { until: Infinity, name: "Mundo contemporâneo", range: "1991 até hoje", text: "Globalização, internet e novas polarizações.", events: [["1991", "Fim da União Soviética"], ["2001", "Atentados de 11 de Setembro"], ["2008", "Crise financeira global"], ["2020", "Pandemia de covid-19"]] }
  ];

  // Ano em que a pessoa estava em atividade (por volta dos 45 anos), a partir de
  // períodos como "1818–1883", "106–43 a.C.", "63 a.C.–14 d.C." ou "1977–".
  const activeYear = (item) => {
    const parts = String(item.lifespan || item.periodo || "").split(/[–—-]/);
    const beforeChrist = (part) => /a\.\s?C/i.test(part || "");
    const year = (part, negative) => {
      const digits = /\d+/.exec(part || "");
      return digits ? Number(digits[0]) * (negative ? -1 : 1) : null;
    };
    const birth = year(parts[0], beforeChrist(parts[0]) || (beforeChrist(parts[1]) && !/d\.\s?C/i.test(parts[0])));
    const death = year(parts[1], beforeChrist(parts[1]));
    if (birth === null) return death;
    return Math.min(birth + 45, death ?? new Date().getFullYear());
  };

  // Linha do tempo histórica: cada período traz os marcos e a personalidade mais próxima.
  const createTimeline = (profile) => {
    const closestByEra = new Map();
    rankedProfiles(profile, "figures").forEach((entry) => {
      const year = activeYear(entry.item);
      if (year === null) return;
      const era = HISTORY_ERAS.find(({ until }) => year < until);
      if (!closestByEra.has(era)) closestByEra.set(era, entry);
    });
    const best = Math.max(...[...closestByEra.values()].map(({ score }) => score));
    const timeline = document.createElement("ol");
    timeline.className = "quiz-timeline";
    HISTORY_ERAS.forEach((era) => {
      const row = document.createElement("li");
      const range = document.createElement("span");
      range.className = "quiz-timeline-range";
      range.textContent = era.range;
      const name = document.createElement("h4");
      name.textContent = era.name;
      const text = document.createElement("p");
      text.textContent = era.text;
      const events = document.createElement("ul");
      events.className = "quiz-timeline-events";
      era.events.forEach(([year, label]) => {
        const event = document.createElement("li");
        const time = document.createElement("b");
        time.textContent = year;
        event.append(time, document.createTextNode(label));
        events.append(event);
      });
      row.append(range, name, text, events);
      const closest = closestByEra.get(era);
      if (closest) {
        const { item, score } = closest;
        if (score === best) row.classList.add("is-closest");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "quiz-dimension quiz-timeline-figure";
        button.setAttribute("aria-haspopup", "dialog");
        const cover = profileCover(item, "figures") || document.createElement("div");
        if (!cover.childNodes.length) {
          cover.className = "quiz-profile-cover is-empty";
          cover.textContent = cardInitials(item.name);
        }
        const label = document.createElement("small");
        label.textContent = score === best ? "O mais próximo de você em toda a história" : "Mais próximo de você";
        const person = document.createElement("strong");
        person.textContent = item.name;
        const value = document.createElement("b");
        value.textContent = formatPercent(score);
        button.append(cover, label, person, value);
        button.addEventListener("click", () => openProfileDetails(item, "figures"));
        row.append(button);
      }
      timeline.append(row);
    });
    return timeline;
  };

  // Quem pode ocupar cada cadeira: escolha editorial, pela atuação de cada pessoa.
  const CABINET = [
    { role: "Líder político", area: "Estadistas" },
    { role: "Vice-líder político", area: "Estadistas" },
    { role: "Economia", area: "Economia" },
    { role: "Justiça", ids: "montesquieu rui-barbosa james-madison br-ambedkar locke rawls cicero lysander-spooner sergio-moro alexandre-de-moraes john-adams schmitt nicolas-de-condorcet michael-sandel hobbes nozick platao confucio tomas-de-aquino martin-luther-king-jr mahatma-gandhi burke tiberio-graco alexander-hamilton juan-bautista-alberdi joseph-de-maistre ferdinand-lassalle karl-liebknecht sergio-mattarella justiniano-i" },
    { role: "Defesa", ids: "mannerheim belisario jozef-pilsudski dwight-eisenhower charles-de-gaulle winston-churchill george-washington giuseppe-garibaldi trotsky che-guevara nestor-makhno durruti simon-bolivar napoleao-bonaparte jan-iii-sobieski gustavo-ii-adolfo saladino alexandre-o-grande ernesto-geisel castelo-branco park-chung-hee gamal-abdel-nasser thomas-sankara zapata jose-gervasio-artigas michael-collins ernst-junger harry-truman golda-meir subcomandante-marcos volodymyr-zelensky oda-nobunaga genghis-khan" },
    { role: "Relações Exteriores", ids: "kissinger barao-do-rio-branco eleanor-roosevelt marco-rubio benjamin-franklin thomas-jefferson conde-de-cavour bismarck woodrow-wilson jawaharlal-nehru mikhail-gorbachev jose-bonifacio konrad-adenauer olof-palme james-monroe juan-manuel-santos nelson-mandela anders-fogh-rasmussen donald-tusk dalai-lama chanakya tito mark-rutte sun-yat-sen jimmy-carter amilcar-cabral victor-gao bertha-lutz" },
    { role: "Educação e Cultura", ids: "paulo-freire darcy-ribeiro malala-yousafzai djamila-ribeiro machado-de-assis sergio-buarque tolstoy gk-chesterton jrr-tolkien scruton russell-kirk jordan-peterson aristoteles platao confucio bertrand-russell voltaire immanuel-kant wollstonecraft arendt orwell carlos-drummond-de-andrade giovanni-gentile olavo-de-carvalho tomas-de-aquino gustavo-barroso oscar-niemeyer gramsci thoreau dostoievski bookchin michelangelo-buonarroti agostinho-de-hipona william-godwin mill ayn-rand hegel" },
    { role: "Trabalho e Direitos Sociais", ids: "getulio-vargas keir-hardie lula beveridge rosa-parks jeremy-corbyn rudolf-rocker papa-leao-xiii bernie-sanders robert-owen emmeline-pankhurst eduard-bernstein einar-gerhardsen per-albin-hansson tage-erlander sorel henry-ford andrew-carnegie benjamin-tucker james-connolly guilherme-boulos leonel-brizola leonardo-boff peter-maurin adriano-olivetti kazuo-inamori juan-peron franklin-roosevelt bezerra-de-menezes desmond-tutu marielle-franco barao-de-maua luis-carlos-prestes ramiro-ledesma-ramos proudhon" },
    { role: "Ciência e Tecnologia", ids: "einstein alan-turing nikola-tesla santos-dumont galileu-galilei isaac-newton robert-oppenheimer thomas-edison linus-torvalds charles-darwin leonardo-da-vinci elon-musk bill-gates sam-altman jensen-huang ray-kurzweil hal-finney satoshi-nakamoto vitalik-buterin phil-zimmermann howard-scott peter-thiel pythagoras rene-descartes srnicek james-lovelock hg-wells james-cook leon-kass" }
  ];

  // Uma pessoa por cadeira: a mais próxima do perfil entre as que servem ao cargo.
  const createCabinet = (profile) => {
    const ranked = rankedProfiles(profile, "figures");
    const used = new Set();
    const stage = document.createElement("div");
    stage.className = "quiz-cabinet";
    const table = document.createElement("div");
    table.className = "quiz-cabinet-table";
    table.setAttribute("aria-hidden", "true");
    const seats = document.createElement("ul");
    CABINET.forEach(({ role, area, ids }, index) => {
      const allowed = ids && new Set(ids.split(" "));
      const pick = ranked.find(({ item }) => !used.has(item.id) && (allowed ? allowed.has(item.id) : item.areaLabel === area));
      if (!pick) return;
      used.add(pick.item.id);
      const degrees = -90 + (index * 360) / CABINET.length;
      const place = (node) => {
        node.style.setProperty("--x", Math.cos((degrees * Math.PI) / 180).toFixed(4));
        node.style.setProperty("--y", Math.sin((degrees * Math.PI) / 180).toFixed(4));
        node.style.setProperty("--turn", `${degrees + 90}deg`);
      };
      const portrait = () => {
        const cover = profileCover(pick.item, "figures") || document.createElement("div");
        if (!cover.childNodes.length) cover.textContent = cardInitials(pick.item.name);
        cover.className = "quiz-cabinet-portrait";
        return cover;
      };
      const chair = document.createElement("span");
      chair.className = "quiz-cabinet-chair";
      place(chair);
      const guest = portrait();
      guest.classList.add("is-guest");
      place(guest);
      table.append(chair, guest);

      const seat = document.createElement("li");
      seat.className = index === 0 ? "is-top" : Math.cos((degrees * Math.PI) / 180) < 0 ? "is-left" : "is-right";
      place(seat);
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-haspopup", "dialog");
      button.addEventListener("click", () => openProfileDetails(pick.item, "figures"));
      const text = document.createElement("span");
      const name = document.createElement("strong");
      name.textContent = pick.item.name;
      const job = document.createElement("small");
      job.textContent = role;
      text.append(name, job);
      button.append(portrait(), text);
      seat.append(button);
      seats.append(seat);
    });
    stage.append(table, seats);
    return stage;
  };

  const createGovernmentSection = (profile) => {
    const axisEntry = (id) => {
      const index = catalog.axes.findIndex((axis) => axis.id === id);
      return index < 0 ? null : axisDistribution(index, profile[index]);
    };
    const lower = (text) => String(text || "").toLocaleLowerCase("pt-BR");
    const governmentEntries = {
      structure: axisEntry("estrutura"),
      representation: axisEntry("representacao"),
      power: axisEntry("poder"),
      economy: axisEntry("economia"),
      control: axisEntry("controle"),
      commerce: axisEntry("comercio"),
      immigration: axisEntry("imigracao"),
      moral: axisEntry("moral"),
      religion: axisEntry("religiao"),
      diplomacy: axisEntry("diplomacia"),
      intervention: axisEntry("intervencao"),
      technology: axisEntry("tecnologia")
    };
    const word = (entry, dictionary, fallback) => entry ? (dictionary[entry.pole] || lower(entry.pole)) : fallback;
    const structureWord = word(governmentEntries.structure, { Federal: "federal", Unitário: "unitário" }, "definido");
    const representationWord = word(governmentEntries.representation, { Democracia: "democrático", Autocracia: "com poder concentrado" }, "institucional");
    const powerWord = word(governmentEntries.power, { Segurança: "segurança", Liberdade: "liberdades individuais" }, "ordem e liberdade");
    const economyWord = word(governmentEntries.economy, { Público: "com forte presença pública", Privado: "de mercado" }, "mista");
    const controlWord = word(governmentEntries.control, { Planejamento: "planejada", "Livre mercado": "liberal" }, "regulada");
    const moralWord = word(governmentEntries.moral, { Progressista: "valores progressistas", Tradicionalista: "valores tradicionalistas" }, "valores em disputa");
    const religionWord = word(governmentEntries.religion, { Laico: "laicidade", Religioso: "presença religiosa" }, "laicidade");
    const commerceWord = word(governmentEntries.commerce, { Protecionismo: "protecionismo", Globalismo: "globalismo" }, "comércio aberto");
    const diplomacyWord = word(governmentEntries.diplomacy, { Militarista: "militarismo", Pacifista: "pacifismo" }, "diplomacia");
    const interventionWord = word(governmentEntries.intervention, { "Não intervencionista": "não intervenção", Nacionalista: "nacionalismo" }, "soberania");
    const immigrationWord = word(governmentEntries.immigration, { Multiculturalismo: "multiculturalismo", Assimilação: "assimilação" }, "integração");
    const technologyWord = word(governmentEntries.technology, { Tecnologia: "inovação tecnológica", Biologia: "limites naturais" }, "tecnologia");
    const sentence = (text) => `${text.charAt(0).toLocaleUpperCase("pt-BR")}${text.slice(1)}`;
    const govList = document.createElement("ul");
    govList.className = "quiz-government";
    [
      ["fa-landmark", "Estado", `${structureWord} e ${representationWord}`, `Prioriza ${powerWord}.`],
      ["fa-coins", "Economia", `${economyWord} e ${controlWord}`, `No comércio, pende para o ${commerceWord}.`],
      ["fa-heart", "Sociedade", moralWord, `Com ${religionWord}; na imigração, ${immigrationWord}.`],
      ["fa-earth-americas", "Mundo", `${diplomacyWord} e ${interventionWord}`, `Valoriza ${technologyWord}.`]
    ].forEach(([iconName, label, title, text]) => {
      const tile = document.createElement("li");
      const icon = document.createElement("span");
      icon.className = "quiz-value-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = `<i class="fas ${iconName}"></i>`;
      const area = document.createElement("small");
      area.textContent = label;
      const name = document.createElement("strong");
      name.textContent = sentence(title);
      const detail = document.createElement("p");
      detail.textContent = text;
      tile.append(icon, area, name, detail);
      govList.append(tile);
    });
    const govNote = document.createElement("p");
    govNote.className = "quiz-values-caption";
    govNote.textContent = "Síntese editorial dos seus 12 eixos; não é um programa de governo.";
    const section = document.createElement("section");
    section.className = "quiz-panel quiz-government-panel";
    section.id = "governo-ideal";
    section.setAttribute("aria-labelledby", "governo-ideal-title");
    section.append(createSectionHeading({
      title: "Seu governo ideal",
      lead: "Para cada cargo, a personalidade mais próxima de você entre as que atuaram na área.",
      id: "governo-ideal-title"
    }), createCabinet(profile), govList, govNote);
    return section;
  };

  const createAnalysisSection = (profile, closestIdeology) => {
    const closest = closestIdeology || rankedProfiles(profile, "ideologies")[0];
    const axisEntries = profile.map((value, index) => ({
      index,
      ...axisDistribution(index, value)
    }));
    const lower = (text) => String(text || "").toLocaleLowerCase("pt-BR");
    const moduleNode = ({ index, id, title, lead, body }) => {
      const module = document.createElement("section");
      module.className = "quiz-analysis-module";
      module.setAttribute("aria-labelledby", id);
      const head = document.createElement("header");
      head.className = "quiz-analysis-head";
      const number = document.createElement("span");
      number.className = "quiz-analysis-index";
      number.textContent = index;
      const text = document.createElement("div");
      const heading = document.createElement("h3");
      heading.id = id;
      heading.textContent = title;
      const description = document.createElement("p");
      description.textContent = lead;
      text.append(heading, description);
      head.append(number, text);
      module.append(head, body);
      return module;
    };
    const axesGrid = document.createElement("div");
    axesGrid.className = "axis-rows";
    axisEntries.forEach((entry) => {
      const balanced = Math.abs(entry.value - 50) < 2.5;
      const comparison = balanced
        ? "Você está no centro do eixo, sem puxar para nenhum polo."
        : entry.percentile >= 99.5
          ? `Nenhuma ideologia puxa tanto para ${lower(entry.pole)}.`
          : `Você está mais para ${lower(entry.pole)} do que ${Math.max(1, Math.round(entry.percentile))}% das ideologias.`;
      axesGrid.append(createAxisRow(entry.axis, [{ name: "Você", you: true, value: entry.value }], {
        text: [balanced ? "" : entry.value >= 50 ? entry.axis.aDesc : entry.axis.bDesc, comparison].filter(Boolean).join(" ")
      }));
    });

    const analysisAxisModule = moduleNode({
      index: "01",
      id: "analise-eixos-title",
      title: "Análise completa, eixo a eixo",
      lead: "Doze leituras curtas sobre o que cada eixo diz do seu perfil e como ele se compara às ideologias do catálogo.",
      body: axesGrid
    });

    const diffEntries = profile.map((value, index) => {
      const target = closest?.item.axes?.[index];
      if (!Number.isFinite(target)) return null;
      return { axis: catalog.axes[index], index, value, target, diff: value - target, abs: Math.abs(value - target) };
    }).filter(Boolean).sort((first, second) => second.abs - first.abs).slice(0, 3);
    const diffGrid = document.createElement("div");
    diffGrid.className = "axis-rows";
    diffEntries.forEach((entry) => {
      const diffPole = entry.diff > 0 ? entry.axis.a : entry.axis.b;
      diffGrid.append(createAxisRow(
        entry.axis,
        comparisonPoints(profile, entry.index, [{ item: closest.item, group: "ideologies" }]),
        {
          note: `${formatPoints(entry.abs)} de diferença`,
          text: entry.abs < 0.05
            ? `Você e ${closest.item.name} estão no mesmo ponto.`
            : `Você está mais para ${lower(diffPole)} do que ${closest.item.name}.`
        }
      ));
    });
    const diffModule = moduleNode({
      index: "02",
      id: "analise-discordancias-title",
      title: "Onde você mais discorda",
      lead: closest
        ? `As três maiores distâncias entre o seu perfil e ${closest.item.name}, a ideologia mais próxima.`
        : "As três maiores distâncias em relação ao centro do catálogo.",
      body: diffGrid
    });

    const timeline = createTimeline(profile);
    const timelineModule = moduleNode({
      index: "03",
      id: "analise-timeline-title",
      title: "Sua linha do tempo ideológica",
      lead: "Da Antiguidade aos dias de hoje: os marcos de cada período e quem mais se parece com você em cada um.",
      body: timeline
    });

    const places = [
      ...rankedProfiles(profile, "countries").map((entry) => ({ ...entry, group: "countries", type: "País" })),
      ...rankedProfiles(profile, "regimes").map((entry) => ({ ...entry, group: "regimes", type: "Regime e modelo" }))
    ].sort((first, second) => second.score - first.score).slice(0, 10);
    const placeList = document.createElement("ol");
    placeList.className = "quiz-analysis-places";
    places.forEach(({ item, score, group, type }, index) => {
      const row = document.createElement("li");
      const link = document.createElement("a");
      link.className = "quiz-analysis-place";
      link.href = catalogProfileUrl(group, item);
      link.setAttribute("aria-label", `Abrir detalhes de ${item.name}`);
      link.setAttribute("aria-haspopup", "dialog");
      link.addEventListener("click", (event) => {
        event.preventDefault();
        openProfileDetails(item, group);
      });
      const rank = document.createElement("span");
      rank.className = "quiz-analysis-place-rank";
      rank.textContent = String(index + 1).padStart(2, "0");
      const visual = document.createElement("span");
      visual.className = "quiz-analysis-place-visual";
      const fallback = document.createElement("span");
      fallback.className = "quiz-analysis-place-fallback";
      fallback.textContent = item.sigla || cardInitials(item.name);
      fallback.setAttribute("aria-hidden", "true");
      if (item.imagePath && !isUnverifiedImage(item)) {
        const image = document.createElement("img");
        image.src = resolveMediaPath(item.imagePath);
        image.alt = item.imageType === "flag" ? `Bandeira ou símbolo de ${item.name}` : `Símbolo de ${item.name}`;
        image.loading = "lazy";
        image.decoding = "async";
        image.addEventListener("error", () => image.replaceWith(fallback), { once: true });
        visual.append(image);
      } else {
        visual.append(fallback);
      }
      const info = document.createElement("span");
      info.className = "quiz-analysis-place-info";
      const name = document.createElement("strong");
      name.textContent = item.name;
      const meta = document.createElement("small");
      meta.textContent = `${type}${item.regiao ? ` · ${item.regiao}` : item.periodo ? ` · ${item.periodo}` : ""}`;
      info.append(name, meta);
      const scoreWrap = document.createElement("span");
      scoreWrap.className = "quiz-analysis-place-score";
      const scoreValue = document.createElement("strong");
      scoreValue.textContent = formatPercent(score);
      const bar = document.createElement("span");
      bar.className = "quiz-analysis-place-bar";
      const fill = document.createElement("i");
      fill.style.width = `${Math.max(0, Math.min(100, score))}%`;
      bar.append(fill);
      scoreWrap.append(scoreValue, bar);
      const go = document.createElement("i");
      go.className = "fas fa-arrow-right quiz-analysis-place-go";
      go.setAttribute("aria-hidden", "true");
      link.append(rank, visual, info, scoreWrap, go);
      row.append(link);
      placeList.append(row);
    });
    const placesModule = moduleNode({
      index: "04",
      id: "analise-lugares-title",
      title: "10 países ou regiões para viver",
      lead: "Os dez países e modelos históricos mais compatíveis com o seu resultado.",
      body: placeList
    });

    const section = document.createElement("section");
    section.className = "quiz-analysis";
    section.id = "analise-completa";
    section.setAttribute("aria-labelledby", "analise-completa-title");
    const heading = createSectionHeading({
      title: "Análise completa",
      lead: "Os 12 eixos em detalhe, as discordâncias com a ideologia mais próxima, a linha do tempo histórica e os dez lugares mais compatíveis.",
      id: "analise-completa-title"
    });
    const report = document.createElement("div");
    report.className = "quiz-analysis-report";
    report.append(
      analysisAxisModule,
      diffModule,
      timelineModule,
      placesModule
    );
    section.append(heading, report);
    return section;
  };

  const cardImageCache = new Map();
  const cardImageData = (path) => {
    if (!path) return Promise.resolve(null);
    if (!cardImageCache.has(path)) {
      // As imagens ficam no R2; /media/* as entrega pelo próprio domínio para
      // que o fetch possa ler os bytes (o R2 público não envia CORS).
      const sameOriginPath = typeof globalThis.mediaProxyUrl === "function" ? globalThis.mediaProxyUrl(path) : path;
      const request = fetch(sameOriginPath, { cache: "force-cache" })
        .then((response) => (response.ok ? response.blob() : null))
        .then((blob) => {
          if (!blob) return null;
          return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
          });
        })
        .catch(() => null);
      cardImageCache.set(path, request);
    }
    return cardImageCache.get(path);
  };

  const cardImageFor = (item) => {
    if (!item || !item.imagePath || isUnverifiedImage(item)) return Promise.resolve(null);
    return cardImageData(item.imagePath);
  };

  const cardImage = (parent, href, options) => {
    if (!href) return null;
    const { x, y, width, height, clipId, align = "xMidYMin" } = options;
    const node = cardNode("image", {
      x,
      y,
      width,
      height,
      href,
      preserveAspectRatio: `${align} slice`,
      "clip-path": `url(#${clipId})`
    });
    node.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", href);
    parent.append(node);
    return node;
  };

  const cardClipRect = (defs, id, x, y, width, height, rx = 0) => {
    const clip = cardNode("clipPath", { id });
    clip.append(cardNode("rect", { x, y, width, height, rx }));
    defs.append(clip);
  };

  const cardClipCircle = (defs, id, cx, cy, r) => {
    const clip = cardNode("clipPath", { id });
    clip.append(cardNode("circle", { cx, cy, r }));
    defs.append(clip);
  };

  // Cartão de resultado no formato de story (1080 × 1920): fundo grafite,
  // título grande, retrato da personalidade mais compatível ao lado dos 12
  // eixos e, embaixo, outras personalidades e países próximos.
  const CARD_DARK = {
    bg: "#474B53",
    bgDeep: "#3F434A",
    circle: "#5B5F67",
    panel: "#383B42",
    panelStroke: "#52565E",
    text: "#F2EFE8",
    muted: "#C7C4BC",
    track: "#5F636B",
    neutral: "#ECE9E2",
    gold: "#F4C61B"
  };

  // O centro mantém o cinza original; as outras regiões tingem o fundo com a cor da bússola.
  const cardPalette = (compass) => {
    if (!compass || compass.positionKey === "centro") return CARD_DARK;
    const base = compassHexToRgb(compass.markerColor);
    const shade = (target, amount) => compassRgb(compassMix(base, target, amount));
    const black = [0, 0, 0];
    const white = [255, 255, 255];
    return {
      ...CARD_DARK,
      bg: shade(black, 0.12),
      bgDeep: shade(black, 0.3),
      circle: shade(white, 0.09),
      panel: shade(black, 0.42),
      panelStroke: shade(white, 0.12),
      muted: shade(white, 0.8),
      track: shade(white, 0.24)
    };
  };

  // O cartão mostra percentuais inteiros, como num placar.
  const cardPercent = (value) => `${Math.round(Number(value) || 0)}%`;

  // Marca da King's Newsletter; devolve onde o texto começa.
  const cardBrand = (parent, C) => {
    // Coroa oficial (livro e pena) da js/brand-crown.js; a coroa de cinco pontas
    // antiga só aparece se o arquivo da marca não carregar.
    const brandCrown = globalThis.KingsCrown;
    let brandTextX = 116;
    if (brandCrown?.crown && brandCrown.book && brandCrown.quill) {
      // A coroa ocupa x 137–863 e y 250–751 no desenho original (escala 0,085).
      const crown = cardNode("g", { transform: "translate(52.4 54.8) scale(0.085)" });
      [brandCrown.crown, brandCrown.book, brandCrown.quill].forEach((d) => {
        crown.append(cardNode("path", { d, fill: C.gold, "fill-rule": "evenodd" }));
      });
      parent.append(crown);
      brandTextX = 142;
    } else {
      const crown = cardNode("g", { transform: "translate(64 78) scale(1.75)" });
      crown.append(cardNode("path", { d: "M2 17 L0 5 L7 9 L12 1 L17 9 L24 5 L22 17 Z", fill: C.gold }));
      crown.append(cardNode("rect", { x: 1, y: 19, width: 22, height: 3, rx: 1.5, fill: C.gold, "fill-opacity": 0.75 }));
      parent.append(crown);
    }
    cardText(parent, "KING'S", { x: brandTextX, y: 116, size: 46, weight: 700, family: CARD_SERIF, fill: C.text, letterSpacing: 0.5 });
    cardText(parent, "NEWSLETTER", { x: brandTextX + 2, y: 140, size: 13, weight: 600, fill: C.muted, letterSpacing: 6 });
    return brandTextX;
  };

  const buildProfileCard = (data) => {
    const { ideology, topFigure, otherFigures, countries, axes, images, iconSprite } = data;
    const C = cardPalette(data.compass);
    const width = 1080;
    const height = 1920;
    const pad = 64;
    const gap = 26;
    const contentWidth = width - pad * 2;
    const svg = cardNode("svg", {
      xmlns: "http://www.w3.org/2000/svg",
      "xmlns:xlink": "http://www.w3.org/1999/xlink",
      width,
      height,
      viewBox: `0 0 ${width} ${height}`
    });
    const title = cardNode("title");
    title.textContent = `Meu perfil político: ${ideology.item.name}`;
    const desc = cardNode("desc");
    desc.textContent = "Cartão de resultado do Teste Político de 12 Eixos da King's Newsletter.";
    svg.append(title, desc);
    const defs = cardNode("defs");
    svg.append(defs);

    // Fundo e círculo de destaque no canto superior direito.
    const backgroundGradient = cardNode("linearGradient", { id: "card-bg", x1: 0, y1: 0, x2: 0, y2: 1 });
    backgroundGradient.append(
      cardNode("stop", { offset: "0%", "stop-color": C.bg }),
      cardNode("stop", { offset: "100%", "stop-color": C.bgDeep })
    );
    defs.append(backgroundGradient);
    cardRect(svg, { x: 0, y: 0, width, height, fill: "url(#card-bg)" });
    cardCircle(svg, { cx: 1105, cy: -25, r: 425, fill: C.circle });

    // Cabeçalho: marca, fio e "MEU RESULTADO".
    const brandTextX = cardBrand(svg, C);
    cardLine(svg, brandTextX + 214, 108, 680, 108, { stroke: C.text, strokeOpacity: 0.28, strokeWidth: 2 });
    cardText(svg, "MEU RESULTADO", { x: width - pad, y: 118, size: 28, weight: 700, fill: C.muted, letterSpacing: 6, anchor: "end" });

    // Categoria e nome da ideologia.
    const category = String(data.compass?.sentenceLabel || ideology.item.category || "Perfil político").toUpperCase();
    cardText(svg, category, { x: pad, y: 234, size: 32, weight: 700, fill: C.muted, letterSpacing: 8 });
    let h1Size = 76;
    let h1Lines = cardWrap(ideology.item.name, contentWidth, cardSansMeasure(h1Size, 700), 2);
    if (h1Lines.length > 1) {
      h1Size = 64;
      h1Lines = cardWrap(ideology.item.name, contentWidth, cardSansMeasure(h1Size, 700), 2);
    }
    const h1LineHeight = h1Size + 8;
    const h1Y = 312;
    h1Lines.forEach((line, index) => {
      cardText(svg, line, { x: pad, y: h1Y + index * h1LineHeight, size: h1Size, weight: 700, fill: C.text, letterSpacing: -1 });
    });

    // A área de baixo é fixa; o bloco principal ocupa o espaço que sobra.
    const footerY = 1752;
    const bottomHeight = 428;
    const bottomY = footerY - 26 - bottomHeight;
    const mainY = h1Y + (h1Lines.length - 1) * h1LineHeight + 46;
    const mainBottom = bottomY - gap;
    const mainHeight = mainBottom - mainY;
    const portraitWidth = 390;
    const axesX = pad + portraitWidth + gap;
    const axesWidth = width - pad - axesX;

    // Retrato da personalidade mais compatível.
    cardClipRect(defs, "card-portrait", pad, mainY, portraitWidth, mainHeight, 32);
    cardRect(svg, { x: pad, y: mainY, width: portraitWidth, height: mainHeight, rx: 32, fill: C.panel });
    const portraitGroup = cardNode("g", { "clip-path": "url(#card-portrait)" });
    if (images.portrait) {
      cardImage(portraitGroup, images.portrait, { x: pad, y: mainY, width: portraitWidth, height: mainHeight, clipId: "card-portrait", align: "xMidYMin" });
    } else {
      cardText(portraitGroup, cardInitials(topFigure.item.name), { x: pad + portraitWidth / 2, y: mainY + mainHeight * 0.42, size: 150, weight: 700, fill: C.text, opacity: 0.1, anchor: "middle" });
    }
    const fade = cardNode("linearGradient", { id: "card-portrait-fade", x1: 0, y1: 0, x2: 0, y2: 1 });
    fade.append(
      cardNode("stop", { offset: "0%", "stop-color": C.panel, "stop-opacity": 0 }),
      cardNode("stop", { offset: "48%", "stop-color": C.panel, "stop-opacity": 0 }),
      cardNode("stop", { offset: "72%", "stop-color": C.panel, "stop-opacity": 0.82 }),
      cardNode("stop", { offset: "100%", "stop-color": C.panel, "stop-opacity": 0.98 })
    );
    defs.append(fade);
    cardRect(portraitGroup, { x: pad, y: mainY, width: portraitWidth, height: mainHeight, fill: "url(#card-portrait-fade)" });
    svg.append(portraitGroup);

    const textLeft = pad + 32;
    const textMaxWidth = portraitWidth - 64;
    const figureRole = topFigure.item.role || topFigure.item.detail || topFigure.item.areaLabel || "";
    let nameSize = 46;
    let nameLines = cardWrap(topFigure.item.name, textMaxWidth, cardSansMeasure(nameSize, 700), 2);
    if (nameLines.length > 1) {
      nameSize = 38;
      nameLines = cardWrap(topFigure.item.name, textMaxWidth, cardSansMeasure(nameSize, 700), 2);
    }
    const roleLines = figureRole ? cardWrap(figureRole, textMaxWidth, cardSansMeasure(28, 400), 2) : [];
    const nameLineHeight = nameSize + 6;
    const roleY = mainBottom - 44 - Math.max(0, roleLines.length - 1) * 40;
    const nameLastY = roleLines.length ? roleY - 48 : mainBottom - 44;
    const nameY = nameLastY - (nameLines.length - 1) * nameLineHeight;
    const labelY = nameY - nameSize - 22;
    const scoreY = labelY - 42;
    cardText(svg, cardPercent(topFigure.score), { x: textLeft, y: scoreY, size: 88, weight: 700, fill: C.text, letterSpacing: -2 });
    cardText(svg, "MAIS COMPATÍVEL", { x: textLeft, y: labelY, size: 24, weight: 700, fill: C.muted, letterSpacing: 5 });
    nameLines.forEach((line, index) => {
      cardText(svg, line, { x: textLeft, y: nameY + index * nameLineHeight, size: nameSize, weight: 700, fill: C.text });
    });
    roleLines.forEach((line, index) => {
      cardText(svg, line, { x: textLeft, y: roleY + index * 40, size: 28, weight: 400, fill: C.muted });
    });

    // Os 12 eixos.
    cardRect(svg, { x: axesX, y: mainY, width: axesWidth, height: mainHeight, rx: 32, fill: C.panel, stroke: C.panelStroke });
    cardText(svg, "SEUS 12 EIXOS", { x: axesX + 30, y: mainY + 58, size: 24, weight: 700, fill: C.muted, letterSpacing: 5 });
    const iconIds = new Set();
    const tileSize = 46;
    const tileX = axesX + 29;
    const labelX = tileX + tileSize + 14;
    const valueRight = axesX + axesWidth - 30;
    const barWidth = 76;
    const barX = valueRight - 86 - barWidth;
    const labelMax = barX - labelX - 12;
    const firstRow = mainY + 110;
    const rowSpacing = (mainHeight - 110 - 56) / Math.max(1, axes.length - 1);
    axes.forEach(({ axis, value }, index) => {
      const cy = firstRow + index * rowSpacing;
      const side = value >= 50 ? "a" : "b";
      const poleName = side === "a" ? axis.a : axis.b;
      const poleValue = value >= 50 ? value : 100 - value;
      const tied = Math.abs(value - 50) < 0.05;
      const rawColor = side === "a" ? axis.aColor : axis.bColor;
      const baseColor = cardParseHex(rawColor) === null ? "#6B7F78" : rawColor;
      const tileColor = tied ? C.neutral : baseColor;
      const iconColor = tied ? C.panel : "#FFFFFF";
      const valueColor = tied ? C.text : cardBlend(baseColor, "#FFFFFF", C === CARD_DARK ? 0.14 : 0.4);
      const tileY = cy - tileSize / 2;
      cardRect(svg, { x: tileX, y: tileY, width: tileSize, height: tileSize, rx: 11, fill: tileColor });
      const iconSide = side === "a" ? "l" : "r";
      const source = iconSprite ? iconSprite.querySelector(`#pi-${axis.id}-${iconSide}`) : null;
      if (source) {
        const iconId = `card-axis-${axis.id}-${iconSide}`;
        if (!iconIds.has(iconId)) {
          const clone = source.cloneNode(true);
          clone.id = iconId;
          defs.append(clone);
          iconIds.add(iconId);
        }
        const use = cardNode("use", { href: `#${iconId}`, x: tileX + 11, y: tileY + 11, width: 24, height: 24, fill: iconColor, color: iconColor });
        use.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", `#${iconId}`);
        svg.append(use);
      } else {
        cardText(svg, poleName.slice(0, 1).toUpperCase(), { x: tileX + tileSize / 2, y: cy + 8, size: 22, weight: 700, fill: iconColor, anchor: "middle" });
      }
      cardFitText(svg, poleName, labelMax, { x: labelX, y: cy + 10, size: 30, weight: 500, fill: C.text });
      cardRect(svg, { x: barX, y: cy - 3.5, width: barWidth, height: 7, rx: 3.5, fill: C.track });
      cardRect(svg, { x: barX, y: cy - 3.5, width: Math.max(4, (barWidth * poleValue) / 100), height: 7, rx: 3.5, fill: tied ? C.neutral : valueColor });
      cardText(svg, cardPercent(poleValue), { x: valueRight, y: cy + 11, size: 31, weight: 700, fill: valueColor, anchor: "end" });
    });

    // Painéis de baixo.
    const panelWidth = (contentWidth - gap) / 2;
    const leftX = pad;
    const rightX = pad + panelWidth + gap;

    cardRect(svg, { x: leftX, y: bottomY, width: panelWidth, height: bottomHeight, rx: 32, fill: C.panel, stroke: C.panelStroke });
    cardText(svg, "OUTRAS", { x: leftX + 31, y: bottomY + 56, size: 24, weight: 700, fill: C.muted, letterSpacing: 5 });
    cardText(svg, "PERSONALIDADES", { x: leftX + 31, y: bottomY + 97, size: 24, weight: 700, fill: C.muted, letterSpacing: 5 });
    const avatarSize = 76;
    const avatarPalette = ["#2F6DC0", "#12907F", "#8A3AA0"];
    otherFigures.forEach((entry, index) => {
      const cy = bottomY + 167 + index * 96;
      const avatarX = leftX + 31;
      const avatarY = cy - avatarSize / 2;
      const clipId = `card-avatar-${index}`;
      cardClipCircle(defs, clipId, avatarX + avatarSize / 2, cy, avatarSize / 2);
      const avatar = images.figures[index];
      if (avatar) {
        cardImage(svg, avatar, { x: avatarX, y: avatarY, width: avatarSize, height: avatarSize, clipId, align: "xMidYMin" });
      } else {
        cardCircle(svg, { cx: avatarX + avatarSize / 2, cy, r: avatarSize / 2, fill: avatarPalette[index % avatarPalette.length] });
        cardText(svg, cardInitials(entry.item.name), { x: avatarX + avatarSize / 2, y: cy + 9, size: 24, weight: 700, fill: "#FFFFFF", anchor: "middle" });
      }
      const scoreRight = leftX + panelWidth - 31;
      const nameX = avatarX + avatarSize + 18;
      const nameMax = scoreRight - 82 - nameX;
      const lines = cardWrap(entry.item.name, nameMax, cardSansMeasure(30, 500), 2);
      const firstLineY = lines.length > 1 ? cy - 7 : cy + 11;
      lines.forEach((line, lineIndex) => {
        cardText(svg, line, { x: nameX, y: firstLineY + lineIndex * 36, size: 30, weight: 500, fill: C.text });
      });
      cardText(svg, cardPercent(entry.score), { x: scoreRight, y: cy + 11, size: 31, weight: 700, fill: C.text, anchor: "end" });
    });

    cardRect(svg, { x: rightX, y: bottomY, width: panelWidth, height: bottomHeight, rx: 32, fill: C.panel, stroke: C.panelStroke });
    cardText(svg, "PAÍSES PRÓXIMOS", { x: rightX + 31, y: bottomY + 56, size: 24, weight: 700, fill: C.muted, letterSpacing: 5 });
    const flagWidth = 76;
    const flagHeight = 52;
    countries.forEach((entry, index) => {
      const cy = bottomY + 113 + index * 73;
      const flagX = rightX + 31;
      const flagY = cy - flagHeight / 2;
      const clipId = `card-flag-${index}`;
      cardClipRect(defs, clipId, flagX, flagY, flagWidth, flagHeight, 7);
      const flag = images.countries[index];
      if (flag) {
        cardImage(svg, flag, { x: flagX, y: flagY, width: flagWidth, height: flagHeight, clipId, align: "xMidYMid" });
      } else {
        cardRect(svg, { x: flagX, y: flagY, width: flagWidth, height: flagHeight, rx: 7, fill: C.track });
        cardText(svg, entry.item.sigla || entry.item.name.slice(0, 3).toUpperCase(), { x: flagX + flagWidth / 2, y: cy + 7, size: 18, weight: 700, fill: C.text, anchor: "middle" });
      }
      const scoreRight = rightX + panelWidth - 31;
      const nameX = flagX + flagWidth + 18;
      const nameMax = scoreRight - 82 - nameX;
      let size = 30;
      let lines = cardWrap(entry.item.name, nameMax, cardSansMeasure(size, 500), 1);
      if (cardMeasure(entry.item.name, cardSansMeasure(size, 500)) > nameMax) {
        size = 25;
        lines = cardWrap(entry.item.name, nameMax, cardSansMeasure(size, 500), 2);
      }
      const firstLineY = lines.length > 1 ? cy - 4 : cy + size * 0.36;
      lines.forEach((line, lineIndex) => {
        cardText(svg, line, { x: nameX, y: firstLineY + lineIndex * (size + 3), size, weight: 500, fill: C.text });
      });
      cardText(svg, cardPercent(entry.score), { x: scoreRight, y: cy + 11, size: 31, weight: 700, fill: C.text, anchor: "end" });
    });

    // Rodapé.
    cardLine(svg, pad, footerY, width - pad, footerY, { stroke: C.text, strokeOpacity: 0.22, strokeWidth: 2 });
    cardText(svg, "DESCUBRA SEU PERFIL", { x: pad, y: footerY + 62, size: 28, weight: 700, fill: C.muted, letterSpacing: 6 });
    cardText(svg, "KINGSNEWSLETTER.COM", { x: width - pad, y: footerY + 62, size: 30, weight: 700, fill: C.text, letterSpacing: 3, anchor: "end" });
    cardText(svg, "Percentuais: afinidade com o polo destacado. Estimativa educativa, não diagnóstico político.", { x: pad, y: footerY + 118, size: 17, weight: 400, fill: C.muted, opacity: 0.7 });
    return svg;
  };

  const svgToUrl = (svg) => URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml;charset=utf-8" })
  );

  // Desenha o SVG em um PNG e baixa o arquivo.
  const downloadSvg = async (svg, fileName, scale = 2) => {
    const width = Number(svg.getAttribute("width"));
    const height = Number(svg.getAttribute("height"));
    const svgUrl = svgToUrl(svg);
    try {
      const image = new Image();
      image.decoding = "sync";
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error("Não foi possível desenhar o cartão."));
        image.src = svgUrl;
      });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas indisponível.");
      context.imageSmoothingQuality = "high";
      context.scale(scale, scale);
      context.drawImage(image, 0, 0, width, height);
      const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!pngBlob) throw new Error("Não foi possível gerar o PNG.");
      const pngUrl = URL.createObjectURL(pngBlob);
      const link = document.createElement("a");
      link.href = pngUrl;
      link.download = fileName;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  };

  // Botão que gera e baixa uma imagem, com os estados de espera e de erro.
  const createImageButton = ({ label, className, fileName, scale, build }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    const text = document.createElement("span");
    text.setAttribute("aria-live", "polite");
    text.textContent = label;
    const icon = document.createElement("i");
    icon.className = "fas fa-download";
    icon.setAttribute("aria-hidden", "true");
    button.append(icon, text);
    button.addEventListener("click", async () => {
      if (button.getAttribute("aria-busy") === "true") return;
      button.setAttribute("aria-busy", "true");
      text.textContent = "Preparando imagem…";
      try {
        await downloadSvg(await build(), fileName, scale);
        text.textContent = label;
      } catch (error) {
        console.error("Não foi possível gerar a imagem.", error);
        text.textContent = "Tentar novamente";
      }
      button.removeAttribute("aria-busy");
    });
    return button;
  };

  const buildSimpleCard = (profile) => {
    const ideology = rankedProfiles(profile, "ideologies")[0];
    const figures = rankedProfiles(profile, "figures");
    const countries = rankedProfiles(profile, "countries");
    const topFigure = figures[0] || { item: { name: "Seu perfil", role: "Teste político de 12 eixos" }, score: 0 };
    const otherFigures = figures.slice(1, 4);
    const topCountries = countries.slice(0, 3);
    const imageRequests = [
      cardImageFor(topFigure.item),
      ...otherFigures.map((entry) => cardImageFor(entry.item)),
      ...topCountries.map((entry) => cardImageFor(entry.item))
    ];
    return Promise.all(imageRequests).then(([portrait, ...remainingImages]) => {
      const figureImages = remainingImages.slice(0, otherFigures.length);
      const countryImages = remainingImages.slice(otherFigures.length, otherFigures.length + topCountries.length);
      const compass = computeCompass(ideology.item.axes, ideology.item.category);
      compass.calibration = { name: ideology.item.name, score: ideology.score };
      return buildProfileCard({
        ideology,
        topFigure,
        otherFigures,
        countries: topCountries,
        axes: catalog.axes.map((axis, index) => ({ axis, value: profile[index] })),
        images: { portrait, figures: figureImages, countries: countryImages },
        iconSprite: document.getElementById("axis-icon-sprite"),
        compass
      });
    });
  };

  // Imagem própria do site, recortada e tingida com a cor do resultado.
  const cardTintedImage = async (path, color, width, height) => {
    const data = await cardImageData(path);
    if (!data) return null;
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = data;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    context.fillStyle = color;
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = "luminosity";
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const drawWidth = image.naturalWidth * scale;
    const drawHeight = image.naturalHeight * scale;
    context.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) * 0.3, drawWidth, drawHeight);
    return canvas.toDataURL("image/jpeg", 0.9);
  };

  const cardFade = (defs, id, color, from = "40%") => {
    const fade = cardNode("linearGradient", { id, x1: 0, y1: 0, x2: 0, y2: 1 });
    fade.append(
      cardNode("stop", { offset: from, "stop-color": color, "stop-opacity": 0 }),
      cardNode("stop", { offset: "100%", "stop-color": color, "stop-opacity": 1 })
    );
    defs.append(fade);
  };

  const cardCanvas = (width, height, label) => {
    const svg = cardNode("svg", { xmlns: "http://www.w3.org/2000/svg", "xmlns:xlink": "http://www.w3.org/1999/xlink", width, height, viewBox: `0 0 ${width} ${height}` });
    const title = cardNode("title");
    title.textContent = label;
    const defs = cardNode("defs");
    svg.append(title, defs);
    return { svg, defs };
  };

  const resultCompass = (profile) => {
    const ideology = rankedProfiles(profile, "ideologies")[0];
    return { ideology, compass: computeCompass(ideology.item.axes, ideology.item.category) };
  };

  // País ideal em formato de post (4:5).
  const buildIdealCard = async (profile, item) => {
    const { compass } = resultCompass(profile);
    const C = cardPalette(compass);
    const color = compass.markerColor;
    const { svg, defs } = cardCanvas(1080, 1350, `Meu país ideal: ${item.name}`);
    const picture = await cardTintedImage(`/assets/paises-ideais/${item.id}.webp`, color, 1080, 860);
    cardRect(svg, { x: 0, y: 0, width: 1080, height: 1350, fill: color });
    if (picture) {
      cardClipRect(defs, "ideal-picture", 0, 0, 1080, 860);
      cardImage(svg, picture, { x: 0, y: 0, width: 1080, height: 860, clipId: "ideal-picture" });
    }
    cardFade(defs, "ideal-fade", color, "55%");
    cardRect(svg, { x: 0, y: 0, width: 1080, height: 861, fill: "url(#ideal-fade)" });
    const deep = cardBlend(color, "#000000", 0.55);
    cardFade(defs, "ideal-base", deep, "0%");
    cardRect(svg, { x: 0, y: 860, width: 1080, height: 490, fill: "url(#ideal-base)", fillOpacity: 0.7 });
    cardText(svg, "MEU PAÍS IDEAL", { x: 72, y: 822, size: 26, weight: 700, fill: "#FFFFFF", letterSpacing: 6 });
    let size = 72;
    let lines = cardWrap(item.name, 936, cardSansMeasure(size, 700), 2);
    if (lines.length > 1) {
      size = 62;
      lines = cardWrap(item.name, 936, cardSansMeasure(size, 700), 2);
    }
    lines.forEach((line, index) => cardText(svg, line, { x: 72, y: 904 + index * (size + 6), size, weight: 700, fill: "#FFFFFF", letterSpacing: -1 }));
    const textY = 904 + (lines.length - 1) * (size + 6) + 66;
    cardWrap(item.text, 936, cardSansMeasure(31, 400), 5)
      .forEach((line, index) => cardText(svg, line, { x: 72, y: textY + index * 45, size: 31, fill: "#FFFFFF", opacity: 0.94 }));
    cardFooter(svg, C, { x: 72, y: 1290, width: 936 });
    return svg;
  };

  const cardFooter = (svg, C, { x, y, width }) => {
    const brand = cardNode("g", { transform: `translate(${x - 38} ${y - 83}) scale(.6)` });
    cardBrand(brand, { ...C, text: "#FFFFFF" });
    svg.append(brand);
    cardText(svg, "KINGSNEWSLETTER.COM", { x: x + width, y: y - 14, size: 22, weight: 700, fill: "#FFFFFF", letterSpacing: 3, anchor: "end" });
  };

  // Candidato mais próximo em formato de post (4:5).
  const buildCandidateCard = async (profile, { item, score }, election) => {
    const { compass } = resultCompass(profile);
    const C = cardPalette(compass);
    const { svg, defs } = cardCanvas(1080, 1350, `Candidato mais próximo de mim: ${item.name}`);
    const party = election.party(item.id);
    const [portrait, flag, logo] = await Promise.all([
      cardImageFor(item),
      cardImageFor(election.country),
      party.item ? cardImageData(party.item.logoPath || party.item.imagePath) : null
    ]);
    cardRect(svg, { x: 0, y: 0, width: 1080, height: 1350, fill: C.bgDeep });
    cardClipRect(defs, "candidate-portrait", 0, 0, 1080, 870);
    if (portrait) cardImage(svg, portrait, { x: 0, y: 0, width: 1080, height: 870, clipId: "candidate-portrait" });
    else cardText(svg, cardInitials(item.name), { x: 540, y: 520, size: 260, weight: 700, fill: C.text, opacity: 0.12, anchor: "middle" });
    cardFade(defs, "candidate-fade", C.bgDeep, "45%");
    cardRect(svg, { x: 0, y: 0, width: 1080, height: 871, fill: "url(#candidate-fade)" });
    const badge = (image, x, id, contain) => {
      if (!image) return false;
      cardClipRect(defs, id, x, 838, contain ? 62 : 90, 62, 12);
      cardRect(svg, { x, y: 838, width: contain ? 62 : 90, height: 62, rx: 12, fill: "#FFFFFF" });
      const node = cardImage(svg, image, { x: contain ? x + 6 : x, y: contain ? 844 : 838, width: contain ? 50 : 90, height: contain ? 50 : 62, clipId: id, align: "xMidYMid" });
      if (contain) node.setAttribute("preserveAspectRatio", "xMidYMid meet");
      return true;
    };
    const hasFlag = badge(flag, 72, "candidate-flag", false);
    badge(logo, hasFlag ? 178 : 72, "candidate-logo", true);
    cardText(svg, "CANDIDATO MAIS PRÓXIMO DE MIM", { x: 72, y: 962, size: 25, weight: 700, fill: C.muted, letterSpacing: 5 });
    let size = 74;
    if (cardMeasure(item.name, cardSansMeasure(size, 700)) > 640) size = 56;
    const lines = cardWrap(item.name, 640, cardSansMeasure(size, 700), 2);
    lines.forEach((line, index) => cardText(svg, line, { x: 72, y: 1040 + index * (size + 4), size, weight: 700, fill: C.text, letterSpacing: -1 }));
    const detailY = 1040 + (lines.length - 1) * (size + 4) + 50;
    cardWrap(`${item.role} · ${party.name}`, 640, cardSansMeasure(28, 400), 2)
      .forEach((line, index) => cardText(svg, line, { x: 72, y: detailY + index * 38, size: 28, fill: C.muted }));
    cardText(svg, cardPercent(score), { x: 1008, y: 1062, size: 112, weight: 700, fill: C.text, letterSpacing: -4, anchor: "end" });
    cardText(svg, "de proximidade", { x: 1008, y: 1104, size: 27, fill: C.muted, anchor: "end" });
    cardLine(svg, 72, 1222, 1008, 1222, { stroke: C.text, strokeOpacity: 0.22, strokeWidth: 2 });
    cardFooter(svg, C, { x: 72, y: 1306, width: 936 });
    return svg;
  };

  // Texto em uma linha: diminui até caber antes de cortar.
  const cardFitText = (parent, text, maxWidth, { size, weight, ...options }) => {
    let fitted = size;
    while (fitted > size * 0.72 && cardMeasure(text, cardSansMeasure(fitted, weight)) > maxWidth) fitted -= 1;
    return cardText(parent, cardTruncate(text, maxWidth, cardSansMeasure(fitted, weight)), { ...options, size: fitted, weight });
  };

  // Endereço do teste em QR Code (https://kingsnewsletter.com/teste-politico), já calculado.
  const QR_SIZE = 29;
  const QR_PATH = "M0 0h7v1h-7zM8 0h6v1h-6zM16 0h1v1h-1zM19 0h2v1h-2zM22 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h5v1h-5zM16 1h1v1h-1zM22 1h1v1h-1zM28 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h3v1h-3zM13 2h1v1h-1zM15 2h1v1h-1zM19 2h2v1h-2zM22 2h1v1h-1zM24 2h3v1h-3zM28 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h7v1h-7zM17 3h2v1h-2zM22 3h1v1h-1zM24 3h3v1h-3zM28 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM9 4h1v1h-1zM11 4h1v1h-1zM13 4h4v1h-4zM19 4h1v1h-1zM22 4h1v1h-1zM24 4h3v1h-3zM28 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM9 5h3v1h-3zM13 5h1v1h-1zM16 5h4v1h-4zM22 5h1v1h-1zM28 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h7v1h-7zM8 7h4v1h-4zM17 7h1v1h-1zM0 8h1v1h-1zM2 8h2v1h-2zM5 8h3v1h-3zM11 8h2v1h-2zM14 8h1v1h-1zM17 8h4v1h-4zM22 8h1v1h-1zM25 8h1v1h-1zM27 8h2v1h-2zM1 9h4v1h-4zM7 9h1v1h-1zM12 9h1v1h-1zM14 9h1v1h-1zM16 9h1v1h-1zM18 9h3v1h-3zM22 9h3v1h-3zM28 9h1v1h-1zM0 10h2v1h-2zM4 10h1v1h-1zM6 10h1v1h-1zM8 10h3v1h-3zM16 10h1v1h-1zM20 10h1v1h-1zM24 10h1v1h-1zM26 10h2v1h-2zM1 11h5v1h-5zM8 11h6v1h-6zM18 11h4v1h-4zM23 11h1v1h-1zM28 11h1v1h-1zM1 12h2v1h-2zM4 12h3v1h-3zM8 12h1v1h-1zM11 12h1v1h-1zM13 12h2v1h-2zM17 12h1v1h-1zM20 12h1v1h-1zM25 12h2v1h-2zM0 13h6v1h-6zM12 13h4v1h-4zM19 13h1v1h-1zM22 13h1v1h-1zM26 13h3v1h-3zM0 14h1v1h-1zM2 14h2v1h-2zM6 14h1v1h-1zM9 14h1v1h-1zM11 14h1v1h-1zM13 14h1v1h-1zM17 14h5v1h-5zM24 14h1v1h-1zM26 14h3v1h-3zM0 15h1v1h-1zM3 15h1v1h-1zM5 15h1v1h-1zM10 15h1v1h-1zM12 15h1v1h-1zM14 15h3v1h-3zM20 15h4v1h-4zM27 15h1v1h-1zM3 16h2v1h-2zM6 16h2v1h-2zM9 16h1v1h-1zM13 16h1v1h-1zM18 16h1v1h-1zM20 16h2v1h-2zM23 16h3v1h-3zM27 16h1v1h-1zM2 17h1v1h-1zM4 17h2v1h-2zM7 17h1v1h-1zM10 17h4v1h-4zM15 17h1v1h-1zM17 17h1v1h-1zM20 17h1v1h-1zM23 17h1v1h-1zM25 17h3v1h-3zM0 18h1v1h-1zM4 18h3v1h-3zM10 18h1v1h-1zM13 18h1v1h-1zM15 18h1v1h-1zM23 18h2v1h-2zM26 18h1v1h-1zM4 19h2v1h-2zM9 19h1v1h-1zM11 19h2v1h-2zM16 19h3v1h-3zM21 19h1v1h-1zM23 19h2v1h-2zM26 19h1v1h-1zM1 20h2v1h-2zM4 20h1v1h-1zM6 20h3v1h-3zM11 20h1v1h-1zM14 20h1v1h-1zM17 20h1v1h-1zM20 20h7v1h-7zM8 21h1v1h-1zM13 21h1v1h-1zM16 21h3v1h-3zM20 21h1v1h-1zM24 21h5v1h-5zM0 22h7v1h-7zM8 22h1v1h-1zM10 22h4v1h-4zM16 22h1v1h-1zM18 22h3v1h-3zM22 22h1v1h-1zM24 22h2v1h-2zM27 22h1v1h-1zM0 23h1v1h-1zM6 23h1v1h-1zM8 23h4v1h-4zM13 23h4v1h-4zM18 23h1v1h-1zM20 23h1v1h-1zM24 23h2v1h-2zM0 24h1v1h-1zM2 24h3v1h-3zM6 24h1v1h-1zM12 24h1v1h-1zM15 24h3v1h-3zM20 24h5v1h-5zM26 24h3v1h-3zM0 25h1v1h-1zM2 25h3v1h-3zM6 25h1v1h-1zM8 25h2v1h-2zM12 25h8v1h-8zM21 25h1v1h-1zM23 25h3v1h-3zM28 25h1v1h-1zM0 26h1v1h-1zM2 26h3v1h-3zM6 26h1v1h-1zM8 26h1v1h-1zM10 26h2v1h-2zM13 26h2v1h-2zM18 26h2v1h-2zM21 26h1v1h-1zM23 26h1v1h-1zM26 26h1v1h-1zM28 26h1v1h-1zM0 27h1v1h-1zM6 27h1v1h-1zM9 27h3v1h-3zM14 27h3v1h-3zM18 27h3v1h-3zM23 27h1v1h-1zM25 27h1v1h-1zM27 27h1v1h-1zM0 28h7v1h-7zM8 28h1v1h-1zM10 28h2v1h-2zM18 28h7v1h-7zM27 28h1v1h-1z";

  // Resultado inteiro em uma imagem deitada (4:3).
  const buildFullCard = async (profile) => {
    const width = 1800;
    const height = 1350;
    const { ideology, compass } = resultCompass(profile);
    const C = cardPalette(compass);
    const color = compass.markerColor;
    const { figures, countries, regimes } = catalog.profiles;
    const topFigure = rankItems(profile, figures)[0];
    const otherFigures = dimensionMatches(profile, figures, [topFigure.item.id]);
    const place = (items) => {
      const ranked = rankItems(profile, items);
      return { top: ranked[0], others: dimensionMatches(profile, items, [ranked[0].item.id]), ranked };
    };
    const current = place(countries);
    const past = place(regimes);
    const types = rankedArchetypes(profile);
    const ideal = idealCountryFor(profile);
    const tiles = [
      { label: "Arquétipo", name: types[0].item.name, path: archetypeImage(types[0].item) },
      { label: "País ideal", name: ideal.name, path: `/assets/paises-ideais/${ideal.id}.webp` },
      { label: "Aliado", name: types[1].item.name, path: archetypeImage(types[1].item) },
      { label: "Adversário", name: types[types.length - 1].item.name, path: archetypeImage(types[types.length - 1].item) }
    ];
    const smallPlaces = [...current.others, ...past.others];
    const [portrait, figureImages, topPlaces, placeImages, tileImages] = await Promise.all([
      cardImageFor(topFigure.item),
      Promise.all(otherFigures.map(({ item }) => cardImageFor(item))),
      Promise.all([current.top, past.top].map(({ item }) => cardImageFor(item))),
      Promise.all(smallPlaces.map(({ item }) => cardImageFor(item))),
      Promise.all(tiles.map(({ path }) => cardTintedImage(path, color, 476, 1040)))
    ]);

    const { svg, defs } = cardCanvas(width, height, `Meu resultado completo: ${ideology.item.name}`);
    const background = cardNode("linearGradient", { id: "full-bg", x1: 0, y1: 0, x2: 0, y2: 1 });
    background.append(cardNode("stop", { offset: "0%", "stop-color": C.bg }), cardNode("stop", { offset: "100%", "stop-color": C.bgDeep }));
    defs.append(background);
    cardRect(svg, { x: 0, y: 0, width, height, fill: "url(#full-bg)" });

    const caption = (text, x, y) => cardText(svg, text, { x, y, size: 21, weight: 700, fill: C.muted });
    const panel = (x, y, w, h) => cardRect(svg, { x, y, width: w, height: h, rx: 24, fill: C.panel, stroke: C.panelStroke });
    const picture = (href, id, x, y, w, h, rx, align) => {
      cardClipRect(defs, id, x, y, w, h, rx);
      if (href) cardImage(svg, href, { x, y, width: w, height: h, clipId: id, align });
      else cardRect(svg, { x, y, width: w, height: h, rx, fill: C.track });
    };

    const brand = cardNode("g", { transform: "translate(-8 -46)" });
    cardBrand(brand, C);
    svg.append(brand);
    cardLine(svg, 380, 62, 1500, 62, { stroke: C.text, strokeOpacity: 0.24, strokeWidth: 2 });
    cardText(svg, "Meu resultado", { x: 1744, y: 72, size: 32, weight: 700, fill: C.text, anchor: "end" });

    /* Coluna 1: ideologia, personalidade, eixos e bússola */
    const left = 56;
    const top = 136;
    cardText(svg, compass.sentenceLabel || "Perfil político", { x: left, y: top + 22, size: 26, weight: 700, fill: C.muted });
    let titleSize = 58;
    if (cardMeasure(ideology.item.name, cardSansMeasure(titleSize, 700)) > 636) titleSize = 44;
    const titleLines = cardWrap(ideology.item.name, 636, cardSansMeasure(titleSize, 700), 2);
    const titleY = titleLines.length > 1 ? top + 72 : top + 90;
    titleLines.forEach((line, index) => cardText(svg, line, { x: left, y: titleY + index * 47, size: titleSize, weight: 700, fill: C.text, letterSpacing: -1 }));

    const mainY = 282;
    const mainHeight = 578;
    cardRect(svg, { x: left, y: mainY, width: 250, height: mainHeight, rx: 24, fill: C.panel });
    picture(portrait, "full-portrait", left, mainY, 250, mainHeight, 24, "xMidYMin");
    cardFade(defs, "full-portrait-fade", C.panel, "38%");
    cardRect(svg, { x: left, y: mainY, width: 250, height: mainHeight, rx: 24, fill: "url(#full-portrait-fade)" });
    const roleLines = cardWrap(topFigure.item.role || topFigure.item.areaLabel || "", 206, cardSansMeasure(19, 400), 2);
    const figureLines = cardWrap(topFigure.item.name, 206, cardSansMeasure(28, 700), 2);
    const roleY = mainY + mainHeight - 24 - (roleLines.length - 1) * 25;
    const figureY = roleY - 32 - (figureLines.length - 1) * 32;
    cardText(svg, cardPercent(topFigure.score), { x: left + 22, y: figureY - 64, size: 60, weight: 700, fill: C.text, letterSpacing: -2 });
    cardText(svg, "Mais compatível", { x: left + 22, y: figureY - 36, size: 19, weight: 700, fill: C.muted });
    figureLines.forEach((line, index) => cardText(svg, line, { x: left + 22, y: figureY + index * 32, size: 28, weight: 700, fill: C.text }));
    roleLines.forEach((line, index) => cardText(svg, line, { x: left + 22, y: roleY + index * 25, size: 19, fill: C.muted }));

    const axesX = left + 270;
    panel(axesX, mainY, 370, mainHeight);
    caption("Seus 12 eixos", axesX + 22, mainY + 38);
    const sprite = document.getElementById("axis-icon-sprite");
    catalog.axes.forEach((axis, index) => {
      const value = profile[index];
      const side = value >= 50 ? "a" : "b";
      const share = Math.max(value, 100 - value);
      const cy = mainY + 74 + index * 43;
      const raw = axis[`${side}Color`];
      const tone = cardParseHex(raw) === null ? "#6B7F78" : raw;
      cardRect(svg, { x: axesX + 20, y: cy - 16, width: 32, height: 32, rx: 8, fill: tone });
      const iconId = `#pi-${axis.id}-${side === "a" ? "l" : "r"}`;
      const source = sprite?.querySelector(iconId);
      if (source) {
        const clone = source.cloneNode(true);
        clone.id = `full-axis-${axis.id}`;
        defs.append(clone);
        const use = cardNode("use", { href: `#${clone.id}`, x: axesX + 27, y: cy - 9, width: 18, height: 18, fill: "#FFFFFF", color: "#FFFFFF" });
        use.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", `#${clone.id}`);
        svg.append(use);
      }
      cardFitText(svg, axis[side], 160, { x: axesX + 64, y: cy + 7, size: 20, weight: 500, fill: C.text });
      const light = cardBlend(tone, "#FFFFFF", 0.45);
      cardRect(svg, { x: axesX + 230, y: cy - 3, width: 58, height: 6, rx: 3, fill: C.track });
      cardRect(svg, { x: axesX + 230, y: cy - 3, width: Math.max(4, 58 * share / 100), height: 6, rx: 3, fill: light });
      cardText(svg, cardPercent(share), { x: axesX + 350, y: cy + 7, size: 20, weight: 700, fill: C.text, anchor: "end" });
    });

    const lowY = 882;
    const lowHeight = 330;
    panel(left, lowY, 380, lowHeight);
    caption("Personalidades", left + 22, lowY + 40);
    otherFigures.forEach(({ dimension, item, score }, index) => {
      const cy = lowY + 100 + index * 86;
      picture(figureImages[index], `full-figure-${index}`, left + 22, cy - 32, 64, 64, 32, "xMidYMin");
      cardText(svg, dimension.label, { x: left + 102, y: cy - 10, size: 17, weight: 600, fill: C.muted });
      cardFitText(svg, item.name, 196, { x: left + 102, y: cy + 17, size: 22, weight: 700, fill: C.text });
      cardText(svg, cardPercent(score), { x: left + 358, y: cy + 8, size: 22, weight: 700, fill: C.text, anchor: "end" });
    });

    const compassX = left + 400;
    panel(compassX, lowY, 240, lowHeight);
    caption("Bússola", compassX + 22, lowY + 40);
    const box = { x: compassX + 26, y: lowY + 84, size: 188 };
    [["#C94F4F", 0, 0], ["#3F6FB5", 1, 0], ["#4C9A6A", 0, 1], ["#C9A53A", 1, 1]].forEach(([fill, column, row]) => {
      cardRect(svg, { x: box.x + column * 95, y: box.y + row * 95, width: 93, height: 93, rx: 8, fill, fillOpacity: 0.62 });
    });
    const pointX = box.x + (box.size * compass.right) / 100;
    const pointY = box.y + (box.size * (100 - compass.authoritarian)) / 100;
    cardCircle(svg, { cx: pointX, cy: pointY, r: 12, fill: color, stroke: "#FFFFFF", strokeWidth: 4 });
    cardText(svg, "Autoridade", { x: box.x + 94, y: box.y - 9, size: 15, weight: 600, fill: C.muted, anchor: "middle" });
    cardText(svg, "Liberdade", { x: box.x + 94, y: box.y + 210, size: 15, weight: 600, fill: C.muted, anchor: "middle" });
    cardText(svg, "Esquerda", { x: box.x, y: box.y + 232, size: 15, weight: 600, fill: C.muted });
    cardText(svg, "Direita", { x: box.x + 188, y: box.y + 232, size: 15, weight: 600, fill: C.muted, anchor: "end" });

    /* Coluna 2: as quatro imagens */
    cardFade(defs, "full-tile-fade", C.bgDeep, "45%");
    tiles.forEach((tile, index) => {
      const x = 720 + (index % 2) * 258;
      const y = top + Math.floor(index / 2) * 546;
      picture(tileImages[index], `full-tile-${index}`, x, y, 242, 530, 24, "xMidYMid");
      cardRect(svg, { x, y, width: 242, height: 530, rx: 24, fill: "url(#full-tile-fade)" });
      const lines = cardWrap(tile.name, 202, cardSansMeasure(28, 700), 3);
      const nameY = y + 502 - (lines.length - 1) * 33;
      cardText(svg, tile.label, { x: x + 20, y: nameY - 38, size: 20, weight: 700, fill: C.muted });
      lines.forEach((line, lineIndex) => cardText(svg, line, { x: x + 20, y: nameY + lineIndex * 33, size: 28, weight: 700, fill: C.text }));
    });

    /* Coluna 3: países */
    const right = 1244;
    [[current.top, "Atual"], [past.top, "Histórico"]].forEach(([entry, tag], index) => {
      const x = right + index * 258;
      panel(x, top, 242, 306);
      picture(topPlaces[index], `full-place-${index}`, x + 16, top + 16, 210, 138, 12, "xMidYMid");
      cardText(svg, tag, { x: x + 18, y: top + 188, size: 19, weight: 700, fill: C.muted });
      cardText(svg, cardPercent(entry.score), { x: x + 224, y: top + 194, size: 34, weight: 700, fill: C.text, anchor: "end" });
      cardWrap(entry.item.name, 206, cardSansMeasure(24, 700), 3)
        .forEach((line, lineIndex) => cardText(svg, line, { x: x + 18, y: top + 230 + lineIndex * 28, size: 24, weight: 700, fill: C.text }));
    });
    [["Países atuais", current.others, 0], ["Países históricos", past.others, current.others.length]].forEach(([label, entries, offset], index) => {
      const y = top + 322 + index * 270;
      panel(right, y, 500, 254);
      caption(label, right + 22, y + 38);
      entries.forEach(({ dimension, item, score }, row) => {
        const cy = y + 82 + row * 62;
        picture(placeImages[offset + row], `full-small-${offset + row}`, right + 22, cy - 22, 66, 44, 6, "xMidYMid");
        cardText(svg, dimension.label, { x: right + 104, y: cy - 6, size: 16, weight: 600, fill: C.muted });
        cardFitText(svg, item.name, 296, { x: right + 104, y: cy + 18, size: 21, weight: 700, fill: C.text });
        cardText(svg, cardPercent(score), { x: right + 478, y: cy + 8, size: 22, weight: 700, fill: C.text, anchor: "end" });
      });
    });
    const farY = top + 862;
    panel(right, farY, 500, 214);
    caption("Os mais distantes de você", right + 22, farY + 40);
    current.ranked.slice(-3).reverse().forEach(({ item, score }, index) => {
      const y = farY + 82 + index * 44;
      cardFitText(svg, item.name, 370, { x: right + 22, y, size: 22, weight: 600, fill: C.text });
      cardText(svg, cardPercent(score), { x: right + 478, y, size: 22, weight: 700, fill: C.muted, anchor: "end" });
    });

    /* Rodapé */
    cardLine(svg, left, 1236, 1744, 1236, { stroke: C.text, strokeOpacity: 0.22, strokeWidth: 2 });
    cardText(svg, "Descubra seu perfil", { x: left, y: 1288, size: 32, weight: 700, fill: C.text });
    cardText(svg, "Estimativa educativa de afinidade. Não é diagnóstico nem recomendação de voto.", { x: left, y: 1318, size: 18, fill: C.muted });
    cardText(svg, "kingsnewsletter.com/teste-politico", { x: 1634, y: 1302, size: 26, weight: 700, fill: C.text, anchor: "end" });
    const qrSide = 90;
    cardRect(svg, { x: 1744 - qrSide, y: 1249, width: qrSide, height: qrSide, rx: 8, fill: "#FFFFFF" });
    const code = cardNode("g", { transform: `translate(${1744 - qrSide + 9} 1258) scale(${(qrSide - 18) / QR_SIZE})`, "shape-rendering": "crispEdges" });
    code.append(cardNode("path", { d: QR_PATH, fill: "#101010" }));
    svg.append(code);
    return svg;
  };

  const setupResultsToc = () => {
    const toc = document.getElementById("results-toc");
    if (!toc) return;
    toc.hidden = false;
    if (toc.dataset.ready) return;
    const track = toc.querySelector(".results-toc-links");
    const motion = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
    const links = [...track.querySelectorAll('a[href^="#"]')];
    const targets = links.map((link) => ({
      link,
      target: document.getElementById(link.getAttribute("href").slice(1))
    })).filter(({ target }) => target);
    if (!targets.length) return;

    const activate = (id) => {
      targets.forEach(({ link, target }) => {
        const active = target.id === id;
        link.classList.toggle("is-active", active);
        if (active === link.hasAttribute("aria-current")) return;
        if (!active) {
          link.removeAttribute("aria-current");
          return;
        }
        link.setAttribute("aria-current", "true");
        // Traz o item marcado para o meio da faixa.
        track.scrollTo({ left: link.offsetLeft - (track.clientWidth - link.offsetWidth) / 2, behavior: motion() });
      });
    };
    const arrows = [["Seções anteriores", -1], ["Próximas seções", 1]].map(([label, direction]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "results-toc-arrow";
      button.setAttribute("aria-label", label);
      const icon = document.createElement("i");
      icon.className = "fas fa-chevron-down";
      icon.setAttribute("aria-hidden", "true");
      button.append(icon);
      button.addEventListener("click", () => track.scrollBy({ left: direction * track.clientWidth * 0.7, behavior: motion() }));
      return button;
    });
    toc.prepend(arrows[0]);
    toc.append(arrows[1]);
    // As setas só aparecem quando há seções escondidas daquele lado.
    const updateArrows = () => {
      const rest = track.scrollWidth - track.clientWidth;
      arrows[0].classList.toggle("is-idle", track.scrollLeft < 2);
      arrows[1].classList.toggle("is-idle", track.scrollLeft > rest - 2);
    };
    track.addEventListener("scroll", updateArrows, { passive: true });
    window.addEventListener("resize", updateArrows);
    updateArrows();
    toc.addEventListener("click", (event) => {
      const link = event.target.closest("a");
      if (link) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const target = targets.find(({ link: targetLink }) => targetLink === link)?.target;
        if (!target) return;
        event.preventDefault();
        window.history.pushState(null, "", link.hash);
        target.scrollIntoView({
          behavior: motion(),
          block: "start"
        });
      }
    });
    // Marca o último item do índice já alcançado, mesmo entre seções que não estão nele.
    let frame = 0;
    const follow = () => {
      frame = 0;
      const line = window.innerHeight * 0.4;
      const reached = targets.filter(({ target }) => target.getBoundingClientRect().top <= line);
      activate((reached[reached.length - 1] || targets[0]).target.id);
    };
    window.addEventListener("scroll", () => {
      frame ||= window.requestAnimationFrame(follow);
    }, { passive: true });
    follow();
    toc.dataset.ready = "true";
  };

  const createExampleCta = () => {
    const cta = document.createElement("section");
    cta.className = "quiz-panel quiz-example-cta";
    cta.setAttribute("aria-labelledby", "exemplo-cta-title");
    cta.innerHTML = `<h2 id="exemplo-cta-title">Agora, o seu resultado</h2>
      <p>Este perfil foi inventado para mostrar o formato. Responda às 36 perguntas da versão curta e receba o seu em cerca de 5 minutos.</p>
      <a class="quiz-button quiz-primary" href="/teste-politico#quiz-politico"><i class="fas fa-list-check" aria-hidden="true"></i> Fazer o teste</a>`;
    return cta;
  };

  // Troca os textos do topo da página para deixar claro que o perfil não é de ninguém.
  const setupExamplePage = () => {
    document.title = "Exemplo de resultado do teste político | King's Newsletter";
    const heading = document.querySelector(".results-hero h1");
    if (heading) heading.innerHTML = "Exemplo de <em>resultado</em>.";
    const lead = document.querySelector(".results-hero-lead");
    if (lead) lead.textContent = "É assim que o seu resultado vai aparecer. O perfil abaixo é fictício: não é de uma pessoa real nem uma sugestão de resposta.";
    const start = document.querySelector(".results-hero-actions .quiz-primary");
    if (start) start.innerHTML = '<i class="fas fa-list-check" aria-hidden="true"></i> Fazer o teste';
  };

  const showResults = (profile, shared = false, imported = false, friendProfile = null) => {
    const example = isExamplePage();
    if (window.location.pathname !== "/resultado-politico" && !example) {
      const resultUrl = new URL("/resultado-politico", window.location.origin);
      resultUrl.searchParams.set("perfil", encodeProfile(profile));
      resultUrl.searchParams.set("v", "2");
      if (imported) resultUrl.searchParams.set("origem", "importado");
      // Veio de um resultado compartilhado sem ter o próprio: compara ao terminar.
      const pendingCompare = storeGet(COMPARE_KEY);
      if (!imported && typeof pendingCompare === "string" && /^[A-Za-z0-9_-]{16,160}$/.test(pendingCompare)) {
        resultUrl.searchParams.set("comparar", pendingCompare);
        resultUrl.hash = "comparar";
        storeSet(COMPARE_KEY, null);
      }
      window.location.assign(resultUrl.toString());
      return;
    }

    root.hidden = false;
    if (resultsEmpty) resultsEmpty.hidden = true;
    intro.hidden = true;
    questionView.hidden = true;
    resultsView.hidden = false;
    resultsView.replaceChildren();
    root.dataset.state = "results";

    const eyebrow = document.getElementById("results-eyebrow");
    if (eyebrow) {
      eyebrow.textContent = example
        ? "Exemplo · perfil fictício"
        : imported
          ? "Perfil convertido · 12 dimensões"
          : shared
            ? "Perfil compartilhado · 12 dimensões"
            : "Seu resultado · 12 dimensões";
    }

    const axesSection = document.createElement("section");
    axesSection.className = "quiz-panel quiz-axes-panel";
    axesSection.id = "eixos-resultado";
    axesSection.setAttribute("aria-labelledby", "eixos-resultado-title");
    const axesHeading = createSectionHeading({
      title: "Seus 12 eixos",
      lead: "Cada barra marca sua posição entre dois polos. O centro representa equilíbrio entre eles.",
      id: "eixos-resultado-title"
    });
    const axesGrid = document.createElement("div");
    axesGrid.className = "axis-rows";
    catalog.axes.forEach((axis, index) => axesGrid.append(createAxisRow(axis, [{ name: "Você", you: true, value: profile[index] }])));
    axesSection.append(axesHeading, axesGrid);

    const closestIdeology = rankedProfiles(profile, "ideologies")[0];
    const compass = computeCompass(closestIdeology?.item.axes || profile, closestIdeology?.item.category);
    if (closestIdeology) {
      compass.calibration = { name: closestIdeology.item.name, score: closestIdeology.score };
    }
    applyResultColor(compass);
    const sections = [
      // Seu perfil
      createProfileHighlights(profile, compass),
      axesSection,
      createCompassSection(compass),
      createSpectrumSection(profile),
      createDistinction(profile),
      createArchetypeSection(profile),
      createValuesSection(profile),
      // Com quem você combina
      createMatchSection(profile, "ideologies", {
        sectionId: "ideologias",
        title: "Ideologias mais próximas de você",
        lead: (total) => `As três ideologias de maior proximidade entre as ${total} comparadas.`,
        catalogKey: "ideologias"
      }),
      createFiguresSection(profile),
      createAreasSection(profile),
      createCountriesSection(profile),
      createMapSection(profile),
      createConflictsSection(profile),
      createPartiesSection(profile),
      createCandidateSection(profile),
      // Seu mundo ideal
      createIdealCountrySection(profile),
      createGovernmentSection(profile),
      // Aprofundar e compartilhar
      createBooksSection(profile),
      createAnalysisSection(profile, closestIdeology),
      createComparisonSection(profile, friendProfile),
      createFullResultSection(profile)
    ].filter(Boolean);
    resultsView.append(...sections);

    if (example) {
      resultsView.append(createExampleCta());
      setupResultsToc();
      return;
    }

    const actions = document.createElement("div");
    actions.className = "quiz-result-actions";
    const share = document.createElement("button");
    share.type = "button";
    share.className = "quiz-button quiz-primary";
    bindCopyLink(share, shared ? "Copiar link deste resultado" : "Copiar link do meu resultado", profileLink(profile));
    actions.append(share);

    const ownSaved = storeGet(RESULT_KEY);
    const ownEncoded = typeof ownSaved?.perfil === "string" && /^[A-Za-z0-9_-]{16,160}$/.test(ownSaved.perfil)
      ? ownSaved.perfil
      : null;
    if (shared && ownEncoded && ownEncoded !== encodeProfile(profile)) {
      const compareMine = document.createElement("a");
      compareMine.className = "quiz-button quiz-secondary";
      const compareUrl = new URL("/resultado-politico", window.location.origin);
      compareUrl.searchParams.set("perfil", ownEncoded);
      compareUrl.searchParams.set("v", "2");
      compareUrl.searchParams.set("comparar", encodeProfile(profile));
      compareUrl.hash = "comparar";
      compareMine.href = compareUrl.toString();
      compareMine.innerHTML = '<i class="fas fa-code-compare" aria-hidden="true"></i> Comparar com o meu resultado';
      actions.append(compareMine);
    } else if (shared && !ownEncoded) {
      // Quem ainda não fez o teste compara automaticamente ao terminar.
      storeSet(COMPARE_KEY, encodeProfile(profile));
    }
    const restart = document.createElement("button");
    restart.type = "button";
    restart.className = "quiz-button quiz-secondary";
    restart.textContent = shared ? (ownEncoded ? "Refazer meu questionário" : "Fazer meu questionário e comparar") : "Refazer questionário";
    restart.addEventListener("click", () => {
      window.location.assign("/teste-politico#quiz-politico");
    });
    actions.append(restart);
    const shareHint = document.createElement("p");
    shareHint.className = "quiz-share-hint";
    shareHint.textContent = shared
      ? "O link abre este resultado para qualquer pessoa. Quem já fez o teste pode compará-lo com o próprio, eixo por eixo."
      : "Envie o link para amigos: quem abrir vê o seu resultado e pode compará-lo com o dele, eixo por eixo.";
    resultsView.append(actions, shareHint);
    setupResultsToc();
  };

  const resumeQuiz = (saved) => {
    if (!questionCard) return;
    document.body.classList.add("quiz-fullscreen-active");
    selectedMode = saved.mode;
    const byId = new Map(catalog.questions.map((question) => [question.id, question]));
    // As perguntas trocadas voltam junto com as respostas.
    selectedQuestions = questionSet(saved.mode).map((question, index) => {
      const kept = byId.get(saved.ids?.[index]);
      return kept?.axis === question.axis ? { ...kept, axisName: question.axisName } : question;
    });
    answers = saved.answers.map((value) => value === null ? undefined : value);
    current = Math.min(Math.max(0, Number(saved.current) || 0), selectedQuestions.length - 1);
    archetypeAnswers = saved.archetypeAnswers && typeof saved.archetypeAnswers === "object" ? { ...saved.archetypeAnswers } : {};
    archetypeIndex = Math.min(Math.max(0, Number(saved.archetypeIndex) || 0), Math.max(0, archetypeQuestions.length - 1));
    window.clearTimeout(archetypeTimer);
    archetypeTimer = 0;
    if (intro) intro.hidden = true;
    root.hidden = false;
    error.hidden = true;
    resultsView.hidden = true;
    questionView.hidden = false;
    if (saved.stage === "archetype" && archetypeQuestions.length) renderArchetype();
    else renderQuestion();
  };

  // Teste pela metade: cartão "Continue de onde parou" acima das durações.
  // O endereço /teste-politico#continuar (página inicial) retoma direto.
  const setupResume = () => {
    const saved = readProgress();
    intro?.querySelector(".quiz-resume")?.remove();
    if (!saved || !intro) return;
    if (window.location.hash === "#continuar") {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      resumeQuiz(saved);
      return;
    }
    const modeNames = { short: "Versão curta", standard: "Versão completa", deep: "Versão extrema" };
    const percent = Math.round((saved.answered / saved.total) * 100);
    const card = document.createElement("section");
    card.className = "quiz-resume";
    card.setAttribute("aria-labelledby", "quiz-resume-title");
    const text = document.createElement("div");
    text.className = "quiz-resume-text";
    const kicker = document.createElement("span");
    kicker.className = "quiz-resume-kicker";
    kicker.textContent = "Teste em andamento";
    const title = document.createElement("h3");
    title.id = "quiz-resume-title";
    title.textContent = "Continue de onde parou";
    const meta = document.createElement("p");
    meta.textContent = `${modeNames[saved.mode]} · ${saved.answered} de ${saved.total} respondidas (${percent}%)`;
    text.append(kicker, title, meta);
    const bar = document.createElement("div");
    bar.className = "quiz-resume-bar";
    bar.setAttribute("aria-hidden", "true");
    const fill = document.createElement("i");
    fill.style.width = `${Math.max(3, percent)}%`;
    bar.append(fill);
    const buttons = document.createElement("div");
    buttons.className = "quiz-resume-actions";
    const resume = document.createElement("button");
    resume.type = "button";
    resume.className = "quiz-button quiz-primary";
    resume.innerHTML = '<i class="fas fa-play" aria-hidden="true"></i> Continuar';
    resume.addEventListener("click", () => {
      card.remove();
      resumeQuiz(saved);
    });
    const restartSaved = document.createElement("button");
    restartSaved.type = "button";
    restartSaved.className = "quiz-button quiz-secondary";
    restartSaved.textContent = "Começar do zero";
    restartSaved.addEventListener("click", () => {
      clearProgress();
      card.remove();
      intro.querySelector(".quiz-length input:checked")?.focus();
    });
    buttons.append(resume, restartSaved);
    card.append(text, bar, buttons);
    intro.prepend(card);
  };

  const startQuiz = (mode) => {
    if (!questionCard) return;
    document.body.classList.add("quiz-fullscreen-active");
    selectedMode = mode;
    selectedQuestions = questionSet(mode);
    answers = [];
    current = 0;
    stage = "questions";
    archetypeIndex = 0;
    archetypeAnswers = {};
    window.clearTimeout(archetypeTimer);
    archetypeTimer = 0;
    if (intro) intro.hidden = true;
    root.hidden = false;
    error.hidden = true;
    resultsView.hidden = true;
    questionView.hidden = false;
    renderQuestion();
  };

  if (helpClose && helpDialog) {
    helpClose.addEventListener("click", () => helpDialog.close());
    helpDialog.addEventListener("click", (event) => {
      if (event.target === helpDialog) helpDialog.close();
    });
  }

  // A página aparece antes de os dados chegarem: quem escolhe um tamanho de
  // teste nesse intervalo começa assim que as perguntas estiverem carregadas.
  let resolveCatalogReady;
  const catalogReady = new Promise((resolve) => { resolveCatalogReady = resolve; });
  const beginButton = document.getElementById("quiz-begin");
  const lengthDetail = document.getElementById("quiz-length-detail");
  const lengthInputs = [...document.querySelectorAll(".quiz-length input")];
  const chosenLength = () => lengthInputs.find((input) => input.checked);
  // O navegador pode devolver outra opção marcada ao recarregar a página.
  const describeLength = () => {
    if (lengthDetail && chosenLength()) lengthDetail.textContent = chosenLength().dataset.detail;
  };
  lengthInputs.forEach((input) => input.addEventListener("change", describeLength));
  describeLength();

  beginButton?.addEventListener("click", () => {
    const mode = chosenLength().value;
    if (catalog) {
      startQuiz(mode);
      return;
    }
    beginButton.setAttribute("aria-busy", "true");
    catalogReady.then(() => {
      beginButton.removeAttribute("aria-busy");
      startQuiz(mode);
    });
  });

  // Volta à escolha da versão. As respostas já estão salvas neste navegador e o
  // cartão "Continue de onde parou" retoma o teste.
  const leaveQuiz = () => {
    window.clearTimeout(archetypeTimer);
    archetypeTimer = 0;
    document.body.classList.remove("quiz-fullscreen-active");
    questionView.hidden = true;
    intro.hidden = false;
    setupResume();
    window.scrollTo({ top: 0 });
    (intro.querySelector(".quiz-resume button") || beginButton)?.focus({ preventScroll: true });
  };

  backButton.addEventListener("click", () => {
    window.clearTimeout(archetypeTimer);
    archetypeTimer = 0;
    if (stage === "archetype") {
      if (archetypeIndex > 0) {
        archetypeIndex -= 1;
        renderArchetype();
        return;
      }
      stage = "questions";
      current = selectedQuestions.length - 1;
      renderQuestion();
      return;
    }
    if (current > 0) {
      current -= 1;
      renderQuestion();
      return;
    }
    leaveQuiz();
  });

  swapButton?.addEventListener("click", swapQuestion);
  leaveButton?.addEventListener("click", leaveQuiz);

  nextButton.addEventListener("click", () => {
    if (stage === "archetype") {
      advanceArchetype();
      return;
    }
    if (answers[current] === undefined) return;
    if (current < selectedQuestions.length - 1) {
      current += 1;
      renderQuestion();
      return;
    }
    enterArchetype();
  });


  // O teste usa as perguntas e compara o resultado com perfis de todas as seções.
  globalThis.CatalogData.loadAll({ quiz: true })
    .then((data) => {
      const profiles = data.profiles || {};
      const collections = ["ideologies", "figures", "countries", "regimes", "parties", "values"];
      if (
        !Array.isArray(data.axes) ||
        data.axes.length !== 12 ||
        !Array.isArray(data.questions) ||
        data.questions.length !== 240 ||
        !Array.isArray(data.valueGroups) ||
        !Array.isArray(data.areas) ||
        !collections.every((key) => Array.isArray(profiles[key]))
      ) {
        throw new Error("Quiz data invalid");
      }
      catalog = data;
      resolveCatalogReady();
      renderAxisGuide(data.axes);
      if (window.location.hash) {
        const hashTarget = document.getElementById(window.location.hash.slice(1));
        if (hashTarget) {
          requestAnimationFrame(() => hashTarget.scrollIntoView({ block: "start" }));
        }
      }
      setupManualExplorer();
      if (isExamplePage()) {
        setupExamplePage();
        showResults(EXAMPLE_VALUES);
        return;
      }
      const sharedProfile = safeDecodeProfile();
      if (sharedProfile) {
        // O próprio resultado (salvo neste navegador) não conta como compartilhado.
        const ownSaved = storeGet(RESULT_KEY);
        const isOwn = ownSaved?.perfil === new URLSearchParams(window.location.search).get("perfil");
        showResults(sharedProfile, !isOwn, false, safeDecodeProfile("comparar"));
        if (window.location.hash === "#comparar") {
          requestAnimationFrame(() => document.getElementById("comparar")?.scrollIntoView({ block: "start" }));
        }
        return;
      }
      const imported = referenceProfile();
      if (imported) {
        showResults(imported, false, true);
        return;
      }
      if (resultsEmpty) {
        showEmptyState();
        return;
      }
      setupResume();
    })
    .catch(setError);
});
