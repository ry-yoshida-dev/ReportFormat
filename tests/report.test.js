// Browser tests for report.js and report.css. Results are written to #results and to body[data-status].
(async () => {
  "use strict";

  const tests = [];
  const test = (name, run) => tests.push({ name, run });

  function assertEqual(actual, expected, message = "") {
    const actualText = JSON.stringify(actual);
    const expectedText = JSON.stringify(expected);
    if (actualText !== expectedText) {
      throw new Error(`${message} expected ${expectedText}, got ${actualText}`);
    }
  }

  function assertThrows(run, errorType) {
    try {
      run();
    } catch (error) {
      assertEqual(error instanceof errorType, true, `${error}`);
      return;
    }
    throw new Error(`expected a ${errorType.name}`);
  }

  function render(html) {
    const fixture = document.getElementById("fixture");
    fixture.innerHTML = html;
    const report = fixture.querySelector(".report");
    ReportFormat.enhance(report);
    return report;
  }

  // Runs `run` and returns the messages it wrote to console.warn and console.error.
  function captureConsole(run) {
    const messages = { warn: [], error: [] };
    const original = { warn: console.warn, error: console.error };
    console.warn = (message) => messages.warn.push(message);
    console.error = (message) => messages.error.push(message);
    try {
      run();
    } finally {
      console.warn = original.warn;
      console.error = original.error;
    }
    return messages;
  }

  const settle = () => new Promise((resolve) => setTimeout(resolve, 50));
  const isHidden = (section) => section.querySelector(":scope > .report-section-body").hidden !== false;
  const toggleOf = (section) => section.querySelector(":scope > .report-heading > .report-toggle");

  const NESTED = `<article class="report"><h1>T</h1>
    <section><h2>A</h2><ol><li>x</li><li>y<ol><li>z</li></ol></li></ol>
      <section><h3>A1</h3><ol><li>x</li></ol>
        <section id="deep"><h4>A1a</h4><ol><li>x</li></ol></section>
      </section>
    </section>
    <section data-collapsed><h2>B</h2><section><h3>B1</h3><p id="inside">text</p></section></section>
  </article>`;

  test("numbers sections and gives them ids", () => {
    const report = render(NESTED);
    const sections = [...report.querySelectorAll("section")];
    assertEqual(sections.map((section) => section.dataset.reportNumber), ["1", "1-1", "1-1-1", "2", "2-1"]);
    assertEqual(sections.map((section) => section.id), ["section-1", "section-1-1", "deep", "section-2", "section-2-1"]);
    assertEqual(report.querySelector("h2 .report-number").textContent, "1");
  });

  test("builds a table of contents that links to every section", () => {
    const report = render(NESTED);
    const links = [...report.parentElement.querySelectorAll(".report-toc .report-toc-list a")];
    assertEqual(links.map((link) => link.getAttribute("href")), ["#section-1", "#section-1-1", "#deep", "#section-2", "#section-2-1"]);
    assertEqual(links[2].textContent, "1-1-1A1a");
  });

  test("marks ordered lists by the level of the section that contains them", () => {
    const report = render(NESTED);
    const styles = [...report.querySelectorAll("ol:not(.report-toc-list)")].map((list) => getComputedStyle(list).listStyleType);
    assertEqual(styles, ["report-bracketed", "lower-alpha", "report-parenthesized", "report-right-parenthesized"]);
  });

  test("styles headings by level", () => {
    const report = render(NESTED);
    const sizes = ["h2", "h3", "h4"].map((tag) => getComputedStyle(report.querySelector(tag)).fontSize);
    assertEqual(sizes, ["24px", "20px", "17px"]);
  });

  test("keeps sections clear of the top edge when scrolled to", () => {
    const report = render(NESTED);
    assertEqual(getComputedStyle(report.querySelector("section")).scrollMarginTop, "16px");
  });

  test("collapses data-collapsed sections without leaving space, and toggles them", () => {
    const report = render(NESTED);
    const section = report.querySelector("#section-2");
    const body = section.querySelector(":scope > .report-section-body");
    assertEqual(isHidden(section), true);
    assertEqual(toggleOf(section).getAttribute("aria-expanded"), "false");
    assertEqual(getComputedStyle(body).paddingTop, "0px");
    assertEqual(body.getBoundingClientRect().height, 0);
    toggleOf(section).click();
    assertEqual(isHidden(section), false);
    assertEqual(toggleOf(section).getAttribute("aria-expanded"), "true");
    assertEqual(getComputedStyle(body).paddingTop, "8px");
  });

  test("expands and collapses every section from the table of contents", () => {
    const report = render(NESTED);
    const [expandAll, collapseAll] = report.parentElement.querySelectorAll(".report-tool");
    collapseAll.click();
    assertEqual([...report.querySelectorAll("section")].every(isHidden), true);
    expandAll.click();
    assertEqual([...report.querySelectorAll("section")].some(isHidden), false);
  });

  test("opens the table of contents beside the report and closes it above", () => {
    const report = render(NESTED);
    const details = report.parentElement.querySelector(".report-toc-details");
    assertEqual(details.open, !matchMedia("(max-width: 56rem)").matches);
  });

  test("adds a suffix when the generated id is taken", () => {
    const report = render(`<p id="section-1"></p><article class="report"><h1>T</h1><section><h2>A</h2></section></article>`);
    const section = report.querySelector("section");
    assertEqual(section.id, "section-1--2");
    assertEqual(section.querySelector(".report-section-body").id, "section-1--2-body");
  });

  test("fills empty links with the number and title of their section", () => {
    const report = render(`<article class="report"><h1>T</h1>
      <section><h2>A</h2><p><a id="to-section" href="#method"></a> <a id="to-heading" href="#method-heading"></a> <a id="kept" href="#method">see</a></p>
        <section id="method"><h3 id="method-heading">Method <code>x</code></h3></section>
      </section></article>`);
    assertEqual(report.querySelector("#to-section").textContent, "1-1 Method x");
    assertEqual(report.querySelector("#to-heading").textContent, "1-1 Method x");
    assertEqual(report.querySelector("#kept").textContent, "see");
  });

  test("reports empty links that do not point to a section", () => {
    const messages = captureConsole(() => render(`<article class="report"><h1>T</h1>
      <section><h2>A</h2><p id="target"></p><a href="#target"></a><a href="#missing"></a></section></article>`));
    assertEqual(messages.error.length, 2);
  });

  test("numbers captioned figures and tables within each chapter, and fills links to them", () => {
    const report = render(`<article class="report"><h1>T</h1>
      <section><h2>A</h2><figure id="f1"><img alt=""><figcaption>One</figcaption></figure><figure><img alt=""></figure></section>
      <section><h2>B</h2>
        <section><h3>B1</h3><figure><img alt=""><figcaption>Two</figcaption></figure>
          <figure id="t1"><figcaption id="t1-caption">Data</figcaption><table><tr><td>1</td></tr></table></figure>
          <table id="t2"><caption>More</caption><tr><td>2</td></tr></table>
          <p><a id="to-figure" href="#f1"></a> <a id="to-table" href="#t2"></a> <a id="to-caption" href="#t1-caption"></a></p>
        </section>
      </section></article>`);
    const labels = [...report.querySelectorAll(".report-caption-label")].map((label) => label.textContent);
    assertEqual(labels, ["Figure 1-1", "Figure 2-1", "Table 2-1", "Table 2-2"]);
    assertEqual(report.querySelector("#t1 figcaption").textContent, "Table 2-1 Data");
    assertEqual(["#to-figure", "#to-table", "#to-caption"].map((id) => report.querySelector(id).textContent),
      ["Figure 1-1", "Table 2-2", "Table 2-1"]);
  });

  test("labels figures in the language of the report", () => {
    const report = render(`<article class="report" lang="ja"><h1>T</h1>
      <section><h2>A</h2><figure><img alt=""><figcaption>x</figcaption></figure></section></article>`);
    assertEqual(report.querySelector(".report-caption-label").textContent, "図 1-1");
  });

  test("reports captioned figures outside a chapter", () => {
    const messages = captureConsole(() => render(`<article class="report"><h1>T</h1>
      <figure><img alt=""><figcaption>x</figcaption></figure></article>`));
    assertEqual(messages.error.length, 1);
  });

  test("numbers references, fills citations, and links back to them", () => {
    let report;
    const messages = captureConsole(() => {
      report = render(`<article class="report"><h1>T</h1>
        <section><h2>A</h2><ol><li>item</li></ol><p><a id="c1" href="#smith"></a><a href="#lee"></a><a href="#smith">Smith</a></p></section>
        <section><h2>References</h2><ol class="report-references">
          <li id="smith">Smith</li><li id="lee">Lee</li><li id="unused">Unused</li></ol></section></article>`);
    });
    assertEqual(report.querySelector("#c1").textContent, "[1]");
    assertEqual(report.querySelector('a[href="#lee"]').textContent, "[2]");
    const references = report.querySelector(".report-references");
    assertEqual(getComputedStyle(references).listStyleType, "report-bracketed");
    assertEqual(references.dataset.reportListLevel, undefined);
    const backlinks = [...report.querySelectorAll("#smith .report-backlinks a")];
    assertEqual(backlinks.map((link) => link.getAttribute("href")), ["#c1", "#smith-citation"]);
    assertEqual(report.querySelector("#lee .report-backlinks a").getAttribute("aria-label"), "Back to citation");
    assertEqual(messages.warn.length, 1, "uncited reference");
  });

  test("styles callouts by kind and labels them in the language of the report", () => {
    const report = render(`<article class="report" lang="ja"><h1>T</h1>
      <section><h2>A</h2><aside class="warning"><p>x</p></aside><aside><p>y</p></aside></section></article>`);
    const [warning, note] = report.querySelectorAll("aside");
    assertEqual(getComputedStyle(warning, "::before").content, '"警告"');
    assertEqual(getComputedStyle(note, "::before").content, '"注記"');
    assertEqual(getComputedStyle(warning).borderLeftColor !== getComputedStyle(note).borderLeftColor, true);
  });

  test("adds copy buttons to headings and code blocks", () => {
    const report = render(`<article class="report"><h1>T</h1>
      <section id="intro"><h2>A</h2><pre><code>print(1)</code></pre></section></article>`);
    const linkButton = report.querySelector("#intro > .report-heading > .report-copy-link");
    assertEqual(linkButton.getAttribute("aria-label"), "Copy link to this section");
    assertEqual(linkButton.title, "Copy link to this section");
    const code = report.querySelector(".report-code");
    assertEqual([...code.children].map((child) => child.className || child.tagName), ["PRE", "report-copy report-copy-code"]);
    assertEqual(report.querySelector("pre").textContent, "print(1)");
  });

  test("places a print-only table of contents before the first chapter", () => {
    const report = render(NESTED);
    const toc = report.querySelector(".report-print-toc");
    assertEqual(toc.nextElementSibling, report.querySelector("#section-1"));
    assertEqual(getComputedStyle(toc).display, "none");
    assertEqual(toc.querySelectorAll("a").length, 5);
  });

  test("reports duplicate ids, missing alt text, and typed heading numbers", () => {
    const messages = captureConsole(() => render(`<article class="report"><h1>T</h1>
      <section><h2>1. Intro</h2><p id="x"></p><p id="x"></p><img src="data:,"></section>
      <section><h2>第2章 Body</h2></section><section><h2>2026年の結果</h2></section><section><h2>1.5倍の改善</h2></section></article>`));
    assertEqual(messages.error.length, 1, "errors");
    assertEqual(messages.warn.length, 3, "warnings");
  });

  test("reports mistakes in the section structure", () => {
    const messages = captureConsole(() => render(`<article class="report"><h1>T</h1>
      <section><h3>Wrong tag</h3>
        <section><h3><a href="#x">Link</a></h3>
          <section><h4>OK</h4><section><h5>Too deep</h5></section></section>
        </section>
      </section>
      <section><p>No heading</p></section></article>`));
    assertEqual(messages.warn.length, 1, "warnings");
    assertEqual(messages.error.length, 3, "errors");
    assertEqual(messages.error.every((message) => message.startsWith("ReportFormat:")), true);
  });

  test("validates the arguments of the script API", () => {
    const report = render(NESTED);
    assertThrows(() => ReportFormat.enhance(null), TypeError);
    assertThrows(() => ReportFormat.setExpanded(document.createElement("section"), true), TypeError);
    assertThrows(() => ReportFormat.setExpanded(report.querySelector("section"), "yes"), TypeError);
    assertThrows(() => ReportFormat.revealElement("inside"), TypeError);
    ReportFormat.setExpanded(report.querySelector("#section-1"), false);
    assertEqual(isHidden(report.querySelector("#section-1")), true);
  });

  test("reveals every section that contains an element", () => {
    const report = render(NESTED);
    ReportFormat.setExpanded(report.querySelector("#section-2-1"), false);
    assertEqual(ReportFormat.revealElement(report.querySelector("#inside")), true);
    assertEqual(isHidden(report.querySelector("#section-2")) || isHidden(report.querySelector("#section-2-1")), false);
    assertEqual(ReportFormat.revealElement(report.querySelector("#inside")), false);
  });

  test("expands a collapsed section when a link to it is clicked, even with a malformed hash", () => {
    const report = render(`<article class="report"><h1>T</h1>
      <section data-collapsed><h2>A</h2><p id="100%">text</p></section>
      <section><h2>B</h2><a id="link" href="#100%">go</a></section></article>`);
    const errors = [];
    const onError = (event) => errors.push(event.message);
    window.addEventListener("error", onError);
    report.querySelector("#link").click();
    window.removeEventListener("error", onError);
    assertEqual(errors, []);
    assertEqual(isHidden(report.querySelector("section")), false);
  });

  // Chrome reveals hidden="until-found" content itself here; report.js covers browsers that do not.
  test("expands a collapsed section when the hash changes", async () => {
    const report = render(`<article class="report"><h1>T</h1>
      <section data-collapsed><h2>A</h2><p id="hash-target">text</p></section></article>`);
    location.hash = "#hash-target";
    await settle();
    assertEqual(isHidden(report.querySelector("section")), false);
    history.replaceState(null, "", location.pathname);
  });

  const lines = [];
  let failures = 0;
  for (const { name, run } of tests) {
    try {
      await run();
      lines.push(`ok   ${name}`);
    } catch (error) {
      failures += 1;
      lines.push(`FAIL ${name}: ${error.message}`);
    }
  }
  document.getElementById("fixture").innerHTML = "";
  lines.push(`${tests.length - failures} passed, ${failures} failed`);
  document.getElementById("results").textContent = lines.join("\n");
  document.body.dataset.status = failures === 0 ? "passed" : "failed";
})();
