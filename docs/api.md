# Script API

`report.js` enhances every `.report` element when the page loads, so most reports need no script of their own. For reports added or changed by script, it exposes `window.ReportFormat`:

| Function | Description |
|---|---|
| `enhance(report)` | Enhances one report element. Calling it again on the same element does nothing. Throws `TypeError` unless `report` is an `HTMLElement`. |
| `setExpanded(section, shouldExpand)` | Expands (`true`) or collapses (`false`) one section. Throws `TypeError` unless `section` is a `<section>` numbered by `enhance` and `shouldExpand` is a boolean. |
| `revealElement(element)` | Expands every section that contains `element`, including the element itself when it is a section. Returns `true` if any of them was collapsed. Throws `TypeError` unless `element` is an `Element`. |

## Examples

```js
const report = document.querySelector("#generated-report");
ReportFormat.enhance(report);
ReportFormat.revealElement(document.getElementById("results"));
```
