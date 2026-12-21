# Farely design

Editorial travel page: large serif headlines, real destination photos, calm off-white ground, one bright accent.

| Token | Value | Use |
|---|---|---|
| `canvas` | `#F8F8F4` | Page background |
| `surface` | `#FFFFFF` | Cards, fields |
| `forest` | `#083C34` | Primary buttons, the verdict panel, selected outlines |
| `lime` | `#D0F864` | Good price, or selected. Background only, with forest text |
| `sand` | `#F6F0DC` | Notices about old data |

Rules
- Lime never colours text on a light ground (1.15:1) and never decorates an ordinary price.
- Newsreader for headlines and the one big price; Be Vietnam Pro for everything else. Both cover Vietnamese and are self-hosted.
- A price always travels with its age. Older than 48 hours: "Giá cũ". No saving is shown without 8 days of history (`provenSaving`), and no verdict either (`judgePrice`).
- Unknown is said, not hidden: no fare, no bag fee, not enough history.
- The map is our own drawing and always labels Biển Đông, Hoàng Sa and Trường Sa.
- Interface copy lives in `src/app/copy.ts`, Vietnamese first, English in parallel.

Tokens and shared classes (`btn`, `field`, `chip`, `card`, `mark`) are in `src/styles/theme.css`.
