(function () {
  const STORAGE_KEY = "datashield_answers_v1";

  let chartCategorias = null;
  let chartRadar = null;

  function $(sel, root = document) {
    return root.querySelector(sel);
  }

  function initNav() {
    const toggle = $(".nav-toggle");
    const nav = $(".site-nav");
    if (!toggle || !nav) return;

    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });

    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });

    const sections = Array.from(document.querySelectorAll("main section[id]"));
    const sectionLinks = Array.from(nav.querySelectorAll('a[href^="#"]'));
    if ("IntersectionObserver" in window && sections.length) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            sectionLinks.forEach((link) => {
              link.classList.toggle(
                "is-active",
                link.getAttribute("href") === `#${entry.target.id}`
              );
            });
          });
        },
        { rootMargin: "-45% 0px -50% 0px" }
      );
      sections.forEach((section) => observer.observe(section));
    }
  }

  function renderQuestionnaire() {
    const container = $("#perguntas-container");
    if (!container) return;

    QUESTIONS.forEach((q, index) => {
      const fieldset = document.createElement("fieldset");
      fieldset.className = "question-block";
      fieldset.innerHTML = `<legend><span class="question-number">${String(index + 1).padStart(2, "0")}</span> ${q.text}</legend>`;

      q.options.forEach((opt, oi) => {
        const id = `${q.id}_${oi}`;
        const label = document.createElement("label");
        label.innerHTML = `<input type="radio" name="${q.id}" id="${id}" value="${opt.score}" required /> ${opt.label}`;
        fieldset.appendChild(label);
      });

      container.appendChild(fieldset);
    });
  }

  function loadAnswers() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      Object.entries(data).forEach(([name, score]) => {
        const input = document.querySelector(`input[name="${name}"][value="${score}"]`);
        if (input) input.checked = true;
      });
      computeAndShowPanel();
    } catch {
      /* ignore */
    }
  }

  function saveAnswers(answers) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
    } catch {
      /* navegação privada ou armazenamento indisponível: o cálculo continua em memória */
    }
  }

  function updateProgress() {
    const bar = $("#progress-bar");
    const track = $("#progress-track");
    const text = $("#progress-text");
    if (!bar || !track || !text) return;

    const total = QUESTIONS.length;
    const answered = QUESTIONS.filter((q) =>
      document.querySelector(`input[name="${q.id}"]:checked`)
    ).length;

    bar.style.width = `${(answered / total) * 100}%`;
    text.textContent = `${answered} de ${total} respondidas`;
    track.setAttribute("aria-valuenow", String(answered));
    track.setAttribute("aria-valuemax", String(total));
  }

  function collectAnswers() {
    /** @type {Record<string, number>} */
    const answers = {};
    let complete = true;

    for (const q of QUESTIONS) {
      const selected = document.querySelector(`input[name="${q.id}"]:checked`);
      if (!selected) {
        complete = false;
        break;
      }
      answers[q.id] = Number(selected.value);
    }

    return complete ? answers : null;
  }

  function scoreFromAnswers(answers) {
    const byCategory = {};
    const categoryMax = {};
    let total = 0;
    let max = 0;

    QUESTIONS.forEach((q) => {
      const s = Number(answers[q.id] ?? 0);
      const qMax = Math.max(...q.options.map((option) => Number(option.score)));

      total += s;
      max += qMax;
      byCategory[q.category] = (byCategory[q.category] || 0) + s;
      categoryMax[q.category] = (categoryMax[q.category] || 0) + qMax;
    });

    // Proteção contra divisão por zero caso a base de perguntas mude.
    const ratio = max > 0 ? total / max : 0;

    let level;
    if (ratio <= 0.33) level = "baixo";
    else if (ratio <= 0.66) level = "medio";
    else level = "alto";

    const labels = { baixo: "Baixo", medio: "Médio", alto: "Alto" };

    return { total, max, ratio, byCategory, categoryMax, level, label: labels[level] };
  }

  function buildPersonalRecommendations(scored) {
    const list = [];
    const sorted = Object.entries(scored.byCategory)
      .map(([category, score]) => ({
        category,
        score,
        percent: score / (scored.categoryMax[category] || 1),
      }))
      .sort((a, b) => b.percent - a.percent);

    sorted.slice(0, 3).forEach(({ category, score }) => {
      if (score > 0 && RECOMMENDATIONS_BY_CATEGORY[category]) {
        list.push(RECOMMENDATIONS_BY_CATEGORY[category]);
      }
    });

    RECOMMENDATIONS_BY_LEVEL[scored.level].forEach((r) => {
      if (!list.includes(r)) list.push(r);
    });

    return list.slice(0, 7);
  }

  function destroyCharts() {
    if (chartCategorias) {
      chartCategorias.destroy();
      chartCategorias = null;
    }
    if (chartRadar) {
      chartRadar.destroy();
      chartRadar = null;
    }
  }

  function showChartFallback(canvas) {
    const holder = canvas.closest(".chart-canvas") || canvas.closest(".chart-card");
    if (!holder || holder.querySelector(".chart-fallback")) return;

    canvas.hidden = true;
    const note = document.createElement("p");
    note.className = "chart-fallback";
    note.textContent =
      "Gráfico indisponível sem internet. O nível de risco, o resumo por categoria e as recomendações continuam funcionando.";
    holder.appendChild(note);
  }

  function renderCharts(scored) {
    destroyCharts();

    const categories = Object.keys(scored.byCategory);
    const labels = categories;
    const values = categories.map((category) => {
      const maxCategory = scored.categoryMax[category] || 1;
      return Math.round(((scored.byCategory[category] || 0) / maxCategory) * 100);
    });

    const ctxBar = $("#chart-categorias");
    const ctxRadar = $("#chart-radar");

    if (!ctxBar || !ctxRadar) return;
    if (typeof Chart === "undefined") {
      showChartFallback(ctxBar);
      showChartFallback(ctxRadar);
      return;
    }
    if (!labels.length) return;

    chartCategorias = new Chart(ctxBar, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Risco por categoria",
            data: values,
            backgroundColor: "#2447e5",
            hoverBackgroundColor: "#087a54",
            borderColor: "#101828",
            borderWidth: 1.5,
            borderRadius: 6,
            maxBarThickness: 56,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        resizeDelay: 80,
        animation: { duration: 400 },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (context) => `${context.parsed.y}% de risco na categoria`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { size: 11 }, maxRotation: 30, minRotation: 0 },
          },
          y: {
            beginAtZero: true,
            max: 100,
            ticks: { stepSize: 25, callback: (value) => `${value}%` },
          },
        },
      },
    });

    chartRadar = new Chart(ctxRadar, {
      type: "radar",
      data: {
        labels,
        datasets: [
          {
            label: "Perfil de risco",
            data: values,
            borderColor: "#087a54",
            backgroundColor: "rgba(8, 122, 84, 0.16)",
            pointBackgroundColor: "#2447e5",
            pointBorderColor: "#ffffff",
            pointBorderWidth: 1.5,
            pointRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        resizeDelay: 80,
        animation: { duration: 400 },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (context) => `${context.parsed.r}% de risco`,
            },
          },
        },
        scales: {
          r: {
            beginAtZero: true,
            max: 100,
            ticks: { display: false, stepSize: 25 },
            pointLabels: { font: { size: 11 } },
            grid: { color: "#d8d5cb" },
            angleLines: { color: "#d8d5cb" },
          },
        },
      },
    });
  }

  function renderRiskMeter(scored) {
    const meter = $("#risk-meter");
    const marker = $("#risk-marker");
    if (!meter || !marker) return;

    const percent = Math.round(scored.ratio * 100);
    const position = Math.min(98, Math.max(2, percent));

    marker.style.left = `${position}%`;
    meter.setAttribute("aria-valuenow", String(percent));
    meter.setAttribute("aria-valuetext", `Risco ${scored.label.toLowerCase()}: ${percent}%`);
  }

  function renderBreakdown(scored) {
    const list = $("#breakdown-categorias");
    if (!list) return;

    const rows = Object.entries(scored.byCategory)
      .map(([category, score]) => {
        const maxCategory = scored.categoryMax[category] || 1;
        return {
          category,
          score,
          maxCategory,
          percent: Math.round((score / maxCategory) * 100),
        };
      })
      .sort((a, b) => b.percent - a.percent);

    list.innerHTML = rows
      .map(
        (row) => `
          <div class="breakdown-row">
            <div class="breakdown-label">
              <span>${row.category}</span>
              <span class="breakdown-value">${row.score}/${row.maxCategory} · ${row.percent}%</span>
            </div>
            <div class="breakdown-track" aria-hidden="true">
              <span style="width: ${row.percent}%"></span>
            </div>
          </div>`
      )
      .join("");
  }

  function computeAndShowPanel() {
    const answers = collectAnswers();
    const empty = $("#painel-vazio");
    const content = $("#painel-conteudo");

    if (!answers) {
      if (empty) {
        empty.hidden = false;
        empty.classList.remove("hidden");
      }
      if (content) {
        content.hidden = true;
        content.classList.add("hidden");
      }
      return;
    }

    const scored = scoreFromAnswers(answers);
    const recs = buildPersonalRecommendations(scored);

    if (empty) {
      empty.hidden = true;
      empty.classList.add("hidden");
    }
    if (content) {
      content.hidden = false;
      content.classList.remove("hidden");
    }

    const nivelEl = $("#nivel-risco");
    const metaEl = $("#pontuacao-total");
    if (nivelEl) {
      nivelEl.textContent = scored.label;
      nivelEl.className = `score-value risco-${scored.level}`;
    }
    if (metaEl) {
      metaEl.textContent = `Pontuação: ${scored.total} de ${scored.max} (quanto menor, melhor)`;
    }

    const recEl = $("#recomendacoes-painel");
    if (recEl) {
      recEl.innerHTML = `<h3>Recomendações personalizadas</h3><ul>${recs.map((r) => `<li>${r}</li>`).join("")}</ul>`;
    }

    renderRiskMeter(scored);
    renderBreakdown(scored);
    renderCharts(scored);
    return { answers, scored, recs };
  }

  function onQuestionnaireSubmit(e) {
    e.preventDefault();
    const answers = collectAnswers();
    if (!answers) {
      alert("Responda todas as perguntas antes de calcular o risco.");
      return;
    }
    saveAnswers(answers);
    computeAndShowPanel();
    $("#painel")?.scrollIntoView({ behavior: "smooth" });
  }

  function onQuestionnaireReset() {
    localStorage.removeItem(STORAGE_KEY);
    requestAnimationFrame(updateProgress);
    destroyCharts();
    const empty = $("#painel-vazio");
    const content = $("#painel-conteudo");
    if (empty) {
      empty.hidden = false;
      empty.classList.remove("hidden");
    }
    if (content) {
      content.hidden = true;
      content.classList.add("hidden");
    }
  }

  const PDF_LAYOUT = { pageWidth: 210, pageHeight: 297, margin: 15 };
  const PDF_CONTENT_WIDTH = PDF_LAYOUT.pageWidth - PDF_LAYOUT.margin * 2;

  const RISK_PALETTE = {
    baixo: { main: [8, 122, 84] },
    medio: { main: [180, 83, 9] },
    alto: { main: [180, 35, 24] },
  };

  const RISK_INTERPRETATION = {
    baixo:
      "Seus hábitos atuais indicam exposição baixa. Mantenha as atualizações em dia, revise permissões periodicamente e continue desconfiando de links inesperados.",
    medio:
      "Há pontos de atenção. Ajustes em senhas, verificação em duas etapas e cuidado com links reduzem bastante a exposição.",
    alto:
      "A combinação de hábitos indica exposição elevada. Priorize senhas únicas, 2FA nas contas principais e desconfie de links e anexos inesperados.",
  };

  function getChartImage(chart) {
    if (!chart) return null;
    try {
      chart.update("none");

      // Converte o canvas (fundo transparente) em JPEG sobre fundo branco:
      // pesa muito menos no PDF do que o PNG com canal alfa.
      const source = chart.canvas;
      if (source && typeof document.createElement === "function") {
        const canvas = document.createElement("canvas");
        canvas.width = source.width;
        canvas.height = source.height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(source, 0, 0);
          return canvas.toDataURL("image/jpeg", 0.95);
        }
      }

      return typeof chart.toBase64Image === "function"
        ? chart.toBase64Image("image/png", 1)
        : null;
    } catch {
      return null;
    }
  }

  function pdfContentTop(doc, y, needed) {
    if (y + needed <= PDF_LAYOUT.pageHeight - 24) return y;
    doc.addPage();
    return 26;
  }

  function pdfSectionTitle(doc, title, y) {
    y = pdfContentTop(doc, y, 14);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(16, 24, 40);
    doc.text(title, PDF_LAYOUT.margin, y);
    doc.setDrawColor(36, 71, 229);
    doc.setLineWidth(0.9);
    doc.line(PDF_LAYOUT.margin, y + 2, PDF_LAYOUT.margin + 16, y + 2);
    return y + 9;
  }

  function pdfAddImage(doc, dataUrl, y, maxHeight) {
    let props;
    try {
      props = doc.getImageProperties(dataUrl);
    } catch {
      return y;
    }

    let drawWidth = PDF_CONTENT_WIDTH;
    let drawHeight = (drawWidth * props.height) / props.width;
    if (drawHeight > maxHeight) {
      drawHeight = maxHeight;
      drawWidth = (drawHeight * props.width) / props.height;
    }

    y = pdfContentTop(doc, y, drawHeight + 2);
    doc.addImage(
      dataUrl,
      dataUrl.startsWith("data:image/jpeg") ? "JPEG" : "PNG",
      PDF_LAYOUT.margin + (PDF_CONTENT_WIDTH - drawWidth) / 2,
      y,
      drawWidth,
      drawHeight
    );
    return y + drawHeight + 3;
  }

  function pdfFooter(doc) {
    const pages = doc.getNumberOfPages();

    for (let page = 1; page <= pages; page += 1) {
      doc.setPage(page);
      doc.setDrawColor(216, 213, 203);
      doc.setLineWidth(0.3);

      if (page > 1) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(16, 24, 40);
        doc.text("DataShield — Relatório educativo de risco", PDF_LAYOUT.margin, 11);
        doc.line(PDF_LAYOUT.margin, 14, PDF_LAYOUT.pageWidth - PDF_LAYOUT.margin, 14);
      }

      doc.line(
        PDF_LAYOUT.margin,
        PDF_LAYOUT.pageHeight - 15,
        PDF_LAYOUT.pageWidth - PDF_LAYOUT.margin,
        PDF_LAYOUT.pageHeight - 15
      );
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(110, 110, 110);
      doc.text(
        "Relatório educativo · LGPD Arts. 6º, 46 a 50 · gerado localmente, sem envio de dados",
        PDF_LAYOUT.margin,
        PDF_LAYOUT.pageHeight - 10
      );
      doc.text(
        `Página ${page} de ${pages}`,
        PDF_LAYOUT.pageWidth - PDF_LAYOUT.margin,
        PDF_LAYOUT.pageHeight - 10,
        { align: "right" }
      );
    }
  }

  function exportPdf() {
    const answers = collectAnswers();
    if (!answers) {
      alert("Complete o questionário para gerar o relatório.");
      return;
    }

    const scored = scoreFromAnswers(answers);
    const recs = buildPersonalRecommendations(scored);
    const palette = RISK_PALETTE[scored.level] || RISK_PALETTE.medio;
    const percent = Math.round(scored.ratio * 100);

    const jspdf = window.jspdf?.jsPDF;
    if (!jspdf) {
      alert("Biblioteca PDF não carregada. Verifique sua conexão.");
      return;
    }

    if ((!chartCategorias || !chartRadar) && typeof Chart !== "undefined") {
      renderCharts(scored);
    }

    const doc = new jspdf();
    const margin = PDF_LAYOUT.margin;

    // Cabeçalho
    doc.setFillColor(16, 24, 40);
    doc.rect(0, 0, PDF_LAYOUT.pageWidth, 34, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text("DataShield", margin, 15);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(203, 213, 225);
    doc.text("Relatório educativo de risco à privacidade", margin, 22);
    doc.setFontSize(8);
    doc.text("LGPD · segurança da informação", PDF_LAYOUT.pageWidth - margin, 22, {
      align: "right",
    });

    let y = 43;
    const generated = new Date().toLocaleString("pt-BR", {
      dateStyle: "long",
      timeStyle: "short",
    });
    doc.setTextColor(110, 110, 110);
    doc.setFontSize(9);
    doc.text(`Gerado em ${generated}`, margin, y);
    y += 5;
    doc.text(
      "Avaliação anônima · 8 perguntas · dados processados apenas no navegador.",
      margin,
      y
    );
    y += 11;

    // Resultado geral
    y = pdfSectionTitle(doc, "Resultado geral", y);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.setTextColor(...palette.main);
    doc.text(`Risco ${scored.label.toLowerCase()}`, margin, y);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(110, 110, 110);
    doc.text(
      `${scored.total} de ${scored.max} pontos · ${percent}% do máximo`,
      PDF_LAYOUT.pageWidth - margin,
      y,
      { align: "right" }
    );
    y += 6;

    // Medidor de risco
    const barY = y;
    const barH = 6;
    const lowW = PDF_CONTENT_WIDTH * 0.33;
    const midW = PDF_CONTENT_WIDTH * 0.33;
    const highW = PDF_CONTENT_WIDTH - lowW - midW;
    doc.setFillColor(22, 185, 121);
    doc.rect(margin, barY, lowW, barH, "F");
    doc.setFillColor(242, 183, 5);
    doc.rect(margin + lowW, barY, midW, barH, "F");
    doc.setFillColor(217, 45, 32);
    doc.rect(margin + lowW + midW, barY, highW, barH, "F");

    const markerX = margin + PDF_CONTENT_WIDTH * Math.min(1, Math.max(0, scored.ratio));
    doc.setFillColor(16, 24, 40);
    doc.rect(markerX - 0.9, barY - 1.6, 1.8, barH + 3.2, "F");

    y = barY + barH + 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(110, 110, 110);
    doc.text("Baixo", margin, y);
    doc.text("Médio", margin + lowW + midW / 2, y, { align: "center" });
    doc.text("Alto", PDF_LAYOUT.pageWidth - margin, y, { align: "right" });
    y += 7;

    doc.setFontSize(10);
    doc.setTextColor(16, 24, 40);
    doc
      .splitTextToSize(RISK_INTERPRETATION[scored.level] || "", PDF_CONTENT_WIDTH)
      .forEach((line) => {
        doc.text(line, margin, y);
        y += 4.8;
      });
    y += 7;

    // Risco por categoria
    y = pdfSectionTitle(doc, "Risco por categoria", y);
    const categoryRows = Object.entries(scored.byCategory)
      .map(([category, score]) => {
        const max = scored.categoryMax[category] || 1;
        return { category, score, max, percent: Math.round((score / max) * 100) };
      })
      .sort((a, b) => b.percent - a.percent);

    categoryRows.forEach((row, index) => {
      y = pdfContentTop(doc, y, 9);
      if (index % 2 === 0) {
        doc.setFillColor(250, 249, 245);
        doc.rect(margin, y - 5.2, PDF_CONTENT_WIDTH, 8, "F");
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(16, 24, 40);
      doc.text(row.category, margin + 2, y);

      doc.setFontSize(9);
      doc.setTextColor(110, 110, 110);
      doc.text(`${row.score}/${row.max} pts`, margin + 88, y, { align: "right" });

      const trackX = margin + 94;
      const trackW = 54;
      doc.setFillColor(232, 229, 221);
      doc.rect(trackX, y - 2.8, trackW, 3.4, "F");
      const fillColor =
        row.percent >= 67 ? [217, 45, 32] : row.percent >= 34 ? [242, 183, 5] : [22, 185, 121];
      doc.setFillColor(...fillColor);
      doc.rect(trackX, y - 2.8, (trackW * Math.min(100, row.percent)) / 100, 3.4, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(16, 24, 40);
      doc.text(`${row.percent}%`, PDF_LAYOUT.pageWidth - margin, y, { align: "right" });
      y += 8;
    });
    y += 4;

    // Gráficos (imagens do Chart.js)
    y = pdfSectionTitle(doc, "Gráficos da avaliação", y);
    const categoryChart = getChartImage(chartCategorias);
    const radarChart = getChartImage(chartRadar);

    if (categoryChart) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(16, 24, 40);
      y = pdfContentTop(doc, y, 16);
      doc.text("Risco por categoria (%)", margin, y);
      y += 4;
      y = pdfAddImage(doc, categoryChart, y, 84);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(110, 110, 110);
      doc.text("Figura 1 — percentual de risco em cada categoria de hábito.", margin, y);
      y += 8;
    }

    if (radarChart) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(16, 24, 40);
      y = pdfContentTop(doc, y, 16);
      doc.text("Radar de exposição", margin, y);
      y += 4;
      y = pdfAddImage(doc, radarChart, y, 84);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(110, 110, 110);
      doc.text("Figura 2 — quanto mais distante do centro, maior o risco na categoria.", margin, y);
      y += 8;
    }

    if (!categoryChart && !radarChart) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(110, 110, 110);
      const note = doc.splitTextToSize(
        "Os gráficos não puderam ser incluídos nesta exportação (biblioteca de gráficos indisponível). A tabela de categorias acima resume os mesmos dados.",
        PDF_CONTENT_WIDTH
      );
      y = pdfContentTop(doc, y, note.length * 4.8 + 2);
      note.forEach((line) => {
        doc.text(line, margin, y);
        y += 4.8;
      });
      y += 6;
    }

    // Recomendações
    y = pdfSectionTitle(doc, "Recomendações personalizadas", y);
    recs.forEach((rec) => {
      const lines = doc.splitTextToSize(rec, PDF_CONTENT_WIDTH - 7);
      y = pdfContentTop(doc, y, lines.length * 4.8 + 3);

      doc.setFillColor(36, 71, 229);
      doc.circle(margin + 1.6, y - 1.3, 1.1, "F");

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(16, 24, 40);
      lines.forEach((line) => {
        doc.text(line, margin + 6, y);
        y += 4.8;
      });
      y += 3;
    });

    // Nota final
    y = pdfContentTop(doc, y, 22);
    doc.setFillColor(247, 245, 239);
    doc.rect(margin, y - 4, PDF_CONTENT_WIDTH, 20, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(110, 110, 110);
    [
      "Este relatório é educativo e não substitui uma avaliação profissional de segurança.",
      "Nenhuma senha ou dado sensível foi coletado: as respostas ficam apenas no seu navegador.",
      "Fundamentação: LGPD, Arts. 6º e 46 a 50 — segurança e prevenção a incidentes.",
    ].forEach((line, index) => {
      doc.text(line, margin + 3, y + 1 + index * 4.6);
    });

    pdfFooter(doc);
    doc.save("datashield-relatorio-risco.pdf");
  }

  function renderSimulator() {
    const dots = $("#sim-cenarios");
    const panel = $("#sim-panel");
    const prev = $("#sim-prev");
    const next = $("#sim-next");
    const counter = $("#sim-counter");
    const carousel = $("#sim-carousel");
    const viewport = $("#sim-viewport");
    if (!dots || !panel) return;

    const total = SIMULATOR_SCENARIOS.length;
    const answered = new Set();
    let active = 0;

    function updateDots() {
      dots.querySelectorAll(".sim-dot").forEach((dot, i) => {
        dot.setAttribute("aria-selected", i === active ? "true" : "false");
        dot.tabIndex = i === active ? 0 : -1;
        dot.classList.toggle("is-answered", answered.has(i));
      });
    }

    function showScenario(index) {
      active = (index + total) % total;
      const scenario = SIMULATOR_SCENARIOS[active];

      updateDots();
      if (counter) counter.textContent = `Cenário ${active + 1} de ${total}`;
      panel.setAttribute("aria-labelledby", `sim-dot-${active}`);

      panel.innerHTML = `
        <p class="sim-scenario-kicker">Cenário ${String(active + 1).padStart(2, "0")}</p>
        <h3>${scenario.title}</h3>
        <p>${scenario.story}</p>
        <div class="sim-choices" id="sim-choices"></div>
        <div id="sim-feedback" class="sim-feedback" role="status" hidden></div>
      `;

      const choicesEl = $("#sim-choices", panel);
      const feedbackEl = $("#sim-feedback", panel);

      scenario.choices.forEach((choice) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sim-choice";
        btn.textContent = choice.text;
        btn.addEventListener("click", () => {
          choicesEl.querySelectorAll(".sim-choice").forEach((item) => {
            item.classList.remove("is-selected");
            item.removeAttribute("aria-pressed");
          });
          btn.classList.add("is-selected");
          btn.setAttribute("aria-pressed", "true");

          answered.add(active);
          updateDots();

          feedbackEl.hidden = false;
          feedbackEl.className = `sim-feedback ${choice.correct ? "sim-feedback--ok" : "sim-feedback--bad"}`;
          feedbackEl.innerHTML = `<strong>${choice.correct ? "Boa escolha!" : "Atenção:"}</strong> ${choice.feedback}`;
        });
        choicesEl.appendChild(btn);
      });
    }

    SIMULATOR_SCENARIOS.forEach((scenario, i) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "sim-dot";
      dot.id = `sim-dot-${i}`;
      dot.setAttribute("role", "tab");
      dot.setAttribute("aria-controls", "sim-panel");
      dot.setAttribute("aria-selected", i === 0 ? "true" : "false");
      dot.setAttribute("aria-label", `Cenário ${i + 1}: ${scenario.title}`);
      dot.title = scenario.title;
      dot.textContent = String(i + 1).padStart(2, "0");
      dot.addEventListener("click", () => showScenario(i));
      dots.appendChild(dot);
    });

    prev?.addEventListener("click", () => showScenario(active - 1));
    next?.addEventListener("click", () => showScenario(active + 1));

    carousel?.addEventListener("keydown", (event) => {
      const keys = ["ArrowRight", "ArrowLeft", "Home", "End"];
      if (!keys.includes(event.key)) return;
      if (event.target.closest("input, textarea, select")) return;
      event.preventDefault();

      if (event.key === "ArrowRight") showScenario(active + 1);
      if (event.key === "ArrowLeft") showScenario(active - 1);
      if (event.key === "Home") showScenario(0);
      if (event.key === "End") showScenario(total - 1);

      if (event.target.classList.contains("sim-dot")) {
        dots.querySelectorAll(".sim-dot")[active]?.focus();
      }
    });

    // Swipe horizontal no painel (mobile).
    let touchStartX = 0;
    viewport?.addEventListener(
      "touchstart",
      (event) => {
        touchStartX = event.changedTouches[0].clientX;
      },
      { passive: true }
    );
    viewport?.addEventListener(
      "touchend",
      (event) => {
        const delta = event.changedTouches[0].clientX - touchStartX;
        if (Math.abs(delta) < 50) return;
        showScenario(active + (delta < 0 ? 1 : -1));
      },
      { passive: true }
    );

    showScenario(0);
  }

  function renderQuickTips() {
    const grid = $("#orientacoes-grid");
    if (!grid) return;

    const dialog = $("#tip-dialog");
    const kicker = $("#tip-dialog-kicker");
    const counter = $("#tip-dialog-counter");
    const title = $("#tip-dialog-title");
    const list = $("#tip-dialog-list");
    const closeBtn = $("#tip-dialog-close");
    const prevBtn = $("#tip-dialog-prev");
    const nextBtn = $("#tip-dialog-next");
    const total = QUICK_TIPS.length;
    const pad = (value) => String(value).padStart(2, "0");

    let current = 0;
    let lastTrigger = null;

    function fillTip(index) {
      current = (index + total) % total;
      const tip = QUICK_TIPS[current];
      if (kicker) kicker.textContent = `pratica_${pad(current + 1)}.md`;
      if (counter) counter.textContent = `${pad(current + 1)} / ${pad(total)}`;
      if (title) title.textContent = tip.title;
      if (list) {
        list.innerHTML = tip.details.map((item) => `<li>${item}</li>`).join("");
      }
    }

    function openTip(index, trigger) {
      if (!dialog) return;
      lastTrigger = trigger || null;
      fillTip(index);

      if (!dialog.open) {
        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        } else {
          dialog.setAttribute("open", "");
        }
      }
      document.body.classList.add("modal-open");
      closeBtn?.focus();
    }

    function closeTip() {
      if (!dialog) return;
      if (typeof dialog.close === "function" && dialog.open) {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
        document.body.classList.remove("modal-open");
        lastTrigger?.focus();
      }
    }

    QUICK_TIPS.forEach((tip, index) => {
      const slot = pad(index + 1);
      const card = document.createElement("button");
      card.type = "button";
      card.className = "tip-window";
      card.setAttribute("aria-haspopup", "dialog");
      card.setAttribute("aria-controls", "tip-dialog");
      card.setAttribute("aria-label", `Abrir janela: ${tip.title}`);
      card.innerHTML = `
        <span class="tip-window__bar" aria-hidden="true">
          <span class="window-dots"><i></i><i></i><i></i></span>
          <span class="window-title">pratica_${slot}.md</span>
          <span class="tip-window__open">↗</span>
        </span>
        <span class="tip-window__body">
          <span class="tip-window__index" aria-hidden="true">${slot}</span>
          <span class="tip-window__title">${tip.title}</span>
          <span class="tip-window__summary">${tip.summary}</span>
          <span class="tip-window__cta">Abrir janela <span aria-hidden="true">→</span></span>
        </span>
      `;
      card.addEventListener("click", () => openTip(index, card));
      grid.appendChild(card);
    });

    if (!dialog) return;

    closeBtn?.addEventListener("click", closeTip);
    prevBtn?.addEventListener("click", () => fillTip(current - 1));
    nextBtn?.addEventListener("click", () => fillTip(current + 1));

    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) closeTip();
    });

    dialog.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        fillTip(current + 1);
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        fillTip(current - 1);
      }
    });

    dialog.addEventListener("close", () => {
      document.body.classList.remove("modal-open");
      lastTrigger?.focus();
    });
  }


  document.addEventListener("DOMContentLoaded", () => {
    initNav();
    renderQuestionnaire();
    renderSimulator();
    renderQuickTips();
    loadAnswers();
    updateProgress();

    $("#form-questionario")?.addEventListener("submit", onQuestionnaireSubmit);
    $("#form-questionario")?.addEventListener("reset", onQuestionnaireReset);
    $("#form-questionario")?.addEventListener("change", updateProgress);
    $("#btn-exportar-pdf")?.addEventListener("click", exportPdf);
  });
})();