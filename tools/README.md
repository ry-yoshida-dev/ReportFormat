# tools

## Overview

Command-line tools for checking reports written in this format.

## Components

| Component | Description |
|---|---|
| [check.sh](check.sh) | Opens a report in headless Chrome and prints the errors and warnings `report.js` finds in its structure. Exits non-zero when there are errors. Run with `--help` for details. |

## Examples

```sh
tools/check.sh example.html
```
