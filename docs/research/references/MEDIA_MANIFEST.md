# Media Manifest

> Written 2026-12-05. Lists **every video and frame folder** under `docs/research/references/`. Numbers come from `ffprobe` (duration, resolution) and `stat`/`ls` (size, frame counts) on that date. Sizes are in MB of 1,048,576 bytes.
> **Why this file exists:** videos (`**/*.mp4`, `**/*.webm`, `**/*.mov`) and frame folders (`**/*-frames/`) under `docs/research/references/` are git-ignored (see `.gitignore`), because together they are about 0.9 GB. A fresh clone has none of them. This file is how to get them back. Still images (`.png`, `.jpg`, `.webp`, `.avif`) stay in git.

## Totals

| What | Count | Size |
|---|---|---|
| Videos | 65 (5 Silicon Bricks + 60 competitor, of which 6 YouTube) | 823.4 MB |
| Frame folders | 61 (`concept-film-frames/` + one per competitor video) | — |
| Frames | 1,363 (52 concept film + 1,311 competitor) | — |
| Still images in git | 169 (80 `siliconbricks/img/`, 24 `siliconbricks/share/`, 65 `competitors/*/img/`) | — |
| Not downloaded | 6 Vimeo videos, 5 large Forma mp4s (listed below) | — |

**Downloaded by:** "agent" means fetched with `curl` from the vendor's own page or CDN during research. "user" means the user saved it by hand (the 6 YouTube videos, and the Silicon Bricks concept film and `build3.mp4`).

**Frame naming:** `<video-name>-frames/<video-name>_<m>m<ss.s>s.jpg`, where the suffix is the timestamp in the video (e.g. `yt-industrial_0m51.0s.jpg` is 0:51.0). The concept film uses the prefix `cf_`. Frames are at most 1280 px wide, JPEG quality 4.

## Videos

### Silicon Bricks concept film and clip (references root)

| Path (under `docs/research/references/`) | Source URL | Downloaded by | Duration (m:ss) | Resolution | Size (MB) | Frames folder: count (sampling) | Analyzed in |
|---|---|---|---|---|---|---|---|
| `build3.mp4` | https://siliconbricks.co/m/build3.mp4 (byte size matches, 291,342 B) | user | 0:13.0 | 800x600 | 0.3 | none | REFERENCES.md (not relevant) |
| `concept-film.mp4` | https://siliconbricks.co/home/vid/concept-film.mp4 (byte size matches, 9,376,200 B) | user | 2:09.4 | 1280x720 | 8.9 | `concept-film-frames/` 52 (every 2.5 s (`cf_<m>m<ss.s>s.jpg`)) | REFERENCES.md |

### Silicon Bricks site videos (`siliconbricks/video/`)

| Path (under `docs/research/references/`) | Source URL | Downloaded by | Duration (m:ss) | Resolution | Size (MB) | Frames folder: count (sampling) | Analyzed in |
|---|---|---|---|---|---|---|---|
| `siliconbricks/video/case-film.mp4` | Not recorded. siliconbricks.co (Aayra Crown case). Its size differs from `/home/vid/aayra-film.mp4` (10,749,776 B), so it is a different file or encode. | agent (earlier REFERENCES.md research) | 0:35.3 | 848x480 | 5.5 | none | REFERENCES.md |
| `siliconbricks/video/check-pre.mp4` | https://siliconbricks.co/m/check-pre.mp4 (byte size matches) | agent (earlier REFERENCES.md research) | 0:23.4 | 1280x720 | 1.2 | none | REFERENCES.md |
| `siliconbricks/video/concept-pre2.mp4` | https://siliconbricks.co/m/concept-pre2.mp4 (byte size matches) | agent (earlier REFERENCES.md research) | 0:16.0 | 800x600 | 0.5 | none | REFERENCES.md |

### 3D Cityplanner

| Path (under `docs/research/references/`) | Source URL | Downloaded by | Duration (m:ss) | Resolution | Size (MB) | Frames folder: count (sampling) | Analyzed in |
|---|---|---|---|---|---|---|---|
| `competitors/3dcityplanner/video/product-demo-loop.mp4` | https://3dcityplanner.com/images/small-movie-3dcityplanner.mp4 | agent (curl) | 0:34.5 | 640x360 | 8.1 | `product-demo-loop-frames/` 12 (every 3 s) | COMPETITORS.md §1 |
| `competitors/3dcityplanner/video/yt-vanwonen-case.mp4` | https://www.youtube.com/watch?v=TUduZRslKlc | user | 2:31.7 | 1920x1080 | 41.8 | `yt-vanwonen-case-frames/` 51 (every 3 s) | COMPETITORS.md §1 (timeline table) |

### Autodesk Forma

| Path (under `docs/research/references/`) | Source URL | Downloaded by | Duration (m:ss) | Resolution | Size (MB) | Frames folder: count (sampling) | Analyzed in |
|---|---|---|---|---|---|---|---|
| `competitors/autodesk-forma/video/forma-analysis-comparison-tutorial-6m10.webm` | https://help.autodesk.com/videos/17756bf0-12fa-11ef-a483-63d817b429c1/video.webm | agent (curl) | 6:10.5 | 1280x720 | 35.0 | `forma-analysis-comparison-tutorial-6m10-frames/` 124 (every 3 s) | COMPETITORS.md §2 |
| `competitors/autodesk-forma/video/forma-features-overview-3m14.webm` | https://help.autodesk.com/videos/e647f7c0-12ed-11ef-a483-63d817b429c1/video.webm | agent (curl) | 3:14.5 | 1280x720 | 57.9 | `forma-features-overview-3m14-frames/` 65 (every 3 s) | COMPETITORS.md §2 |
| `competitors/autodesk-forma/video/forma-overview-1m48.webm` | https://help.autodesk.com/videos/65589e00-dcc1-11ef-8ed5-336c7eb425c6/video.webm | agent (curl) | 1:48.2 | 1280x720 | 30.8 | `forma-overview-1m48-frames/` 36 (every 3 s) | COMPETITORS.md §2 |
| `competitors/autodesk-forma/video/forma-rapid-site-optioneering-1m58.webm` | https://help.autodesk.com/videos/96eb9ec0-3d99-11f0-86e9-d314d32868e7/video.webm | agent (curl) | 1:58.3 | 1280x720 | 36.0 | `forma-rapid-site-optioneering-1m58-frames/` 39 (every 3 s) | COMPETITORS.md §2 |
| `competitors/autodesk-forma/video/forma-site-context-2m31.webm` | https://help.autodesk.com/videos/90e0e1a0-12cc-11ef-a483-63d817b429c1/video.webm | agent (curl) | 2:31.7 | 1280x720 | 45.0 | `forma-site-context-2m31-frames/` 51 (every 3 s) | COMPETITORS.md §2 |
| `competitors/autodesk-forma/video/yt-get-going-with-forma.mp4` | https://www.youtube.com/watch?v=iEBAAUiAPJ0 | user | 51:02.6 | 1920x1080 | 219.7 | `yt-get-going-with-forma-frames/` 228 (134 by scene detection + fill grid (cuts ≥0.25, one per 23 s, min gap 13.8 s, auto-widened to stay ≤150) + 94 dense: every 5 s 7:40–8:30, every 4 s 11:25–15:00, every 5 s 18:30–19:30 and 44:00–45:40) | COMPETITORS.md §2 (timeline table) |

### TestFit

| Path (under `docs/research/references/`) | Source URL | Downloaded by | Duration (m:ss) | Resolution | Size (MB) | Frames folder: count (sampling) | Analyzed in |
|---|---|---|---|---|---|---|---|
| `competitors/testfit/video/code-regulations.mp4` | https://cdn.prod.website-files.com/649073100d78123d88ea2422/64ca728f4b43913e5123e5d7_Code%20_%20Regulations-transcode.mp4 | agent (curl) | 0:19.2 | 1128x720 | 2.4 | `code-regulations-frames/` 6 (every 3 s) | COMPETITORS.md §3 |
| `competitors/testfit/video/data-maps-3d-context.mp4` | https://cdn.prod.website-files.com/649073100d78123d88ea2422/681c181a744f92700148e887_Data%20Maps%20-%203D%20Context-transcode.mp4 | agent (curl) | 0:05.6 | 1178x720 | 0.3 | `data-maps-3d-context-frames/` 4 (every 1.5 s (clip under 12 s)) | COMPETITORS.md §3 |
| `competitors/testfit/video/data-maps-zoning-data.mp4` | https://cdn.prod.website-files.com/649073100d78123d88ea2422/6823f484465fd41f9256ef74_data%20maps%20-%20zoning%20data-transcode.mp4 | agent (curl) | 0:05.5 | 1128x720 | 0.4 | `data-maps-zoning-data-frames/` 4 (every 1.5 s (clip under 12 s)) | COMPETITORS.md §3 |
| `competitors/testfit/video/data-maps-zoning.mp4` | https://cdn.prod.website-files.com/649073100d78123d88ea2422/681c20f9dadf9ad590d68567_Data%20Maps%20-%20zoning%202-transcode.mp4 | agent (curl) | 0:09.3 | 1128x720 | 1.3 | `data-maps-zoning-frames/` 4 (every 2.5 s (clip under 12 s)) | COMPETITORS.md §3 |
| `competitors/testfit/video/gd-evolution-regeneration.mp4` | https://cdn.prod.website-files.com/649073100d78123d88ea2422/66c4b08c7d9c87c10c639a47_GD%20Evolution%20-%20Regeneration-transcode.mp4 | agent (curl) | 0:06.4 | 1128x720 | 0.9 | `gd-evolution-regeneration-frames/` 4 (every 1.5 s (clip under 12 s)) | COMPETITORS.md §3 |
| `competitors/testfit/video/gd-targeted-filtering.mp4` | https://cdn.prod.website-files.com/649073100d78123d88ea2422/679302e1bc09ffcf5634d317_GD%20targeted%20filtering%202-transcode.mp4 | agent (curl) | 0:22.8 | 1128x720 | 2.7 | `gd-targeted-filtering-frames/` 8 (every 3 s) | COMPETITORS.md §3 |
| `competitors/testfit/video/home-hero.mp4` | https://www.testfit.io/videos/hero/home-hero.mp4 | agent (curl) | 0:11.0 | 1200x800 | 1.8 | `home-hero-frames/` 4 (every 2.5 s (clip under 12 s)) | COMPETITORS.md §3 |
| `competitors/testfit/video/map-view.mp4` | https://cdn.prod.website-files.com/649073100d78123d88ea2422/662fc0f786f3757b6ae47af7_Map%20View-transcode.mp4 | agent (curl) | 0:16.2 | 1100x550 | 6.2 | `map-view-frames/` 5 (every 3 s) | COMPETITORS.md §3 |
| `competitors/testfit/video/multifamily-1.mp4` | https://cdn.prod.website-files.com/649073100d78123d88ea2422/6750960c54c91ac46c22eb62_Mult-Family%201-transcode.mp4 | agent (curl) | 0:10.9 | 1128x720 | 3.5 | `multifamily-1-frames/` 4 (every 2.5 s (clip under 12 s)) | COMPETITORS.md §3 |
| `competitors/testfit/video/multifamily-2.mp4` | https://cdn.prod.website-files.com/649073100d78123d88ea2422/675096015d6e3babde20b211_Multi-Family%202-transcode.mp4 | agent (curl) | 0:12.8 | 1280x710 | 0.2 | `multifamily-2-frames/` 4 (every 3 s) | COMPETITORS.md §3 |
| `competitors/testfit/video/multifamily-3.mp4` | https://cdn.prod.website-files.com/649073100d78123d88ea2422/6750961265820a940850028c_Multi-Family%203-transcode.mp4 | agent (curl) | 0:04.4 | 1128x720 | 0.4 | `multifamily-3-frames/` 4 (every 1 s (clip under 12 s)) | COMPETITORS.md §3 |
| `competitors/testfit/video/multifamily-plan.mp4` | https://www.testfit.io/videos/typologies/multifamily-plan.mp4 | agent (curl) | 0:06.3 | 720x720 | 1.1 | `multifamily-plan-frames/` 4 (every 1.5 s (clip under 12 s)) | COMPETITORS.md §3 |
| `competitors/testfit/video/real-time-ai.mp4` | https://cdn.prod.website-files.com/649073100d78123d88ea2422/64ca730a61bf10fc723546c6_Real-Time%20AI-transcode.mp4 | agent (curl) | 0:03.5 | 1128x720 | 0.3 | `real-time-ai-frames/` 4 (every 1 s (clip under 12 s)) | COMPETITORS.md §3 |
| `competitors/testfit/video/site-constraints.mp4` | https://cdn.prod.website-files.com/649073100d78123d88ea2422/64ca727761bf10fc723476c3_Site%20Constraints-transcode.mp4 | agent (curl) | 0:06.2 | 1128x720 | 1.0 | `site-constraints-frames/` 4 (every 1.5 s (clip under 12 s)) | COMPETITORS.md §3 |
| `competitors/testfit/video/site-selection.mp4` | https://cdn.prod.website-files.com/649073100d78123d88ea2422/64ca72688c50385b0a5e32b0_Site%20Selection-transcode.mp4 | agent (curl) | 0:10.5 | 1128x720 | 2.3 | `site-selection-frames/` 4 (every 2.5 s (clip under 12 s)) | COMPETITORS.md §3 |
| `competitors/testfit/video/site-solver-demo-aug-2025-wistia.mp4` | https://embed-ssl.wistia.com/deliveries/c2a20ca4d79bf106a15897ea2fb8607151d91a30.bin (Wistia media `5u9gvq0wbh`, embedded on https://www.testfit.io/) | agent (curl) | 7:55.1 | 1280x720 | 42.7 | `site-solver-demo-aug-2025-wistia-frames/` 158 (every 3 s) | COMPETITORS.md §3 |
| `competitors/testfit/video/site-solver.mp4` | https://www.testfit.io/videos/products/site-solver.mp4 | agent (curl) | 0:11.2 | 576x720 | 1.0 | `site-solver-frames/` 4 (every 3 s (clip under 12 s)) | COMPETITORS.md §3 |
| `competitors/testfit/video/urban-planner-film.mp4` | https://www.testfit.io/videos/products/urban-planner-film.mp4 | agent (curl) | 2:14.4 | 1280x720 | 24.5 | `urban-planner-film-frames/` 45 (every 3 s) | COMPETITORS.md §3 |
| `competitors/testfit/video/urban-planner-loop.mp4` | https://www.testfit.io/videos/products/urban-planner.mp4 | agent (curl) | 0:21.5 | 576x720 | 0.4 | `urban-planner-loop-frames/` 7 (every 3 s) | COMPETITORS.md §3 |
| `competitors/testfit/video/yt-site-intelligence.mp4` | https://www.youtube.com/watch?v=NMBf-wKP8oU | user | 1:34.7 | 1920x1080 | 34.8 | `yt-site-intelligence-frames/` 32 (every 3 s) | COMPETITORS.md §3 (timeline table) |
| `competitors/testfit/video/zoning-selection.mp4` | https://cdn.prod.website-files.com/649073100d78123d88ea2422/660daf4e210c4b06e31a5b8d_Zoning%20Selection%202-transcode.mp4 | agent (curl) | 0:03.8 | 1128x720 | 0.2 | `zoning-selection-frames/` 4 (every 1 s (clip under 12 s)) | COMPETITORS.md §3 |

### Finch

| Path (under `docs/research/references/`) | Source URL | Downloaded by | Duration (m:ss) | Resolution | Size (MB) | Frames folder: count (sampling) | Analyzed in |
|---|---|---|---|---|---|---|---|
| `competitors/finch3d/video/archie-assistant.mp4` | https://cdn.prod.website-files.com/635a3cc7f3c8a4c9d1492cac/69de35ee5aaf6d4ec7862f5e_Archie_mp4.mp4 | agent (curl) | 0:31.0 | 720x720 | 2.6 | `archie-assistant-frames/` 10 (every 3 s) | COMPETITORS.md §4 |
| `competitors/finch3d/video/building-anatomy.mp4` | https://cdn.prod.website-files.com/635a3cc7f3c8a4c9d1492cac/69de35820f1ec32069528d65_building%20anatomy_mp4.mp4 | agent (curl) | 0:13.1 | 720x720 | 1.7 | `building-anatomy-frames/` 4 (every 3 s) | COMPETITORS.md §4 |
| `competitors/finch3d/video/generating-options.mp4` | https://cdn.prod.website-files.com/635a3cc7f3c8a4c9d1492cac/69cb9a372d395effe8ba8076_generating%20options_mp4.mp4 | agent (curl) | 0:10.0 | 720x720 | 0.3 | `generating-options-frames/` 4 (every 2.5 s (clip under 12 s)) | COMPETITORS.md §4 |
| `competitors/finch3d/video/hero.mp4` | https://cdn.prod.website-files.com/635a3cc7f3c8a4c9d1492cac/69c3cb9d8af6b0fa11183365_Finch%20hero2_mp4.mp4 | agent (curl) | 0:20.0 | 1280x720 | 2.0 | `hero-frames/` 7 (every 3 s) | COMPETITORS.md §4 |
| `competitors/finch3d/video/main-loop.mp4` | https://cdn.prod.website-files.com/635a3cc7f3c8a4c9d1492cac/69c525231e56351ee62e16cf_main%2056%20loop_mp4.mp4 | agent (curl) | 0:18.7 | 1280x720 | 2.4 | `main-loop-frames/` 6 (every 3 s) | COMPETITORS.md §4 |
| `competitors/finch3d/video/product-2.mp4` | https://cdn.prod.website-files.com/635a3cc7f3c8a4c9d1492cac/69c523451ca8c007ce2a2b09_Finch%20product2_mp4.mp4 | agent (curl) | 0:16.0 | 1280x720 | 0.4 | `product-2-frames/` 5 (every 3 s) | COMPETITORS.md §4 |
| `competitors/finch3d/video/product-3.mp4` | https://cdn.prod.website-files.com/635a3cc7f3c8a4c9d1492cac/69d7615c367cb9dc90c58a34_Finch%20product3_mp4.mp4 | agent (curl) | 0:16.0 | 1280x720 | 0.9 | `product-3-frames/` 5 (every 3 s) | COMPETITORS.md §4 |

### Deepblocks

| Path (under `docs/research/references/`) | Source URL | Downloaded by | Duration (m:ss) | Resolution | Size (MB) | Frames folder: count (sampling) | Analyzed in |
|---|---|---|---|---|---|---|---|
| `competitors/deepblocks/video/aim-07-review-zoning.mp4` | https://deepblocks.com/products/slideshows/aim-product/desktop/07-review-zoning.mp4 | agent (curl) | 0:04.2 | 1440x810 | 0.2 | `aim-07-review-zoning-frames/` 4 (every 1 s (clip under 12 s)) | COMPETITORS.md §5 |
| `competitors/deepblocks/video/dev-01-activate-cities.mp4` | https://deepblocks.com/products/slideshows/dev-product/desktop/01-activate-cities.mp4 | agent (curl) | 0:03.9 | 1440x810 | 0.8 | `dev-01-activate-cities-frames/` 4 (every 1 s (clip under 12 s)) | COMPETITORS.md §5 |
| `competitors/deepblocks/video/dev-02-define-the-site.mp4` | https://deepblocks.com/products/slideshows/dev-product/desktop/02-define-the-site.mp4 | agent (curl) | 0:04.0 | 1440x810 | 0.6 | `dev-02-define-the-site-frames/` 4 (every 1 s (clip under 12 s)) | COMPETITORS.md §5 |
| `competitors/deepblocks/video/dev-03-review-data.mp4` | https://deepblocks.com/products/slideshows/dev-product/desktop/03-review-data.mp4 | agent (curl) | 0:04.1 | 1440x810 | 0.2 | `dev-03-review-data-frames/` 4 (every 1 s (clip under 12 s)) | COMPETITORS.md §5 |
| `competitors/deepblocks/video/dev-04-set-the-program.mp4` | https://deepblocks.com/products/slideshows/dev-product/desktop/04-set-the-program.mp4 | agent (curl) | 0:04.2 | 1440x810 | 0.5 | `dev-04-set-the-program-frames/` 4 (every 1 s (clip under 12 s)) | COMPETITORS.md §5 |
| `competitors/deepblocks/video/dev-05-adjust-the-footprint.mp4` | https://deepblocks.com/products/slideshows/dev-product/desktop/05-adjust-the-footprint.mp4 | agent (curl) | 0:04.1 | 1440x810 | 0.2 | `dev-05-adjust-the-footprint-frames/` 4 (every 1 s (clip under 12 s)) | COMPETITORS.md §5 |
| `competitors/deepblocks/video/dev-06-test-returns.mp4` | https://deepblocks.com/products/slideshows/dev-product/desktop/06-test-returns.mp4 | agent (curl) | 0:04.2 | 1440x810 | 0.2 | `dev-06-test-returns-frames/` 4 (every 1 s (clip under 12 s)) | COMPETITORS.md §5 |
| `competitors/deepblocks/video/dev-07-share-analysis.mp4` | https://deepblocks.com/products/slideshows/dev-product/desktop/07-share-analysis.mp4 | agent (curl) | 0:03.9 | 1440x810 | 0.7 | `dev-07-share-analysis-frames/` 4 (every 1 s (clip under 12 s)) | COMPETITORS.md §5 |
| `competitors/deepblocks/video/dev-landing-01-select-a-site.mp4` | https://deepblocks.com/products/slideshows/dev-landing/desktop/01-select-a-site.mp4 | agent (curl) | 0:03.7 | 1440x810 | 0.4 | `dev-landing-01-select-a-site-frames/` 4 (every 1 s (clip under 12 s)) | COMPETITORS.md §5 |
| `competitors/deepblocks/video/dev-landing-02-model-in-3d.mp4` | https://deepblocks.com/products/slideshows/dev-landing/desktop/02-model-in-3d.mp4 | agent (curl) | 0:04.1 | 1440x810 | 0.5 | `dev-landing-02-model-in-3d-frames/` 4 (every 1 s (clip under 12 s)) | COMPETITORS.md §5 |

### Giraffe

| Path (under `docs/research/references/`) | Source URL | Downloaded by | Duration (m:ss) | Resolution | Size (MB) | Frames folder: count (sampling) | Analyzed in |
|---|---|---|---|---|---|---|---|
| `competitors/giraffe/video/ai-generative-design.mp4` | https://www.giraffe.build/ai-generative-design.mp4 | agent (curl) | 0:04.8 | 1920x1080 | 0.6 | `ai-generative-design-frames/` 5 (every 1 s (clip under 12 s)) | COMPETITORS.md §6 |
| `competitors/giraffe/video/bg-residential.mp4` | https://www.giraffe.build/bg-residential.mp4 | agent (curl) | 0:09.3 | 1280x720 | 1.6 | `bg-residential-frames/` 4 (every 2.5 s (clip under 12 s)) | COMPETITORS.md §6 |
| `competitors/giraffe/video/heroreel.mp4` | https://www.giraffe.build/heroreel.mp4 | agent (curl) | 0:34.9 | 1280x720 | 5.7 | `heroreel-frames/` 12 (every 3 s) | COMPETITORS.md §6 |
| `competitors/giraffe/video/home-drawing-generative.mp4` | https://www.giraffe.build/videos/02c-drawing-generative.mp4 | agent (curl) | 0:12.8 | 1280x824 | 0.3 | `home-drawing-generative-frames/` 4 (every 3 s) | COMPETITORS.md §6 |
| `competitors/giraffe/video/home-hype-gtable.mp4` | https://www.giraffe.build/videos/hype-gtable.mp4 | agent (curl) | 0:12.7 | 1134x640 | 0.1 | `home-hype-gtable-frames/` 4 (every 3 s) | COMPETITORS.md §6 |
| `competitors/giraffe/video/home-hype-paper.mp4` | https://www.giraffe.build/videos/hype-paper.mp4 | agent (curl) | 0:12.9 | 1280x720 | 0.4 | `home-hype-paper-frames/` 4 (every 3 s) | COMPETITORS.md §6 |
| `competitors/giraffe/video/home-hype-sites.mp4` | https://www.giraffe.build/videos/hype-sites.mp4 | agent (curl) | 0:19.6 | 1034x640 | 1.0 | `home-hype-sites-frames/` 7 (every 3 s) | COMPETITORS.md §6 |
| `competitors/giraffe/video/home-layers-overlay-spatial.mp4` | https://www.giraffe.build/videos/01b-layers-overlay-spatial.mp4 | agent (curl) | 0:07.6 | 1280x830 | 0.3 | `home-layers-overlay-spatial-frames/` 4 (every 2 s (clip under 12 s)) | COMPETITORS.md §6 |
| `competitors/giraffe/video/navigate-site.mp4` | https://www.giraffe.build/navigatesite.mp4 | agent (curl) | 0:05.9 | 1280x720 | 0.6 | `navigate-site-frames/` 4 (every 1.5 s (clip under 12 s)) | COMPETITORS.md §6 |
| `competitors/giraffe/video/platform-modelling.mp4` | https://www.giraffe.build/platform-modelling.mp4 | agent (curl) | 0:35.5 | 960x602 | 1.2 | `platform-modelling-frames/` 12 (every 3 s) | COMPETITORS.md §6 |
| `competitors/giraffe/video/site-analysis-ai.mp4` | https://www.giraffe.build/site-analysis-ai.mp4 | agent (curl) | 0:05.3 | 1920x1080 | 0.6 | `site-analysis-ai-frames/` 4 (every 1.5 s (clip under 12 s)) | COMPETITORS.md §6 |
| `competitors/giraffe/video/yt-architects-feasibility.mp4` | https://www.youtube.com/watch?v=tV_HMbXjX78 | user | 13:06.1 | 1920x1026 | 136.4 | `yt-architects-feasibility-frames/` 100 (scene detection + fill grid: cuts ≥0.25, at least one per 8 s, min gap 4 s) | COMPETITORS.md §6 (timeline table) |
| `competitors/giraffe/video/yt-industrial.mp4` | https://www.youtube.com/watch?v=eV0Ag3xzVCs | user | 1:11.1 | 1920x1080 | 11.3 | `yt-industrial-frames/` 24 (every 3 s) | COMPETITORS.md §6 (timeline table) |
| `competitors/giraffe/video/yt-multifamily-feasibility-ai.mp4` | https://www.youtube.com/watch?v=npsDrE_HjxI | user | 9:51.6 | 1280x720 | 29.6 | `yt-multifamily-feasibility-ai-frames/` 119 (scene detection + fill grid: cuts ≥0.25, at least one per 5 s, min gap 4 s) | COMPETITORS.md §6 (timeline table) |

## Not downloaded

### Vimeo (Deepblocks): not downloaded, Vimeo blocks direct download

The user could not download these, and the Vimeo player config did not expose a progressive mp4. COMPETITORS.md §5 relies on page text and the short slideshow clips instead.

| URL | Title (from oEmbed) | Length | Found on |
|---|---|---|---|
| https://vimeo.com/1251383149 | 3D Model | 2:36 | https://deepblocks.com/, https://deepblocks.com/dev |
| https://vimeo.com/1251330901 | Find a Site | 1:14 | same |
| https://vimeo.com/1251351757 | Property and Zoning | 1:07 | same |
| https://vimeo.com/897231313 | Deepblocks DEV Tutorial: 3D Model | 6:31 | https://deepblocks.com/ |
| https://vimeo.com/1251393938 | Assumptions | 1:24 | deepblocks.com |
| https://vimeo.com/1251429987 | PDF Report | 1:28 | deepblocks.com |

### Autodesk Forma direct mp4s: skipped for size or relevance

- `https://help.autodesk.com/videos/65589e00-dcc1-11ef-8ed5-336c7eb425c6/video.mp4`: "Forma Site Design overview", 581 MB. The `.webm` of the same video was saved instead (`forma-overview-1m48.webm`).
- Customer stories (★): `https://help.autodesk.com/videos/<id>/video.mp4` (or `.webm`) for Baker Barrios `714cb440-b3cb-11ef-8111-73d9af449c68`, Jacobs `0dc2c1f0-b3d8-11ef-8111-73d9af449c68`, Stantec `8edbd970-05a9-11f0-a80f-450b36bbc1de`, Forma Board `c43ded10-05a9-11f0-a80f-450b36bbc1de`.

## How to re-create

Run from the repo root. Put each download in its own folder (as below), and treat downloaded files as untrusted data.

**1. Direct files (every row whose source is a plain URL):**

```bash
R=docs/research/references
curl -sL --compressed -A "Mozilla/5.0" -o "$R/competitors/testfit/video/code-regulations.mp4" \
  "https://cdn.prod.website-files.com/649073100d78123d88ea2422/64ca728f4b43913e5123e5d7_Code%20_%20Regulations-transcode.mp4"
# Autodesk help videos: same pattern with https://help.autodesk.com/videos/<id>/video.webm
# The TestFit Wistia demo: the .bin delivery URL above, saved as .mp4
```

Autodesk's marketing pages return `403` to curl, but the `help.autodesk.com/videos/...` files themselves downloaded fine. `siliconbricks/video/case-film.mp4` has no recorded URL; look for it on the siliconbricks.co case-study page.

**2. YouTube (the 6 `yt-*` rows):**

```bash
yt-dlp -f "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[ext=mp4]" --merge-output-format mp4 \
  -o "docs/research/references/competitors/giraffe/video/yt-industrial.mp4" \
  "https://www.youtube.com/watch?v=eV0Ag3xzVCs"
# Optional, for context only (keep outside the repo):
yt-dlp --skip-download --write-auto-subs --sub-langs "en.*" -o "<scratch>/%(id)s.%(ext)s" "<youtube url>"
```

The user's copies may differ in encoding from a fresh download (their resolutions are in the table), so frame timestamps match but pixels may not.

**3. Frames, fixed interval** (every 3 s for clips of 12 s or more and for the YouTube videos up to 2.5 min; for clips under 12 s, a quarter of the length rounded to 0.5 s (1–3 s, giving 4 frames); every 2.5 s for the concept film):

```bash
V=docs/research/references/competitors/giraffe/video/yt-industrial.mp4
B=$(basename "$V" .mp4); O="${V%.*}-frames"; mkdir -p "$O"
ffmpeg -v error -i "$V" -vf "fps=1/3,scale='min(1280,iw)':-2" -q:v 4 "$O/__%04d.jpg"
# then rename frame k (1-based) to ${B}_<m>m<ss.s>s.jpg with t = (k-1)*3
```

**4. Frames, scene detection** (the three long YouTube videos):

```bash
# a) score every frame at 4 fps on a small copy, log scene scores
ffmpeg -v error -i "$V" -an -vf "fps=4,scale=320:-2,select='gt(scene,0.08)',metadata=print:file=scores.txt" -f null -
# b) keep times with lavfi.scene_score >= 0.25, add a fill grid every G s, drop any time closer than M s
#    to the previous kept one; if more than 150 remain, widen M and G by 15 % and repeat
#    (architects M=4 G=8 -> 100 frames; multifamily M=4 G=5 -> 119; Forma M=12 G=20 -> widened to 13.8/23 -> 134)
# c) grab each kept time t
ffmpeg -v error -ss "$t" -i "$V" -frames:v 1 -vf "scale='min(1280,iw)':-2" -q:v 4 "$O/${B}_<m>m<ss.s>s.jpg"
```

For the Forma webinar, add the dense segments with step c): every 5 s over 7:40–8:30, every 4 s over 11:25–15:00, every 5 s over 18:30–19:30 and 44:00–45:40. Scene scores depend on the encode, so a re-run gives nearly the same set, not an identical one. The frames named in COMPETITORS.md can always be re-made exactly with step c) from the timestamp in their filename.
