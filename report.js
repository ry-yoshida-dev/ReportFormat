// ReportFormat: turns a semantic HTML report into a numbered, collapsible document with a table of contents.
(() => {
  "use strict";

  const MAX_LEVEL = 3;
  const HEADING_PATTERN = /^H[2-6]$/;
  const INTERACTIVE_SELECTOR = "a[href], button, input, select, textarea, details, [tabindex]";
  const ACTIVE_HEADING_OFFSET = 96;
  const COPY_FEEDBACK_MILLISECONDS = 2000;
  // Opening a report with this query parameter writes every issue found into the page, for tools/check.sh.
  const CHECK_PARAMETER = "report-check";
  // Hand-typed numbers such as "1.", "2-1", "3.2", or "第1章" duplicate the generated ones.
  const TYPED_NUMBER_PATTERN = /^(?:第\s*[0-9０-９一二三四五六七八九十]+\s*[章節項]|[0-9０-９]+(?:[.\-．－][0-9０-９]+)+\.?(?=\s|$)|[0-9０-９]+[.．](?![0-9０-９]))/;
  // Must match the narrow-window breakpoint in report.css.
  const NARROW_LAYOUT_QUERY = "(max-width: 56rem)";

  const LABELS = {
    en: {
      contents: "Contents",
      expandAll: "Expand all",
      collapseAll: "Collapse all",
      figure: "Figure",
      table: "Table",
      copyLink: "Copy link to this section",
      copyCode: "Copy code",
      copied: "Copied",
      copyFailed: "Could not copy",
      backToCitation: "Back to citation",
    },
    ja: {
      contents: "目次",
      expandAll: "すべて展開",
      collapseAll: "すべて折りたたむ",
      figure: "図",
      table: "表",
      copyLink: "この節へのリンクをコピー",
      copyCode: "コードをコピー",
      copied: "コピーしました",
      copyFailed: "コピーできませんでした",
      backToCitation: "引用箇所へ戻る",
    },
  };

  const ICON_PATHS = {
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    copied: '<path d="M20 6 9 17l-5-5"/>',
    failed: '<path d="M18 6 6 18M6 6l12 12"/>',
  };

  const issues = [];

  function describe(element) {
    const id = element.id === "" ? "" : ` id="${element.id}"`;
    const text = element.textContent.replace(/\s+/g, " ").trim();
    const snippet = text.length > 40 ? `${text.slice(0, 40)}…` : text;
    return `<${element.tagName.toLowerCase()}${id}>${snippet === "" ? "" : ` "${snippet}"`}`;
  }

  function reportIssue(level, message, element) {
    issues.push({ level, message, location: describe(element) });
    if (level === "error") {
      console.error(`ReportFormat: ${message}`, element);
    } else {
      console.warn(`ReportFormat: ${message}`, element);
    }
  }

  function labelsFor(element) {
    const language = (element.closest("[lang]")?.getAttribute("lang") ?? "en").toLowerCase().split("-")[0];
    return LABELS[language] ?? LABELS.en;
  }

  function childSections(element) {
    return [...element.children].filter((child) => child.tagName === "SECTION");
  }

  function leadingHeading(section) {
    const first = section.firstElementChild;
    return first !== null && HEADING_PATTERN.test(first.tagName) ? first : null;
  }

  function uniqueId(base) {
    let candidate = base;
    for (let suffix = 2; document.getElementById(candidate) !== null; suffix += 1) {
      candidate = `${base}--${suffix}`;
    }
    return candidate;
  }

  function sectionBody(section) {
    return section.querySelector(":scope > .report-section-body");
  }

  function sectionToggle(section) {
    return section.querySelector(":scope > .report-heading > .report-toggle");
  }

  function isExpanded(section) {
    return sectionBody(section).hidden === false;
  }

  function applyExpanded(section, shouldExpand) {
    // "until-found" keeps collapsed text reachable by the browser's find-in-page.
    sectionBody(section).hidden = shouldExpand ? false : "until-found";
    sectionToggle(section).setAttribute("aria-expanded", String(shouldExpand));
  }

  function enhancedSections(element) {
    const sections = [];
    for (let section = element.closest("section[data-report-level]"); section !== null;
      section = section.parentElement?.closest("section[data-report-level]") ?? null) {
      sections.push(section);
    }
    return sections;
  }

  // Expands every section that contains the element, and returns whether any of them was collapsed.
  function reveal(element) {
    const collapsed = enhancedSections(element).filter((section) => !isExpanded(section));
    collapsed.forEach((section) => applyExpanded(section, true));
    return collapsed.length > 0;
  }

  function setExpanded(section, shouldExpand) {
    if (!(section instanceof HTMLElement) || section.dataset.reportLevel === undefined) {
      throw new TypeError("ReportFormat.setExpanded expects a <section> enhanced by ReportFormat.");
    }
    if (typeof shouldExpand !== "boolean") {
      throw new TypeError("ReportFormat.setExpanded expects shouldExpand to be a boolean.");
    }
    applyExpanded(section, shouldExpand);
  }

  function revealElement(element) {
    if (!(element instanceof Element)) {
      throw new TypeError("ReportFormat.revealElement expects an Element.");
    }
    return reveal(element);
  }

  function checkHeading(heading, level) {
    const expectedTag = `H${level + 1}`;
    if (heading.tagName !== expectedTag) {
      reportIssue("warning", `a level ${level} section should start with <${expectedTag.toLowerCase()}>, not <${heading.tagName.toLowerCase()}>.`, heading);
    }
    if (heading.querySelector(INTERACTIVE_SELECTOR) !== null) {
      reportIssue("error", "a section heading must not contain links or other interactive content, because it becomes a button.", heading);
    }
    if (TYPED_NUMBER_PATTERN.test(heading.textContent.trim())) {
      reportIssue("warning", "a section heading should not start with a typed number; numbers are added automatically.", heading);
    }
  }

  function checkReport(report) {
    if (report.firstElementChild?.tagName !== "H1") {
      reportIssue("warning", "a report should start with an <h1> title.", report);
    }
    for (const element of report.querySelectorAll("[id]")) {
      if (document.getElementById(element.id) !== element) {
        reportIssue("error", `the id "${element.id}" is used more than once.`, element);
      }
    }
    for (const image of report.querySelectorAll("img:not([alt])")) {
      reportIssue("warning", "an <img> should have an alt attribute.", image);
    }
  }

  function iconMarkup(name, className) {
    return `<svg class="report-glyph ${className}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICON_PATHS[name]}</svg>`;
  }

  function setButtonLabel(button, label) {
    button.setAttribute("aria-label", label);
    button.title = label;
  }

  // An icon button that copies text and shows whether it worked for a moment.
  function createCopyButton(className, iconName, label, labels, textToCopy) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `report-copy ${className}`;
    button.innerHTML = iconMarkup(iconName, "report-glyph-idle")
      + iconMarkup("copied", "report-glyph-copied")
      + iconMarkup("failed", "report-glyph-failed");
    setButtonLabel(button, label);
    let resetTimer;
    button.addEventListener("click", async () => {
      let state = "copied";
      if (navigator.clipboard === undefined) {
        state = "failed";
      } else {
        try {
          await navigator.clipboard.writeText(textToCopy());
        } catch (error) {
          if (!(error instanceof DOMException)) {
            throw error;
          }
          state = "failed";
        }
      }
      button.dataset.copyState = state;
      setButtonLabel(button, state === "copied" ? labels.copied : labels.copyFailed);
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        delete button.dataset.copyState;
        setButtonLabel(button, label);
      }, COPY_FEEDBACK_MILLISECONDS);
    });
    return button;
  }

  function enhanceSection(section, heading, number, level, labels) {
    checkHeading(heading, level);
    if (section.id === "") {
      section.id = uniqueId(`section-${number}`);
    }
    section.dataset.reportLevel = String(level);
    section.dataset.reportNumber = number;
    heading.classList.add("report-heading");

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "report-toggle";
    const chevron = document.createElement("span");
    chevron.className = "report-chevron";
    chevron.setAttribute("aria-hidden", "true");
    const numberLabel = document.createElement("span");
    numberLabel.className = "report-number";
    numberLabel.textContent = number;
    const title = document.createElement("span");
    title.className = "report-title";
    title.append(...heading.childNodes);
    toggle.append(chevron, numberLabel, title);
    heading.append(toggle, createCopyButton("report-copy-link", "link", labels.copyLink, labels,
      () => new URL(`#${section.id}`, location.href).href));

    const body = document.createElement("div");
    body.className = "report-section-body";
    body.id = uniqueId(`${section.id}-body`);
    body.append(...[...section.childNodes].filter((node) => node !== heading));
    section.append(body);
    toggle.setAttribute("aria-controls", body.id);

    toggle.addEventListener("click", () => applyExpanded(section, !isExpanded(section)));
    body.addEventListener("beforematch", () => applyExpanded(section, true));
    applyExpanded(section, !section.hasAttribute("data-collapsed"));

    return title.textContent.trim();
  }

  function enhanceSections(sections, parentNumber, level, labels) {
    const entries = [];
    let index = 0;
    for (const section of sections) {
      if (level > MAX_LEVEL) {
        reportIssue("error", `sections deeper than ${MAX_LEVEL} levels are not supported.`, section);
        continue;
      }
      const heading = leadingHeading(section);
      if (heading === null) {
        reportIssue("error", "a <section> must start with a heading (<h2>-<h6>).", section);
        continue;
      }
      index += 1;
      const number = parentNumber === "" ? String(index) : `${parentNumber}-${index}`;
      const nested = childSections(section);
      const title = enhanceSection(section, heading, number, level, labels);
      const children = enhanceSections(nested, number, level + 1, labels);
      entries.push({ section, heading, number, title, children });
    }
    return entries;
  }

  function flatten(entries) {
    return entries.flatMap((entry) => [entry, ...flatten(entry.children)]);
  }

  function markOrderedLists(report) {
    for (const list of report.querySelectorAll("ol:not(.report-references)")) {
      if (list.parentElement?.closest("ol") !== null) {
        continue;
      }
      const level = list.closest("section[data-report-level]")?.dataset.reportLevel;
      if (level !== undefined) {
        list.dataset.reportListLevel = level;
      }
    }
  }

  function elementForHash(hash) {
    if (hash.length <= 1) {
      return null;
    }
    const rawId = hash.slice(1);
    let id = rawId;
    try {
      id = decodeURIComponent(rawId);
    } catch (error) {
      if (!(error instanceof URIError)) {
        throw error;
      }
    }
    return document.getElementById(id) ?? document.getElementById(rawId);
  }

  function captionOf(element) {
    if (element.tagName === "FIGURE") {
      return element.querySelector(":scope > figcaption");
    }
    // A table inside a captioned figure is numbered through the figure.
    if (element.parentElement?.closest("figure:has(> figcaption)") !== null) {
      return null;
    }
    return element.querySelector(":scope > caption");
  }

  // Numbers captioned figures and tables within each chapter, such as "Figure 2-1" and "Table 2-1".
  function numberCaptions(report, labels, targets) {
    const counts = new Map();
    for (const element of report.querySelectorAll("figure, table")) {
      const caption = captionOf(element);
      if (caption === null) {
        continue;
      }
      const chapter = element.closest('section[data-report-level="1"]');
      if (chapter === null) {
        reportIssue("error", "a captioned figure or table must be inside a chapter to be numbered.", element);
        continue;
      }
      const kind = element.tagName === "TABLE" || element.querySelector("table") !== null ? "table" : "figure";
      const key = `${chapter.dataset.reportNumber} ${kind}`;
      const index = (counts.get(key) ?? 0) + 1;
      counts.set(key, index);
      const text = `${labels[kind]} ${chapter.dataset.reportNumber}-${index}`;
      const label = document.createElement("span");
      label.className = "report-caption-label";
      label.textContent = text;
      caption.prepend(label, " ");
      const target = { text, className: "report-reference" };
      targets.set(element, target);
      targets.set(caption, target);
    }
  }

  // Numbers the items of every references list in document order, so citations read [1], [2], ...
  function numberReferences(report, targets) {
    const references = [];
    for (const item of report.querySelectorAll("ol.report-references > li")) {
      const number = references.length + 1;
      item.value = number;
      const citations = [];
      targets.set(item, { text: `[${number}]`, className: "report-citation", citations });
      references.push({ item, citations });
    }
    return references;
  }

  // Fills empty links to a numbered target with its label, and records the links that cite a reference.
  function fillCrossReferences(report, targets) {
    for (const link of report.querySelectorAll('a[href^="#"]')) {
      const target = elementForHash(link.getAttribute("href") ?? "");
      const entry = target === null ? undefined : targets.get(target);
      entry?.citations?.push(link);
      if (link.textContent.trim() !== "" || link.children.length > 0) {
        continue;
      }
      if (entry === undefined) {
        reportIssue("error", "an empty link must point to a numbered section, a captioned figure or table, or a reference.", link);
        continue;
      }
      link.classList.add(entry.className);
      link.textContent = entry.text;
    }
  }

  function addBacklinks(references, labels) {
    for (const { item, citations } of references) {
      if (citations.length === 0) {
        reportIssue("warning", "a reference is never cited; give it an id and link to it.", item);
        continue;
      }
      const backlinks = document.createElement("span");
      backlinks.className = "report-backlinks";
      citations.forEach((citation, index) => {
        if (citation.id === "") {
          citation.id = uniqueId(`${item.id}-citation`);
        }
        const backlink = document.createElement("a");
        backlink.href = `#${citation.id}`;
        backlink.textContent = citations.length === 1 ? "↩" : `↩${index + 1}`;
        setButtonLabel(backlink, citations.length === 1 ? labels.backToCitation : `${labels.backToCitation} ${index + 1}`);
        backlinks.append(backlink);
      });
      item.append(" ", backlinks);
    }
  }

  function addCodeCopyButtons(report, labels) {
    for (const pre of report.querySelectorAll("pre")) {
      const wrapper = document.createElement("div");
      wrapper.className = "report-code";
      pre.before(wrapper);
      wrapper.append(pre, createCopyButton("report-copy-code", "copy", labels.copyCode, labels, () => pre.textContent));
    }
  }

  function buildTocList(entries, items) {
    const list = document.createElement("ol");
    list.className = "report-toc-list";
    for (const entry of entries) {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = `#${entry.section.id}`;
      const numberLabel = document.createElement("span");
      numberLabel.className = "report-number";
      numberLabel.textContent = entry.number;
      const title = document.createElement("span");
      title.textContent = entry.title;
      link.append(numberLabel, title);
      item.append(link);
      items.push({ heading: entry.heading, link });
      if (entry.children.length > 0) {
        item.append(buildTocList(entry.children, items));
      }
      list.append(item);
    }
    return list;
  }

  function createToolButton(label, iconClass, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "report-tool";
    const icon = document.createElement("span");
    icon.className = `report-icon ${iconClass}`;
    icon.setAttribute("aria-hidden", "true");
    button.append(icon, label);
    button.addEventListener("click", onClick);
    return button;
  }

  // The table of contents starts open beside the report and closed above it in narrow windows.
  function syncTocToLayout(details) {
    const narrowLayout = window.matchMedia(NARROW_LAYOUT_QUERY);
    details.open = !narrowLayout.matches;
    narrowLayout.addEventListener("change", () => {
      details.open = !narrowLayout.matches;
    });
  }

  function buildToc(labels, entries, allEntries, items) {
    const allSections = allEntries.map((entry) => entry.section);

    const nav = document.createElement("nav");
    nav.className = "report-toc";
    nav.setAttribute("aria-label", labels.contents);
    const details = document.createElement("details");
    details.className = "report-toc-details";
    const summary = document.createElement("summary");
    summary.className = "report-toc-heading";
    summary.textContent = labels.contents;
    const tools = document.createElement("div");
    tools.className = "report-toc-tools";
    tools.append(
      createToolButton(labels.expandAll, "report-icon-expand", () => {
        allSections.forEach((section) => applyExpanded(section, true));
      }),
      createToolButton(labels.collapseAll, "report-icon-collapse", () => {
        allSections.forEach((section) => applyExpanded(section, false));
      }),
    );
    details.append(summary, tools, buildTocList(entries, items));
    nav.append(details);
    syncTocToLayout(details);
    return nav;
  }

  // A copy of the table of contents placed before the first chapter, shown only when printing.
  function addPrintToc(entries, labels) {
    if (entries.length === 0) {
      return;
    }
    const toc = document.createElement("nav");
    toc.className = "report-print-toc";
    toc.setAttribute("aria-label", labels.contents);
    const heading = document.createElement("p");
    heading.className = "report-print-toc-heading";
    heading.textContent = labels.contents;
    toc.append(heading, buildTocList(entries, []));
    entries[0].section.before(toc);
  }

  function trackActiveSection(items) {
    let isScheduled = false;

    const update = () => {
      isScheduled = false;
      let active = null;
      for (const item of items) {
        if (!(item.heading.checkVisibility?.() ?? true)) {
          continue;
        }
        if (item.heading.getBoundingClientRect().top > ACTIVE_HEADING_OFFSET) {
          break;
        }
        active = item;
      }
      for (const item of items) {
        if (item === active) {
          item.link.setAttribute("aria-current", "location");
        } else {
          item.link.removeAttribute("aria-current");
        }
      }
    };
    const schedule = () => {
      if (!isScheduled) {
        isScheduled = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    document.addEventListener("click", schedule);
    update();
  }

  function enhance(report) {
    if (!(report instanceof HTMLElement)) {
      throw new TypeError("ReportFormat.enhance expects an HTMLElement.");
    }
    if (report.dataset.reportEnhanced === "true") {
      return;
    }
    report.dataset.reportEnhanced = "true";
    const labels = labelsFor(report);
    checkReport(report);

    const entries = enhanceSections(childSections(report), "", 1, labels);
    const allEntries = flatten(entries);
    markOrderedLists(report);

    const targets = new Map();
    for (const entry of allEntries) {
      const target = { text: `${entry.number} ${entry.title}`, className: "report-reference" };
      targets.set(entry.section, target);
      targets.set(entry.heading, target);
    }
    numberCaptions(report, labels, targets);
    const references = numberReferences(report, targets);
    fillCrossReferences(report, targets);
    addBacklinks(references, labels);
    addCodeCopyButtons(report, labels);
    addPrintToc(entries, labels);

    const layout = document.createElement("div");
    layout.className = "report-layout";
    report.before(layout);
    const items = [];
    const nav = buildToc(labels, entries, allEntries, items);
    layout.append(nav, report);
    trackActiveSection(items);
  }

  function enhanceAll() {
    document.querySelectorAll(".report").forEach(enhance);
    // Opening a link to a collapsed section expands it before the browser scrolls to it.
    document.addEventListener("click", (event) => {
      const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
      const target = link === null ? null : elementForHash(link.getAttribute("href") ?? "");
      if (target !== null) {
        reveal(target);
      }
    });
    // Browsers without hidden="until-found" scroll to a fragment reached in other ways, such as history
    // navigation, before the section is expanded.
    window.addEventListener("hashchange", () => {
      const target = elementForHash(location.hash);
      if (target !== null && reveal(target)) {
        target.scrollIntoView();
      }
    });
    const initialTarget = elementForHash(location.hash);
    if (initialTarget !== null) {
      reveal(initialTarget);
      initialTarget.scrollIntoView();
    }
    if (new URLSearchParams(location.search).has(CHECK_PARAMETER)) {
      writeCheckResults();
    }
  }

  function writeCheckResults() {
    const output = document.createElement("pre");
    output.id = "report-check-results";
    output.hidden = true;
    const lines = issues.map((issue) => `${issue.level}: ${issue.message}\n    at ${issue.location}`);
    output.textContent = `\n${lines.join("\n")}\n`;
    document.body.append(output);
  }

  window.ReportFormat = { enhance, setExpanded, revealElement };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", enhanceAll);
  } else {
    enhanceAll();
  }
})();
