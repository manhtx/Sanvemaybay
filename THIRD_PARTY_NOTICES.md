# Third-Party Software Notices

This document lists the direct npm dependencies declared in `package.json` (67 direct packages across `dependencies` and `devDependencies`, plus 2 optional `peerDependencies`) and preserves their license and copyright notices, closing `docs/factory/LEGAL_REVIEW.md` Open Risk **R7**.

License metadata was inspected directly from `node_modules/<package>/package.json`, `LICENSE*`, and `NOTICE*` files.

---

## Summary by License (Direct `package.json` Dependencies)

| License | Count | Packages |
|---|---|---|
| **Apache-2.0** | 4 | `@playwright/test`, `class-variance-authority`, `typescript`, `web-vitals` |
| **ISC** | 2 | `canvas-confetti`, `lucide-react` |
| **MIT** | 61 | All remaining direct `dependencies` and `devDependencies` (see Section 3) |
| **Optional `peerDependencies` (MIT)** | 2 | `react`, `react-dom` |

---

## 1. Apache-2.0 Direct Dependencies

### `@playwright/test` (`1.62.1`, `devDependencies`)
- **License:** Apache-2.0
- **Copyright / Author:** Microsoft Corporation
- **`NOTICE` file (`node_modules/@playwright/test/NOTICE`):**
  > Playwright  
  > Copyright (c) Microsoft Corporation
  >
  > This software contains code derived from the Puppeteer project (https://github.com/puppeteer/puppeteer),  
  > available under the Apache 2.0 license (https://github.com/puppeteer/puppeteer/blob/master/LICENSE).

### `class-variance-authority` (`0.7.1`, `dependencies`)
- **License:** Apache-2.0
- **Author:** Joe Bell (https://joebell.co.uk)
- **License File:** `node_modules/class-variance-authority/LICENSE` (Apache License, Version 2.0)

### `typescript` (`5.9.3`, `devDependencies`)
- **License:** Apache-2.0
- **Author:** Microsoft Corp.
- **License File:** `node_modules/typescript/LICENSE.txt` (Apache License, Version 2.0)

### `web-vitals` (`6.1.1`, `dependencies`)
- **License:** Apache-2.0
- **Author:** Philip Walton
- **License File:** `node_modules/web-vitals/LICENSE` (Apache License, Version 2.0)

<details>
<summary>Apache License, Version 2.0 (Standard Terms)</summary>

```text
Apache License
Version 2.0, January 2004
http://www.apache.org/licenses/

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

</details>

---

## 2. ISC Direct Dependencies

### `canvas-confetti` (`1.9.4`, `dependencies`)
- **License:** ISC
- **Copyright Notice (`node_modules/canvas-confetti/LICENSE`):**
  > Copyright (c) 2020, Kiril Vatev

### `lucide-react` (`0.487.0`, `dependencies`)
- **License:** ISC
- **Copyright Notice (`node_modules/lucide-react/LICENSE`):**
  > Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.

```text
ISC License

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

---

## 3. MIT Direct Dependencies (61 Packages)

| Package | Version | Section | Copyright / Author |
|---|---|---|---|
| `@eslint/js` | `9.39.5` | `devDependencies` | Copyright OpenJS Foundation and other contributors, `<www.openjsf.org>` |
| `@popperjs/core` | `2.11.8` | `dependencies` | Copyright (c) 2019 Federico Zivolo |
| `@radix-ui/react-accordion` | `1.2.3` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-alert-dialog` | `1.1.6` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-aspect-ratio` | `1.1.2` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-avatar` | `1.1.3` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-checkbox` | `1.1.4` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-collapsible` | `1.1.3` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-context-menu` | `2.2.6` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-dialog` | `1.1.6` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-dropdown-menu` | `2.1.6` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-hover-card` | `1.1.6` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-label` | `2.1.2` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-menubar` | `1.1.6` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-navigation-menu` | `1.2.5` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-popover` | `1.1.6` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-progress` | `1.1.2` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-radio-group` | `1.2.3` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-scroll-area` | `1.2.3` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-select` | `2.1.6` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-separator` | `1.1.2` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-slider` | `1.2.3` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-slot` | `1.1.2` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-switch` | `1.1.3` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-tabs` | `1.1.3` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-toggle` | `1.1.2` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-toggle-group` | `1.1.2` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@radix-ui/react-tooltip` | `1.1.8` | `dependencies` | Radix UI Contributors (`MIT` in `package.json`) |
| `@supabase/supabase-js` | `2.101.1` | `dependencies` | Supabase |
| `@tailwindcss/vite` | `4.1.12` | `devDependencies` | Copyright (c) Tailwind Labs, Inc. |
| `@types/react` | `18.3.28` | `devDependencies` | Copyright (c) Microsoft Corporation. |
| `@types/react-dom` | `18.3.7` | `devDependencies` | Copyright (c) Microsoft Corporation. |
| `@vitejs/plugin-react` | `4.7.0` | `devDependencies` | Copyright (c) 2019-present, Yuxi (Evan) You and Vite contributors |
| `clsx` | `2.1.1` | `dependencies` | Copyright (c) Luke Edwards `<luke.edwards05@gmail.com>` (lukeed.com) |
| `cmdk` | `1.1.1` | `dependencies` | Copyright (c) 2022 Paco Coursey |
| `date-fns` | `3.6.0` | `dependencies` | Copyright (c) 2021 Sasha Koss and Lesha Koss |
| `embla-carousel-react` | `8.6.0` | `dependencies` | David Jerleke |
| `eslint` | `9.39.5` | `devDependencies` | Copyright OpenJS Foundation and other contributors, `<www.openjsf.org>` |
| `eslint-plugin-react-hooks` | `5.2.0` | `devDependencies` | Copyright (c) Meta Platforms, Inc. and affiliates. |
| `globals` | `16.3.0` | `devDependencies` | Copyright (c) Sindre Sorhus `<sindresorhus@gmail.com>` |
| `input-otp` | `1.4.2` | `dependencies` | Guilherme Rodz `<g@rodz.dev>` |
| `motion` | `12.23.24` | `dependencies` | Copyright (c) 2024 Motion B.V. |
| `next-themes` | `0.4.6` | `dependencies` | Copyright (c) 2022 Paco Coursey |
| `react-day-picker` | `8.10.1` | `dependencies` | Copyright (c) 2014-2024 Giampaolo Bellavite `<io@gpbl.dev>` and contributors |
| `react-dnd` | `16.0.1` | `dependencies` | Copyright (c) 2016 Dan Abramov |
| `react-dnd-html5-backend` | `16.0.1` | `dependencies` | Copyright (c) 2015 Dan Abramov |
| `react-hook-form` | `7.55.0` | `dependencies` | Copyright (c) 2019-present Beier(Bill) Luo |
| `react-popper` | `2.3.0` | `dependencies` | Copyright (c) 2018 React Popper authors |
| `react-resizable-panels` | `2.1.7` | `dependencies` | Brian Vaughn `<brian.david.vaughn@gmail.com>` |
| `react-responsive-masonry` | `2.7.1` | `dependencies` | Copyright (c) Cédric Delpoux |
| `react-router` | `7.18.2` | `dependencies` | Copyright (c) React Training LLC 2015-2019 |
| `react-slick` | `0.31.0` | `dependencies` | Copyright (c) 2014 Kiran Abburi |
| `recharts` | `2.15.2` | `dependencies` | Copyright (c) 2015-present recharts |
| `sonner` | `2.0.3` | `dependencies` | Copyright (c) 2023 Emil Kowalski |
| `tailwind-merge` | `3.2.0` | `dependencies` | Copyright (c) 2021 Dany Castillo |
| `tailwindcss` | `4.1.12` | `devDependencies` | Copyright (c) Tailwind Labs, Inc. |
| `tw-animate-css` | `1.3.8` | `dependencies` | Copyright (c) 2025 Wombosvideo |
| `typescript-eslint` | `8.65.0` | `devDependencies` | Copyright (c) 2019 typescript-eslint and other contributors |
| `vaul` | `1.1.2` | `dependencies` | Copyright (c) 2023 Emil Kowalski |
| `vite` | `6.4.3` | `devDependencies` | Copyright (c) 2019-present, VoidZero Inc. and Vite contributors |
| `vitest` | `3.2.7` | `devDependencies` | Copyright (c) 2021-Present Vitest Team |

### Optional `peerDependencies`
- `react` (`18.3.1`, MIT — Meta Platforms, Inc. and affiliates)
- `react-dom` (`18.3.1`, MIT — Meta Platforms, Inc. and affiliates)

```text
MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
