# tests

## Overview

Browser tests for `report.js` and `report.css`, and tests for `tools/check.sh`. The browser tests build reports in a real page, so they also check the CSS that each feature relies on.

## Components

| Component | Description |
|---|---|
| [index.html](index.html) | Test page that loads the library and the tests, and shows the results. |
| [report.test.js](report.test.js) | Test cases and a minimal runner that reports to the page. |
| [check-fixture.html](check-fixture.html) | Report with known mistakes that `tools/check.sh` must report. |
| [run.sh](run.sh) | Runs the test page in headless Chrome and the `tools/check.sh` tests, and fails when a test fails. Set `CHROME` to use another browser binary. |
