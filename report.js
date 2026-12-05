// ReportFormat: turns a semantic HTML report into a numbered, collapsible document with a table of contents.
(() => {
  "use strict";

  const MAX_LEVEL = 3;
  const HEADING_PATTERN = /^H[2-6]$/;
  const INTERACTIVE_SELECTOR = "a[href], button, input, select, textarea, details, [tabindex]";
  const ACTIVE_HEADING_OFFSET = 96;
  // Must match the narrow-window breakpoint in report.css.
  const NARROW_LAYOUT_QUERY = "(max-width: 56rem)";

  const LABELS = {
    en: { contents: "Contents", expandAll: "Expand all", collapseAll: "Collapse all" },
    ja: { contents: "目次", expandAll: "すべて展開", collapseAll: "すべて折りたたむ" },
  };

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
      console.warn(`ReportFormat: a level ${level} section should start with <${expectedTag.toLowerCase()}>, not <${heading.tagName.toLowerCase()}>.`, heading);
    }
    if (heading.querySelector(INTERACTIVE_SELECTOR) !== null) {
      console.error("ReportFormat: a section heading must not contain links or other interactive content, because it becomes a button.", heading);
    }
  }

  function enhanceSection(section, heading, number, level) {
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
    heading.append(toggle);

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

  function enhanceSections(sections, parentNumber, level) {
    const entries = [];
    let index = 0;
    for (const section of sections) {
      if (level > MAX_LEVEL) {
        console.error(`ReportFormat: sections deeper than ${MAX_LEVEL} levels are not supported.`, section);
        continue;
      }
      const heading = leadingHeading(section);
      if (heading === null) {
        console.error("ReportFormat: a <section> must start with a heading (<h2>-<h6>).", section);
        continue;
      }
      index += 1;
      const number = parentNumber === "" ? String(index) : `${parentNumber}-${index}`;
      const nested = childSections(section);
      const title = enhanceSection(section, heading, number, level);
      const children = enhanceSections(nested, number, level + 1);
      entries.push({ section, heading, number, title, children });
    }
    return entries;
  }

  function flatten(entries) {
    return entries.flatMap((entry) => [entry, ...flatten(entry.children)]);
  }

  function markOrderedLists(report) {
    for (const list of report.querySelectorAll("ol")) {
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

  // Empty links to a section, or to its heading, are filled with the section's number and title.
  function fillCrossReferences(report, allEntries) {
    const entryBySection = new Map(allEntries.map((entry) => [entry.section, entry]));
    for (const link of report.querySelectorAll('a[href^="#"]')) {
      if (link.textContent.trim() !== "" || link.children.length > 0) {
        continue;
      }
      const target = elementForHash(link.getAttribute("href") ?? "");
      const section = target?.closest("section[data-report-level]") ?? null;
      const entry = section === null ? undefined : entryBySection.get(section);
      if (entry === undefined || (target !== entry.section && target !== entry.heading)) {
        console.error("ReportFormat: an empty link must point to a numbered section or its heading.", link);
        continue;
      }
      link.classList.add("report-reference");
      link.textContent = `${entry.number} ${entry.title}`;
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

  function buildToc(report, entries, allEntries, items) {
    const labels = labelsFor(report);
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

    const entries = enhanceSections(childSections(report), "", 1);
    const allEntries = flatten(entries);
    markOrderedLists(report);
    fillCrossReferences(report, allEntries);

    const layout = document.createElement("div");
    layout.className = "report-layout";
    report.before(layout);
    const items = [];
    const nav = buildToc(report, entries, allEntries, items);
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
  }

  window.ReportFormat = { enhance, setExpanded, revealElement };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", enhanceAll);
  } else {
    enhanceAll();
  }
})();
