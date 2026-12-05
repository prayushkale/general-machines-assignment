# AI Usage & Engineering Audit Trail

> Honest, concise log of how AI assisted each stage and story, what the human verified or changed manually, and how tests/browser checks confirmed correctness.

## Stage & Story Log

| Date | Stage / Linear Ticket | Model & Tools Used | What AI Drafted | What Human Verified / Corrected | Verification Evidence |
| --- | --- | --- | --- | --- | --- |
| 2026-12-05 | Stage 0 · Linear P-PK-3 (PK-29…PK-35 created) | Claude Code (Opus 5.5), Linear MCP, curl to the hiring MCP server, ffmpeg, Pillow; a separate session did the competitor research | Read the careers page. Connected to the hiring MCP server and read the overview with `get_assignment`. Started the clock only after the user said yes to the server's warning. Saved the brief with the access key removed. Set up the Linear project, milestone and 7 stage tickets. Crawled siliconbricks.co (104 images, 3 videos), cut the concept film into 52 frames, and wrote `REFERENCES.md`. Combined it with `COMPETITORS.md`. | **The user caught what the AI missed:** the AI's first reference list named only outside tools (TestFit, Giraffe…) and never looked at Silicon Bricks, the partner company named in the brief. The user found siliconbricks.co and its Concept Study film, which shows the same tool on a real Bangkok plot. The user also gathered the competitor videos and decided to support both zones. | `docs/research/references/REFERENCES.md`, `COMPETITORS.md`, the redacted brief, and spot-checks of 4 competitor frames against their descriptions |
