# ReportFormat

## Overview

A format for HTML reports written by AI agents. The agent writes plain semantic HTML, and `report.css` and `report.js` turn it into a report with:

- Chapter, section, and subsection numbers in the form `1`, `1-1`, `1-1-1`.
- A table of contents on the left that links to every chapter, section, and subsection.
- Ribbon headings that collapse and expand each chapter, section, and subsection.
- Ordered list markers that show which level a list belongs to: chapter `[1]`, section `(1)`, subsection `1)`.
- Figure and table numbers within each chapter, such as `Figure 2-1`.
- Cross-references: an empty link to a section, figure, table, or reference is filled with its number.
- Numbered references with links back to where they are cited.
- Callouts for notes, tips, important points, and warnings.
- Buttons that copy a link to a section and the text of a code block.
- A print layout with its own table of contents and optional page breaks between chapters.
- A checker, [tools/check.sh](tools/check.sh), that prints the mistakes in a report's structure.

Use [TableFormat](https://github.com/ry-yoshida-dev/TableFormat) alongside it for tables.

## Installation

No build or dependencies. Use one of:

- Load a tagged release from jsDelivr:

  ```html
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/ry-yoshida-dev/ReportFormat@v0.1.0/report.css">
  <script src="https://cdn.jsdelivr.net/gh/ry-yoshida-dev/ReportFormat@v0.1.0/report.js" defer></script>
  ```

- Copy [report.css](report.css) and [report.js](report.js) next to the report.
- Paste their contents into a `<style>` and a `<script>` element so the report is a single file.

## Usage

```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Title</title>
  <link rel="stylesheet" href="report.css">
  <script src="report.js" defer></script>
</head>
<body>
  <article class="report">
    <h1>Title</h1>
    <section>
      <h2>Chapter</h2>
      <ol><li>Shown as [1]</li></ol>
      <p>See <a href="#details"></a>.</p>
      <section>
        <h3>Section</h3>
        <section id="details">
          <h4>Subsection</h4>
        </section>
      </section>
    </section>
  </article>
</body>
</html>
```

Check a finished report with `tools/check.sh report.html` (requires Google Chrome). See [docs/authoring.md](docs/authoring.md) for the full markup rules, [docs/api.md](docs/api.md) for the script API, and [example.html](example.html) for a complete report.

## Development

Run the browser tests in headless Chrome with [tests/run.sh](tests/run.sh), or open [tests/index.html](tests/index.html) in a browser.
