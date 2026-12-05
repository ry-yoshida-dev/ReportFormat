# Authoring Rules

Rules for writing a report in this format. Write only the structure below; numbering, the table of contents, collapsing, and cross-reference text are added by `report.js`. Do not type section numbers or list markers by hand.

Mistakes in the structure are reported in the browser console as errors or warnings prefixed with `ReportFormat:`.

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
- Use the heading tag for the level shown above. Another heading tag still works but is reported as a warning.
- Do not put links or other interactive content in a heading: the heading becomes the button that collapses the section.
- Do not nest deeper than subsections. Deeper sections are reported as errors and left unnumbered and out of the table of contents.
- Add `data-collapsed` to a `<section>` to show it collapsed on load.
- Give a `<section>` an `id` to link to it. Without one, it gets `section-<number>`, such as `section-2-1`, which changes when sections are added before it. If that id is already taken, `--2`, `--3`, and so on are appended.

## Links and Cross-References

- Links to a collapsed section, or to anything inside one, expand it.
- An empty link to a section or to its heading, such as `<a href="#method"></a>`, is filled with the section's number and title, such as `2-1 Method`. An empty link to anything else is reported as an error.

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

Paragraphs, links, `<code>`, `<pre>`, `<blockquote>`, `<figure>`, and images are styled. For tables, use [TableFormat](https://github.com/ry-yoshida-dev/TableFormat).

## Customization

Override the CSS custom properties defined on `:root` in `report.css`, such as `--report-accent` and `--report-sidebar-width`.

## Behavior

- Printing expands every section, keeps the ribbon colors, and leaves out the table of contents.
- The browser's find-in-page also searches collapsed sections and expands the one it matches (in browsers that support `hidden="until-found"`).
- In narrow windows, the table of contents moves above the report and starts closed; its heading opens it.
