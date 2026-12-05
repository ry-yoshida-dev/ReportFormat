# Authoring Rules

Rules for writing a report in this format. Write only the structure below; numbering, the table of contents, collapsing, and cross-reference text are added by `report.js`. Do not type section numbers or list markers by hand.

Mistakes in the structure are reported in the browser console as errors or warnings prefixed with `ReportFormat:`. Run [tools/check.sh](../tools/check.sh) on a finished report to print them without opening a browser; it exits non-zero when there are errors.

## Document

- Load `report.css` and `report.js` in `<head>`, either linked or pasted inline. Load `report.js` with `defer` or at the end of `<body>`.
- Include `<meta name="viewport" content="width=device-width, initial-scale=1">` so the narrow-window layout applies on phones.
- Set `lang` on `<html>`. With `lang="ja"`, the table of contents and its buttons are labeled in Japanese; otherwise in English.
- Put the whole report in one `<article class="report">`. Start it with an `<h1>` title, followed by optional front matter such as the date.

## Chapters, Sections, and Subsections

| Level | Markup | Number |
|---|---|---|
| Chapter | `<section>` directly inside the article, starting with `<h2>` | `1`, `2` |
| Section | `<section>` directly inside a chapter, starting with `<h3>` | `1-1`, `1-2` |
| Subsection | `<section>` directly inside a section, starting with `<h4>` | `1-1-1`, `1-1-2` |

- The heading must be the first element of its `<section>`. A `<section>` without one is reported as an error and left unnumbered.
- Do not type numbers into headings, such as `1.`, `2-1`, or `第1章`. They are reported as warnings.
- Use the heading tag for the level shown above. Another heading tag still works but is reported as a warning.
- Do not put links or other interactive content in a heading: the heading becomes the button that collapses the section.
- Do not nest deeper than subsections. Deeper sections are reported as errors and left unnumbered and out of the table of contents.
- Add `data-collapsed` to a `<section>` to show it collapsed on load.
- Give a `<section>` an `id` to link to it. Without one, it gets `section-<number>`, such as `section-2-1`, which changes when sections are added before it. If that id is already taken, `--2`, `--3`, and so on are appended.

## Links and Cross-References

- Links to a collapsed section, or to anything inside one, expand it.
- An empty link, such as `<a href="#method"></a>`, is filled with the label of its target:

  | Target | Filled with |
  |---|---|
  | A section or its heading | Its number and title, such as `2-1 Method` |
  | A captioned figure or table, or its caption | Its label, such as `Figure 2-1` |
  | An item of a references list | Its number, such as `[1]` |

  An empty link to anything else is reported as an error.
- Every `id` must be unique. A repeated one is reported as an error.

## Figures and Tables

- A `<figure>` with a `<figcaption>`, or a `<table>` with a `<caption>`, is numbered within its chapter: `Figure 2-1`, `Table 2-1` (`図 2-1`, `表 2-1` with `lang="ja"`). The label is added to the start of the caption.
- A `<figure>` that contains a `<table>` is numbered as a table. Put the `<figcaption>` before the table to show the caption above it.
- Figures and tables without a caption are not numbered. A captioned one outside every chapter is reported as an error.
- Give every `<img>` an `alt` attribute (`alt=""` for decorative images). A missing one is reported as a warning.

## References

Put sources and footnotes in `<ol class="report-references">`, usually in a final chapter, and cite each item with an empty link to its `id`:

```html
<p>The method follows earlier work<a href="#ref-smith"></a>.</p>
...
<ol class="report-references">
  <li id="ref-smith">Smith, Title, 2024.</li>
</ol>
```

- Items are numbered `[1]`, `[2]`, ... in document order, across every references list in the report.
- Each item links back to every place that cites it.
- An item that is never cited is reported as a warning.

## Callouts

Use `<aside>` for a note set apart from the text. Its class sets the kind and the label shown above it:

| Class | Label | Use for |
|---|---|---|
| none or `note` | Note / 注記 | Supplementary information |
| `tip` | Tip / ヒント | Advice |
| `important` | Important / 重要 | Conclusions and key findings |
| `warning` | Warning / 警告 | Risks and caveats |

## Ordered Lists

An `<ol>` takes its markers from the level of the section that contains it:

| Contained in | Markers |
|---|---|
| Chapter | `[1]` `[2]` `[3]` |
| Section | `(1)` `(2)` `(3)` |
| Subsection | `1)` `2)` `3)` |

- Nested lists inside a list use `a.` `b.` `c.`, then `i.` `ii.` `iii.`.
- `<ul>` keeps ordinary bullets.

## Other Content

Paragraphs, links, `<code>`, `<pre>`, `<blockquote>`, `<figure>`, images, `<dl>`, `<details>`, `<hr>`, `<kbd>`, and `<mark>` are styled. For the look of tables, use [TableFormat](https://github.com/ry-yoshida-dev/TableFormat).

## Customization

Override the CSS custom properties defined on `:root` in `report.css`, such as `--report-accent`, `--report-sidebar-width`, and the callout colors such as `--report-warning`.

## Behavior

- Each heading has a button that copies a link to its section, and each `<pre>` has a button that copies its text. They appear on hover or keyboard focus.
- Printing expands every section, keeps the ribbon and callout colors, leaves out the side table of contents and the buttons, and prints a table of contents before the first chapter. Add `data-print-chapter-break` to the `<article>` to start each chapter on a new page.
- The browser's find-in-page also searches collapsed sections and expands the one it matches (in browsers that support `hidden="until-found"`).
- In narrow windows, the table of contents moves above the report and starts closed; its heading opens it.
