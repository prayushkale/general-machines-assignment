---
source_url: https://download.asa.or.th/03media/04law/cba/mr/mr35-33-upd69.pdf
authority: Ministry of Interior, under the Building Control Act B.E. 2522. Consolidated text with amendments (MR 42/2537, MR 50/2540 and later), compiled by the Association of Siamese Architects (ASA). The "upd69" file name suggests it was updated in B.E. 2569 (2026)
document_name: กฎกระทรวง ฉบับที่ 33 (พ.ศ. 2535) ออกตามความในพระราชบัญญัติควบคุมอาคาร พ.ศ. 2522 (Ministerial Regulation No. 33, high-rise and extra-large buildings)
effective_date: 1992 (B.E. 2535); clauses 2–6 as amended by MR 50 (B.E. 2540)
retrieved_date: 2026-12-05
sections_covered: ข้อ 1 (definitions), ข้อ 2 (road access & frontage), ข้อ 3 (fire lane), ข้อ 4 (6 m setback), ข้อ 5 (FAR 10:1), ข้อ 6 (open space 30 % / 10 % of land)
local_copy: docs/research/domain/sources/pdf/mr33-2535-consolidated-asa.pdf (sha256 2eba308ef7a92b745eb2c753ccdfb2ed32b2083f27da027786454cb103c7d47b)
---

# Ministerial Regulation 33 (1992): high-rise and extra-large buildings

**When it applies:** to any **high-rise building** (อาคารสูง: height **≥ 23 m**, measured from ground to roof deck) or any **extra-large building** (อาคารขนาดใหญ่พิเศษ: **≥ 10,000 m²** in total, or on any one floor). Almost every condo tower our tool proposes is one of these. That makes this law the main source of the **6 m setback ring**.

| Clause | Rule (plain English) | Engine use |
|---|---|---|
| ข้อ 2 para 1 | Total GFA ≤ 30,000 m²: one side of the plot ≥ **12 m** long must front a public road with right-of-way **≥ 10 m**, and that road must connect to another road ≥ 10 m | Pass/fail check on road width and frontage length |
| ข้อ 2 para 2 | Total GFA > 30,000 m²: the same, but the road must be **≥ 18 m** | Pass/fail check. This can cap GFA at 30,000 m² on a narrow road |
| ข้อ 2 para 3 | The frontage strip ≥ 12 m wide must run clear to the building, for fire-truck access | Note only |
| ข้อ 3 | A **6 m** fire-truck lane must run uncovered around the building | Covered by the 6 m setback (ข้อ 4) |
| ข้อ 4 | The building's outermost edge, **above or below ground**, must be **≥ 6 m** from neighbouring land and from public roads (foundations excepted) | **Inward offset of 6 m on every plot edge** |
| ข้อ 5 | FAR of all buildings on the site **≤ 10 : 1** | Hard cap, applied on top of the zone FAR |
| ข้อ 6(1) | Residential: open space **≥ 30 % of land area** | Footprint ≤ 70 % of the plot |
| ข้อ 6(2) | Commercial and other uses: **≥ 10 % of land**. If any part is residential, (1) applies | Footprint ≤ 90 % of the plot, or 70 % for mixed use with housing |

**Definition of open space (ที่ว่าง, ข้อ 1 as amended by MR 50):** land with no roof or structure over it. It may hold pools, ponds or outdoor parking. It also counts structures ≤ 1.20 m above ground that have nothing over them.

**Extraction note:** the ASA PDF uses a font that drops some Thai vowel marks when converted to text (ี, ั, ้, ่), so read "ทีว่าง" as "ที่ว่าง". Every number and clause number came through intact. They were checked against the layout output.

## Verbatim Thai excerpts

### ข้อ 1 — definitions: high-rise (อาคารสูง), extra-large building (อาคารขนาดใหญ่พิเศษ)

```text
 “อาคารสูง” หมายความว่า อาคารทีบุคคลอาจเข้าอยู่หรือเข้าใช้สอยได้โดยมีความสูงตังแต่ 23.00 เมตรขึนไป การ
วัดความสูงของอาคารให้ว ัดจากระดับพืนดินทีก่อสร้างถึงพืนดาดฟ้ า สําหรับอาคารทรงจัวหรือปั นหยาให้ว ัดจากระดับพืนดินที
ก่อสร้างถึงยอดผนังของชันสูงสุด
 “อาคารขนาดใหญ่พิเศษ” หมายความว่า อาคารทีก่อสร้างขึนเพือใช้อาคารหรือส่วนหนึงส่วนใดของอาคารเป็ นทีอยู่
อาศัยหรือประกอบกิจการประเภทเดียวหรือหลายประเภทโดยมีพืนทีรวมกันทุกชันหรือชันหนึงชันใดในหลังเดียวกันตังแต่
10,000 ตารางเมตรขึนไป
 1 “พืนทีอาคาร” หมายความว่า พืนทีของพืนของอาคารแต่ละชันทีบุคคลเข้าอยู่หรือเข้าใช้สอยได้ภายในขอบเขตด้าน
```

### หมวด 1 ข้อ 2–6 — road access, fire lane, 6 m setback, FAR 10:1, open space

```text
 หมวด 1
 ลักษณะของอาคาร เนื อทีว่างของภายนอกอาคารและแนวอาคาร
 5 ข้อ 2ทีดินทีใช้เป็ นทีตังของอาคารสูงหรืออาคารขนาดใหญ่พิเศษทีมีพืนทีอาคารรวมกันทุกชันไม่เกิน 30,000
ตารางเมตร ต้องมีด้านหนึงด้านใดของทีดินนันยาวไม่น้อยกว่า 12.00 เมตร ติดถนนสาธารณะทีมีเขตทางกว้างไม่น้อยกว่า
10.00 เมตร ยาวต่อเนืองกันโดยตลอดจนไปเชือมต่อกับถนนสาธารณะอืนทีมีเขตทางกว้างไม่น้อยกว่า 10.00 เมตร
 สําหรับทีดินทีใช้เป็ นทีตังของอาคารสูงหรืออาคารขนาดใหญ่พิเศษทีมีพืนทีอาคารรวมกันทุกชันมากกว่า 30,000
ตารางเมตร ต้องมีด้านหนึงด้านใดของทีดินนันยาวไม่น้อยกว่า 12.00 เมตร ติดถนนสาธารณะทีมีเขตทางกว้างไม่น้อยกว่า
18.00 เมตร ยาวต่อเนืองกันโดยตลอดจนไปเชือมต่อกับถนนสาธารณะอืนทีมีเขตทางกว้างไม่น้อยกว่า 18.00 เมตร
 ทีดินด้านทีติดถนนสาธารณะตามวรรคหนึงและวรรคสอง ต้องมีความกว้างไม่น้อยกว่า 12.00 เมตร ยาวต่อเนืองกัน
โดยตลอดจนถึงบริเวณทีตังของอาคาร และทีดินนันต้องว่างเพือสามารถใช้เป็ นทางเข้าออกของรถดับเพลิงได้โดยสะดวกด้วย
 6 ข้อ 3อาคารสูงหรืออาคารขนาดใหญ่ พิเศษต้องจัดให้มีถนนทีมีผิวการจราจรกว้างไม่น้อยกว่า 6.00 เมตร ที
ปราศจากสิงปกคลุมโดยรอบอาคาร เพือให้รถดับเพลิงสามารถเข้าออกได้โดยสะดวก
 ถนนตามวรรคหนึงจะอยู่ในระยะห้ามก่อสร้างอาคารบางชนิดหรือบางประเภทริมถนนหรือทางหลวงตามข้อบัญญัติ
ท้องถินหรือตามกฎหมายทีเกียวข้องก็ได้
 ในกรณีทีมีข้อบัญญัติท้องถินหรือกฎหมายทีเกียวข้องกําหนดแนวสร้างหรือขยายถนนใช้บ ังคับ ให้เริมนับความกว้าง
ของถนนตามวรรคหนึงตังแต่แนวนัน
 7 ข้อ 4 ส่วนทีเป็ นขอบเขตนอกสุดของอาคารสูงหรืออาคารขนาดใหญ่พิเศษไม่ว่าจะอยู่ในระดับเหนือพืนดินหรือตํา
กว่าระดับพืนดินต้องห่างจากเขตทีดินของผู้อืนหรือถนนสาธารณะไม่น้อยกว่า 6.00 เมตร ทังนี ไม่รวมถึงส่วนทีเป็ นฐานรากของ
อาคาร
 7 ข้อ 5 อาคารสูงหรืออาคารขนาดใหญ่ พิเศษทีก่อสร้างขึนในพืนทีดินทีใช้เป็ นทีตังอาคาร ต้องมีค่าสูงสุดของ
อัตราส่วนพืนทีอาคารรวมกันทุกชันของอาคารทุกหลังต่อพืนทีดินทีใช้เป็ นทีตังอาคารไม่เกิน 10 ต่อ 1
 ในกรณีทีมีอาคารอืนใดหรือจะมีการก่อสร้างอาคารอืนใดในพืนทีดินทีใช้เป็ นทีตังอาคารเดียวกันกับอาคารสูงหรือ
อาคารขนาดใหญ่พิเศษ ต้องมีค่าสูงสุดของอัตราส่วนพืนทีอาคารรวมกันทุกชันของอาคารทุกหลังต่อพืนทีดินทีใช้เป็ นทีตัง
อาคารไม่เกิน 10 ต่อ 1 ด้วย
 7 ข้อ 6อาคารสูงหรืออาคารขนาดใหญ่พิเศษต้องมีทีว่างไม่น้อยกว่าอัตราส่วนดังต่อไปนี
 (1) อาคารทีอยู่อาศัยต้องมีทีว่างไม่น้อยกว่าร้อยละ 30 ของพืนทีดินทีใช้เป็ นทีตังอาคาร
 (2) อาคารพาณิชย์ โรงงาน อาคารสาธารณะ และอาคารอืนทีไม่ได้ใช้เป็ นทีอยู่อาศัยต้องมีทีว่างไม่น้อย
กว่าร้อยละ 10 ของพืนทีดินทีใช้เป็ นทีตังอาคาร แต่ถ้าอาคารนันใช้เป็ นทีอยู่อาศัยรวมอยู่ด้วยต้องมีทีว่างตาม (1)
4 ข้อ 1 ทวิ เพิมโดย กฎกระทรวง ฉบับที 42 (พ.ศ. 2537)
5 ข้อ 2 แก้ไขโดย ข้อ 5 แห่งกฎกระทรวง ฉบับที 50 (พ.ศ. 2540)
6 ข้อ 3 แก้ไขโดย ข้อ 6 แห่งกฎกระทรวง ฉบับที 50 (พ.ศ. 2540)
7 ข้อ 4 ข้อ 5 ข้อ 6 ข้อ 7 และข้อ 8 แก้ไขโดย ข้อ 7 แห่งกฎกระทรวง ฉบับที 50 (พ.ศ. 2540)
```
