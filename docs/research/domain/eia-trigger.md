---
source_url: https://ratchakitcha.soc.go.th/documents/15925.pdf (2566 notification) · https://download.asa.or.th/03media/04law/eqa/ma68(02)-10.pdf (amendment No. 2, 2568)
authority: Ministry of Natural Resources and Environment (MoNRE) notifications under the Enhancement and Conservation of National Environmental Quality Act B.E. 2535, s. 48
document_name: ประกาศกระทรวงทรัพยากรธรรมชาติและสิ่งแวดล้อม เรื่อง กำหนดโครงการ กิจการ หรือการดำเนินการ ซึ่งต้องจัดทำรายงานการประเมินผลกระทบสิ่งแวดล้อม และหลักเกณฑ์ วิธีการ และเงื่อนไขในการจัดทำรายงานการประเมินผลกระทบสิ่งแวดล้อม พ.ศ. 2566, as amended by (ฉบับที่ 2) พ.ศ. 2568
effective_date: 2566 notification signed 20 Dec 2566 (2023), gazetted 5 Jan 2567 (Royal Gazette vol. 141 special part 4 ง, p. 240). Amendment No. 2 signed 26 Jun 2568, gazetted 31 Jul 2568 (vol. 142 special part 260 ง, p. 5), in force the next day (ข้อ 4)
retrieved_date: 2026-12-07
sections_covered: ข้อ 3 (Annexes 3 and 4 trigger a report); Annex 4 rows 27 (as amended 2568), 30 (hotels), 31 (residential buildings)
local_copy: docs/research/domain/sources/pdf/monre-eia-notification-2566-gazette.pdf (sha256 f2deaa2c74a5231e9dec4820d042a484abbb97d49ffcf8e9ae81017f22798585) · docs/research/domain/sources/pdf/monre-eia-amendment-2-2568-gazette.pdf (sha256 1210bce18db75e27e2d32e0ab8925f0b8fb7b743ff9287bf02d97ff721ef7b8d)
---

# EIA trigger: when a building needs an environmental impact assessment report (PK-84)

An **EIA** (environmental impact assessment) report is a study a developer files with the environment ministry's expert committee. For the building types below, it is filed at the **construction-permit stage** (or at the notification stage when the owner builds by notification under Building Control Act s. 39 ทวิ). No permit is issued until the report is approved.

## Which notification is in force (checked 2026-12-07)

- The **2566 notification** (signed 20 Dec 2023, gazetted 5 Jan 2024) replaced the 2561 notification and its amendments 2–7 (its ข้อ 1). Search route: Google SERP, then the gazette PDF (`ratchakitcha.soc.go.th/documents/15925.pdf`).
- **Amendment No. 2, B.E. 2568** (gazetted 31 Jul 2025, in force 1 Aug 2025) replaced **rows 20 and 27** of Annex 4 and the retail definitions in ข้อ 2. **Rows 30 and 31 are unchanged.** Found through the ASA law news page (asa.or.th/laws/news20250801), which links the gazette text.
- No later amendment was found (searches 2026-12-07). The film's "Environment notification 2566, row 30" is **confirmed**: row 30 = hotels, row 31 = residential buildings.

**Text layer:** both gazette PDFs use a font whose text layer extracts as garbage (`pdftotext` gives Latin symbols). The Thai below was **read from the rendered page images** (`pdftoppm -r 110`), saved in `sources/eia/` for checking. Thai digits are written as Arabic digits.

## The rows this tool applies (Annex 4 = full EIA report)

ข้อ 3 (2566 PDF p. 3): projects of the sizes in **Annexes 3 and 4** need a preliminary report (Annex 3) or a full EIA report (Annex 4). Annex 3 lists only mining and floating airfields, so no building is in it.

| Row | Project type | Size | Where (PDF page) |
|---|---|---|---|
| 30 | Hotel or resort under the Hotel Act | **≥ 80 rooms, or ≥ 4,000 m² usable floor area** (พื้นที่ใช้สอย) | 2566 p. 24 |
| 31 | Residential building (อาคารอยู่อาศัยรวม) under the Building Control Act | **≥ 80 units or rooms, or ≥ 4,000 m² usable floor area** | 2566 p. 24 |
| 27 (2568) | High-rise or extra-large building (Building Control Act) with one of these uses, **for the whole building or over a combined area of ≥ 10,000 m²**: 27.1 next to a listed river (Chao Phraya is on the Annex 2 list), sea, lake Songkhla, beach or national/historical park; 27.2 commercial building for (1) retail or wholesale of daily consumer goods or clothes, (2) building materials, electrical goods or furniture, (3) department store or shopping centre; 27.3 private office; 27.4 several uses in one building, those of 27.2 and 27.3 | **Height ≥ 23 m, or ≥ 10,000 m² on all floors together or on any one floor** | 2568 p. 3 |

All three rows: report filed "ในขั้นขออนุญาตก่อสร้าง หรือหากใช้วิธีการแจ้ง … ให้เสนอในขั้นการแจ้งต่อเจ้าพนักงานท้องถิ่น".

## How the app reads them (see `docs/ASSUMPTIONS.md`, PK-84 rows)

- **Usable floor area (พื้นที่ใช้สอย)** for rows 30 and 31 is read as the building's **total floor area, parking included**. The notification does not define it. This is the stricter reading (repo policy: apply the strictest).
- **Row 27 "whole building":** a building whose only uses besides parking are retail and office counts as wholly retail/office. Otherwise row 27 applies only when retail + office floors together reach 10,000 m² (27.4 lets them be added).
- **Retail floors** are read as 27.2 retail (consumer goods, department store, shopping centre).
- **Row 27.1 (river, coast, park)** is not checked: the app does not know whether a plot touches the Chao Phraya. The row says so.
- **Verdict:** "Report required" shows as **To settle** (an open item before the permit). "Not required" and "Not triggered by size" show as **Pass**: they are numeric comparisons that hold.

## Verbatim Thai (from the page images)

### 2566 ข้อ 3 (PDF p. 3)

```text
ข้อ 3 ให้โครงการ กิจการ หรือการดำเนินการใดของรัฐหรือที่รัฐจะอนุญาต ตามขนาดที่กำหนดไว้ในเอกสารท้ายประกาศ 3 และ 4 เป็นโครงการ กิจการ หรือการดำเนินการซึ่งผู้ดำเนินการหรือผู้ขออนุญาตต้องจัดทำรายงานผลกระทบสิ่งแวดล้อมเบื้องต้น หรือรายงานการประเมินผลกระทบสิ่งแวดล้อม แล้วแต่กรณี
```

### 2566 Annex 4 rows 30 and 31 (PDF p. 24)

```text
30 | โรงแรมหรือสถานที่พักตากอากาศตามกฎหมายว่าด้วยโรงแรม | ที่มีจำนวนห้องพักตั้งแต่ 80 ห้องขึ้นไป หรือมีพื้นที่ใช้สอยตั้งแต่ 4,000 ตารางเมตรขึ้นไป | ในขั้นขออนุญาตก่อสร้าง หรือหากใช้วิธีการแจ้งต่อเจ้าพนักงานท้องถิ่นตามกฎหมายว่าด้วยการควบคุมอาคาร โดยไม่ยื่นขอรับใบอนุญาต ให้เสนอในขั้นการแจ้งต่อเจ้าพนักงานท้องถิ่น แล้วแต่กรณี
31 | อาคารอยู่อาศัยรวมตามกฎหมายว่าด้วยการควบคุมอาคาร | ที่มีจำนวนห้องชุดหรือห้องพักตั้งแต่ 80 ห้องขึ้นไป หรือมีพื้นที่ใช้สอยตั้งแต่ 4,000 ตารางเมตรขึ้นไป | (same stage)
```

### 2568 amendment ข้อ 2 and the new row 27 (PDF pp. 1, 3)

```text
ข้อ 2 ให้ยกเลิกความในลำดับที่ 20 และลำดับที่ 27 ของเอกสารท้ายประกาศ 4 … และให้ใช้ความต่อไปนี้แทน

27 | อาคารสูงหรืออาคารขนาดใหญ่พิเศษตามกฎหมายว่าด้วยการควบคุมอาคาร ซึ่งมีลักษณะที่ตั้งหรือการใช้ประโยชน์ในอาคารอย่างหนึ่งอย่างใดทั้งอาคารหรือที่มีพื้นที่รวมกันตั้งแต่ 10,000 ตารางเมตรขึ้นไป ดังนี้
  27.1 อาคารที่ตั้งอยู่ติดแม่น้ำตามเอกสารท้ายประกาศ 2 ฝั่งทะเล ทะเลสาบสงขลา หรือชายหาด หรือที่ตั้งอยู่ติดหรืออยู่ในอุทยานแห่งชาติหรืออุทยานประวัติศาสตร์
  27.2 อาคารพาณิชย์ ที่ใช้ประโยชน์ในการประกอบธุรกิจอย่างหนึ่งอย่างใดเพื่อ (1) ค้าปลีกหรือค้าส่งซึ่งสินค้าอุปโภคบริโภคที่ใช้ในชีวิตประจำวัน หรือเสื้อผ้าเครื่องนุ่งห่ม แต่ไม่หมายความรวมถึงตลาดตามกฎหมายว่าด้วยการสาธารณสุข (2) ค้าวัสดุหรืออุปกรณ์ที่ใช้ในการก่อสร้าง เครื่องใช้ไฟฟ้า หรือเครื่องเรือน (3) ห้างสรรพสินค้า หรือศูนย์การค้า
  27.3 อาคารที่ใช้เป็นสำนักงานหรือที่ทำการของเอกชน
  27.4 อาคารที่ใช้เพื่อประโยชน์ในกิจการหลายประเภทในอาคารหลังเดียวกัน โดยมีลักษณะการใช้ประโยชน์ในอาคารตามที่กำหนดไว้ในลำดับที่ 27.2 และ 27.3
| ที่มีความสูงตั้งแต่ 23 เมตรขึ้นไป หรือมีพื้นที่รวมกันทุกชั้นหรือชั้นหนึ่งชั้นใดในหลังเดียวกัน ตั้งแต่ 10,000 ตารางเมตรขึ้นไป | ในขั้นขออนุญาตก่อสร้าง หรือหากใช้วิธีการแจ้ง … ให้เสนอในขั้นการแจ้งต่อเจ้าพนักงานท้องถิ่น แล้วแต่กรณี
```

The superseded 2566 row 27 (high-rise or extra-large building next to a river, coast or park, used for retail or wholesale, or as a private office, with no 10,000 m² use test) is kept for reference in `sources/eia/annex4-p23-row27.png`.

## Files

- `sources/pdf/monre-eia-notification-2566-gazette.pdf` (33 pages) and `sources/pdf/monre-eia-amendment-2-2568-gazette.pdf` (4 pages), also served from `public/sources/`.
- `sources/eia/*.png`: the rendered pages the Thai above was read from.
