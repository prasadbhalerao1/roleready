# Third-party notices

RoleReady is MIT-licensed (see [LICENSE](LICENSE)). It ships or runs the open-source software listed below. Each
package keeps its own license; the full texts are in that package's repository and in `node_modules/<package>/` after
`npm ci`. Development-only tools (test runners, linters, build tools) are not distributed and are not listed.

Versions were read from the installed packages on 2026-12-08.

## Shipped to the browser

| Package | Version | License | Source |
|---|---|---|---|
| react, react-dom | 19.3.1 | MIT | https://github.com/react/react |
| wouter | 3.13.0 | Unlicense | https://github.com/molefrog/wouter |
| zustand | 5.1.0 | MIT | https://github.com/pmndrs/zustand |
| zod | 4.6.7 | MIT | https://github.com/colinhacks/zod |
| @radix-ui/react-dialog | 1.3.3 | MIT | https://github.com/radix-ui/primitives |
| @radix-ui/react-tabs | 1.2.3 | MIT | https://github.com/radix-ui/primitives |
| lucide-react | 1.88.0 | ISC | https://github.com/lucide-icons/lucide |
| pdfjs-dist | 6.5.438 | Apache-2.0 | https://github.com/mozilla/pdf.js |
| tesseract.js | 7.0.0 | Apache-2.0 | https://github.com/naptha/tesseract.js |
| tesseract.js-core (WASM OCR engine, self-hosted under `/ocr`) | 7.0.0 | Apache-2.0 | https://github.com/naptha/tesseract.js-core |
| @tesseract.js-data/eng (English OCR model, self-hosted under `/ocr`) | 1.0.0 | MIT | https://github.com/naptha/tesseract.js |

## Fonts

| Font | Package | License | Source |
|---|---|---|---|
| Geist | @fontsource-variable/geist 5.3.1 | SIL Open Font License 1.1 | https://github.com/fontsource/font-files |
| Fraunces | @fontsource-variable/fraunces 5.3.1 | SIL Open Font License 1.1 | https://github.com/fontsource/font-files |

## Server (API function)

| Package | Version | License | Source |
|---|---|---|---|
| hono | 4.13.23 | MIT | https://github.com/honojs/hono |
| @hono/node-server | 2.1.11 | MIT | https://github.com/honojs/node-server |
| @google/genai | 3.7.0 | Apache-2.0 | https://github.com/googleapis/js-genai |
| zod | 4.6.7 | MIT | https://github.com/colinhacks/zod |

## Data and services

- **GitHub REST and GraphQL APIs:** public repository metadata and file contents are read at request time and are
  not redistributed. Use is subject to the GitHub Terms of Service.
- **Google Gemini API:** used only for job-description extraction and the briefing, when a key is configured.
- **Learning resources** linked from skills belong to their publishers. RoleReady stores only a title, the provider name, a short note of its own and the URL; no content is copied.
