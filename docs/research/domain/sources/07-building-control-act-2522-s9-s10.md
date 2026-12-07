---
source_url: https://download.asa.or.th/03media/04law/cba/cba22-upd60.pdf
authority: Act of Parliament, consolidated to Building Control Act (No. 5) B.E. 2558 and compiled by ASA
document_name: พระราชบัญญัติควบคุมอาคาร พ.ศ. 2522 (Building Control Act B.E. 2522)
effective_date: 1979 (B.E. 2522), as amended to B.E. 2558
retrieved_date: 2026-12-05
sections_covered: มาตรา 9–10 (which wins, a ministerial regulation or a local ordinance)
local_copy: docs/research/domain/sources/pdf/building-control-act-2522-consolidated-asa.pdf (sha256 38282dd04585926cddea453068dd9a0ff5c97fbd823deefec8130c4120f90946)
---

# Building Control Act B.E. 2522: which rule wins

- **s. 9:** where a ministerial regulation (MR) covers a topic, local government must follow the MR. Where no MR exists, the locality may issue its own ordinance. If an MR is issued later, the conflicting parts of the local ordinance lapse.
- **s. 10:** even when an MR exists, a locality may (1) add detail that does not conflict with it, or (2) issue rules that conflict with it, for a special local reason, with approval from the Building Control Committee and the Minister.

**Our rule-engine policy (a call we are making):** apply **every** source and take the **strictest** value for each constraint: largest setback, lowest FAR, largest open space. The BMA ordinance and MR 55 match on the numbers we use, so this policy changes no result today. It is also the conservative position a feasibility tool should take. Each check in the UI names the clause that governs.

## Verbatim Thai excerpts

### มาตรา 9–10 — ministerial regulation vs local ordinance

```text
 9 มาตรา 9 ในกรณีทีได้มีการออกกฎกระทรวงกําหนดเรืองใดตามมาตรา 8 แล้ว ให้ราชการส่วนท้องถินถือปฏิบ ัติ
ตามกฎกระทรวงนัน เว้นแต่เป็ นกรณีตามมาตรา 10
 ในกรณีทียังมิได้มีการออกกฎกระทรวงกําหนดเรืองใดตามมาตรา 8 ให้ราชการส่วนท้องถินมีอํานาจออกข้อบัญญัติ
ท้องถินกําหนดเรืองนันได้
 ในกรณีทีได้มีการออกข้อบัญญัติท้องถินกําหนดเรืองใดตามวรรคสองแล้ว ถ้าต่อมามีการออกกฎกระทรวงกําหนด
เรืองนัน ให้ข้อกําหนดของข้อบัญญัติท้องถินในส่วนทีขัดหรือแย้งกับกฎกระทรวงเป็ นอันยกเลิก และให้ข้อกําหนดของข้อบัญญัติ
ท้องถินในส่วนทีไม่ข ัดหรือแย้งกับกฎกระทรวงยังคงใช้บ ังคับต่อไปได้จนกว่าจะมีการออกข้อบัญญัติท้องถินใหม่ตามมาตรา 10
แต่ต้องไม่เกินหนึงปี นับแต่ว ันทีกฎกระทรวงนันใช้บ ังคับ
 การยกเลิกข้อบัญญัติท้องถินตามวรรคสามย่อมไม่กระทบกระเทือนต่อการดําเนินการทีได้กระทําไปแล้วโดยถูกต้อง
ตามข้อบัญญัติท้องถินนัน
 9 มาตรา 10 ในกรณีทีได้มีการออกกฎกระทรวงกําหนดเรืองใดตามมาตรา 8 แล้ว ให้ราชการส่วนท้องถินมีอํานาจ
ออกข้อบัญญัติท้องถินในเรืองนันได้ในกรณีดังต่อไปนี
 (1) เป็ นการออกข้อบัญญัติท้องถินกําหนดรายละเอียดในเรืองนันเพิมเติมจากทีกําหนดไว้ในกฎกระทรวง
โดยไม่ข ัดหรือแย้งกับกฎกระทรวงดังกล่าว
 (2) เป็ นการออกข้อบัญญัติท้องถินกําหนดเรืองนันขัดหรือแย้งกับกฎกระทรวงดังกล่าวเนืองจากมีความ
จําเป็ นหรือมีเหตุผลพิเศษเฉพาะท้องถิน
 การออกข้อบัญญัติท้องถินตาม (2) ให้มีผลใช้บ ังคับได้เมือได้ร ับความเห็นชอบจากคณะกรรมการควบคุมอาคารและ
ได้ร ับอนุม ัติจากรัฐมนตรี
 คณะกรรมการควบคุมอาคารจะต้องพิจารณาให้ความเห็นชอบหรือไม่ให้ความเห็นชอบในข้อบัญญัติท้องถินตาม (2)
```

## Addendum (Story 4, PK-40, 2026-12-06): clauses cited by "Checked later, on drawings" rows

Read from the same archived PDF (`pdf/building-control-act-2522-consolidated-asa.pdf`) with `pdftotext -f N -l N`; Thai tone marks restored (the PDF's text layer drops them). Cited in `src/domain/rules/data/citations.ts` as `bcaS8Fire`, `bcaS8Systems`, `bcaS39bis6`.

| Clause | PDF page | Used for | Gist |
|---|---|---|---|
| มาตรา 8 para 1(4) | 4 | Fire safety | Ministerial Regulations may set fire and disaster safety systems; the section's purposes include fire prevention and environmental quality |
| มาตรา 8 para 1(6) | 4 | Energy code | Ministerial Regulations may set lighting, ventilation, air-conditioning and other building environment systems |
| มาตรา 39 ทวิ para 1(6) | 12 | Accessibility; fire; energy | Under the notification route the architect and engineer certify compliance with the Act, its regulations and "other relevant laws", and accessibility for disabled and elderly people where required |

The detailed fire, accessibility and energy codes are **not archived**; the app lists them as "Checked later, on drawings". The EIA thresholds were archived in PK-84 (MoNRE notification 2566 + amendment No. 2 of 2568, [eia-trigger.md](../eia-trigger.md)); the EIA row now says "Report required" or "Not required" and is no longer a known gap.
