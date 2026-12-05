# Lineage (pointer file)

Full, unedited history of this run (Constitution VII). Every file below is the agent's own output.

| Round | Candidate A | Critique | Candidate B | Synthesis AB | Blind labels | Judges |
|---|---|---|---|---|---|---|
| 1 | `candidates/r1-A.md` (old §7) | `candidates/r1-critique.md` | `candidates/r1-B.md` | `candidates/r1-AB.md` ← winner | `judging/r1/Label-*.md`, `label-map.json` (X=B, Y=AB, Z=A) | `judging/r1/judge-{1,2,3}.md` |
| 2 | `candidates/r2-A.md` (= r1-AB) | `candidates/r2-critique.md` | `candidates/r2-B.md` | `candidates/r2-AB.md` ← winner | `judging/r2/…` (X=B, Y=AB, Z=A) | `judging/r2/judge-{1,2,3}.md` |
| 3 | `candidates/r3-A.md` (= r2-AB) | `candidates/r3-critique.md` | `candidates/r3-B.md` ← winner | `candidates/r3-AB.md` | `judging/r3/…` (X=B, Y=AB, Z=A) | `judging/r3/judge-{1,2,3}.md` |

Note: the random shuffle produced the same X/Y/Z mapping in all three rounds; judges were cold-start and did not see earlier rounds, so this did not leak identity.
Inputs every agent received: `brief.md` (incl. Addendum) + TECH_RESEARCH.md §1–§6 + spec + constitution.
