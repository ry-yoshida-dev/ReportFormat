# tests

## Overview

Browser tests for `report.js` and `report.css`. They build reports in a real page, so they also check the CSS that each feature relies on.

## Components

| Component | Description |
|---|---|
| [index.html](index.html) | Test page that loads the library and the tests, and shows the results. |
| [report.test.js](report.test.js) | Test cases and a minimal runner that reports to the page. |
| [run.sh](run.sh) | Runs the test page in headless Chrome and fails when a test fails. Set `CHROME` to use another browser binary. |
