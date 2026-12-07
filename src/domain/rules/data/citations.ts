// Verbatim citations from the archived source PDFs (docs/research/domain/sources/pdf/).
// Generated 2026-12-06 from a page-by-page pdftotext extraction. `page` is the 1-based PDF page.
//
// Thai text: the ASA PDFs' text layer drops the marks ั ี ่ ้ and inserts stray spaces. `thai`
// restores only those marks and spaces; a check confirmed each string equals the raw page text
// once whitespace and those four marks are removed. Thai digits are written as Arabic digits.
import type { Citation } from "../types.ts";

export const CITES = {
  farDef: {
    source: "bkk-plan-2556",
    clause: "ข้อ 4",
    page: 2,
    thai: "“อัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดิน” หมายความว่า อัตราส่วนพื้นที่อาคารรวมทุกชั้นของอาคารทุกหลังต่อพื้นที่ดินที่ใช้เป็นที่ตั้งอาคาร",
    english:
      "FAR means the total floor area of every floor of every building divided by the area of the land the buildings stand on.",
  },
  osrDef: {
    source: "bkk-plan-2556",
    clause: "ข้อ 4",
    page: 2,
    thai: "“อัตราส่วนของที่ว่างต่อพื้นที่อาคารรวม” หมายความว่า อัตราส่วนของที่ว่างอันปราศจากสิ่งปกคลุมของพื้นที่ดินที่ใช้เป็นที่ตั้งอาคารต่อพื้นที่อาคารรวมทุกชั้นของอาคารทุกหลัง",
    english:
      "OSR means the uncovered open space on the building site divided by the total floor area of every floor of every building (measured against floor area, not land area).",
  },
  pa5Zone: {
    source: "bkk-plan-2556",
    clause: "ข้อ 22 para 1",
    page: 48,
    thai: "ข้อ 22 ที่ดินประเภท พ.5 เป็นที่ดินประเภทพาณิชยกรรมที่มีวัตถุประสงค์เพื่อให้ใช้ประโยชน์เป็นศูนย์พาณิชยกรรมหลัก เพื่อส่งเสริมความเป็นศูนย์กลางทางธุรกิจ การค้า การบริการ นันทนาการ และการท่องเที่ยวในระดับภูมิภาคเอเชียตะวันออกเฉียงใต้",
    english:
      "Land zone Por.5 is a commercial zone whose purpose is to serve as the main commercial centre, promoting business, trade, services, recreation and tourism at the South-East Asian regional level.",
  },
  pa5Far: {
    source: "bkk-plan-2556",
    clause: "ข้อ 22 para 3(1)",
    page: 50,
    thai: "(1) มีอัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดินไม่เกิน 10 : 1 ทั้งนี้ ที่ดินแปลงใดที่ได้ใช้ประโยชน์แล้ว หากมีการแบ่งแยกหรือแบ่งโอนไม่ว่าจะกี่ครั้งก็ตาม อัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดินของที่ดินแปลงที่เกิดจากการแบ่งแยกหรือแบ่งโอนทั้งหมดรวมกันต้องไม่เกิน 10 : 1",
    english:
      "In zone Por.5 the FAR must not exceed 10:1, and for a plot already used and later subdivided or transferred, the combined FAR of all resulting plots must also not exceed 10:1.",
  },
  pa5Osr: {
    source: "bkk-plan-2556",
    clause: "ข้อ 22 para 3(2)",
    page: 50,
    thai: "(2) มีอัตราส่วนของที่ว่างต่อพื้นที่อาคารรวมไม่น้อยกว่าร้อยละสาม แต่อัตราส่วนของที่ว่างต้องไม่ต่ำกว่าเกณฑ์ขั้นต่ำของที่ว่างอันปราศจากสิ่งปกคลุมตามกฎหมายว่าด้วยการควบคุมอาคาร",
    english:
      "In zone Por.5 the OSR must be at least 3 percent, but never below the minimum uncovered open space required by the building-control law.",
  },
  permeable: {
    source: "bkk-plan-2556",
    clause: "ข้อ 22 para 3(2)",
    page: 50,
    thai: "และให้มีพื้นที่น้ำซึมผ่านได้เพื่อปลูกต้นไม้ไม่น้อยกว่าร้อยละห้าสิบของพื้นที่ว่าง",
    english: "At least 50 percent of the open space must be permeable ground for planting trees.",
  },
  farBonus: {
    source: "bkk-plan-2556",
    clause: "ข้อ 51",
    page: 77,
    thai: "ข้อ 51 เพื่อให้บรรลุวัตถุประสงค์ของผังเมืองรวมนี้ ให้มีมาตรการเพิ่มอัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดิน ในกรณีดังต่อไปนี้",
    english:
      "To achieve the purposes of this plan, FAR may be increased in the cases listed (ข้อ 52-56 give the individual bonuses).",
  },
  farBonusPublic: {
    source: "bkk-plan-2556",
    clause: "ข้อ 53",
    page: 77,
    thai: "ข้อ 53 ในที่ดินประเภท ย.8 ถึง ย.10 และประเภท พ.2 ถึง พ.5 การใช้ประโยชน์ที่ดินประเภทอาคารสาธารณะตามกฎหมายว่าด้วยการควบคุมอาคาร หากเจ้าของที่ดินหรือผู้ประกอบการได้จัดให้มีพื้นที่โล่งเพื่อประโยชน์สาธารณะหรือสวนสาธารณะในแปลงที่ดินที่ขออนุญาต ให้มีอัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดินเพิ่มได้ไม่เกินร้อยละยี่สิบ โดยพื้นที่อาคารรวมที่เพิ่มขึ้นต้องไม่เกินห้าเท่าของพื้นที่โล่งเพื่อประโยชน์สาธารณะหรือสวนสาธารณะที่จัดให้มีขึ้น",
    english:
      "In zones Yor.8-10 and Por.2-5, a public building (as defined by building-control law) that provides public open space or a public park on the permit plot may raise its FAR by up to 20 percent, with the extra floor area capped at five times the public open space provided.",
  },
  farBonusCap: {
    source: "bkk-plan-2556",
    clause: "ข้อ 57",
    page: 79,
    thai: "ข้อ 57 การเพิ่มอัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดินตามข้อ 51 ถึงข้อ 56 ให้มีอัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดินรวมกันเพิ่มได้ไม่เกินร้อยละยี่สิบ",
    english:
      "All FAR increases under ข้อ 51 to ข้อ 56 combined may raise the FAR by no more than 20 percent.",
  },
  mr33DefHighrise: {
    source: "mr33",
    clause: "ข้อ 1",
    page: 1,
    thai: "“อาคารสูง” หมายความว่า อาคารที่บุคคลอาจเข้าอยู่หรือเข้าใช้สอยได้โดยมีความสูงตั้งแต่ 23.00 เมตรขึ้นไป การวัดความสูงของอาคารให้วัดจากระดับพื้นดินที่ก่อสร้างถึงพื้นดาดฟ้า สำหรับอาคารทรงจั่วหรือปั้นหยาให้วัดจากระดับพื้นดินที่ก่อสร้างถึงยอดผนังของชั้นสูงสุด",
    english:
      "A high-rise building is one people may occupy or use that is 23.00 m or more tall, measured from the construction ground level to the roof deck (to the top of the wall of the highest storey for gable or hip roofs).",
  },
  mr33DefXl: {
    source: "mr33",
    clause: "ข้อ 1",
    page: 1,
    thai: "“อาคารขนาดใหญ่พิเศษ” หมายความว่า อาคารที่ก่อสร้างขึ้นเพื่อใช้อาคารหรือส่วนหนึ่งส่วนใดของอาคารเป็นที่อยู่อาศัยหรือประกอบกิจการประเภทเดียวหรือหลายประเภทโดยมีพื้นที่รวมกันทุกชั้นหรือชั้นหนึ่งชั้นใดในหลังเดียวกันตั้งแต่ 10,000 ตารางเมตรขึ้นไป",
    english:
      "An extra-large building is one built for residential or business use whose floor area, summed over all floors or on any single floor of the same building, is 10,000 square metres or more.",
  },
  mr33Road1: {
    source: "mr33",
    clause: "ข้อ 2 para 1",
    page: 2,
    thai: "ข้อ 2 ที่ดินที่ใช้เป็นที่ตั้งของอาคารสูงหรืออาคารขนาดใหญ่พิเศษที่มีพื้นที่อาคารรวมกันทุกชั้นไม่เกิน 30,000 ตารางเมตร ต้องมีด้านหนึ่งด้านใดของที่ดินนั้นยาวไม่น้อยกว่า 12.00 เมตร ติดถนนสาธารณะที่มีเขตทางกว้างไม่น้อยกว่า 10.00 เมตร ยาวต่อเนื่องกันโดยตลอดจนไปเชื่อมต่อกับถนนสาธารณะอื่นที่มีเขตทางกว้างไม่น้อยกว่า 10.00 เมตร",
    english:
      "For a high-rise or extra-large building with total floor area up to 30,000 m2, one side of the plot at least 12.00 m long must front a public road with right-of-way at least 10.00 m wide that runs continuously to connect with another public road at least 10.00 m wide.",
  },
  mr33Road2: {
    source: "mr33",
    clause: "ข้อ 2 para 2",
    page: 2,
    thai: "สำหรับที่ดินที่ใช้เป็นที่ตั้งของอาคารสูงหรืออาคารขนาดใหญ่พิเศษที่มีพื้นที่อาคารรวมกันทุกชั้นมากกว่า 30,000 ตารางเมตร ต้องมีด้านหนึ่งด้านใดของที่ดินนั้นยาวไม่น้อยกว่า 12.00 เมตร ติดถนนสาธารณะที่มีเขตทางกว้างไม่น้อยกว่า 18.00 เมตร ยาวต่อเนื่องกันโดยตลอดจนไปเชื่อมต่อกับถนนสาธารณะอื่นที่มีเขตทางกว้างไม่น้อยกว่า 18.00 เมตร",
    english:
      "For a high-rise or extra-large building with total floor area over 30,000 m2, one side of the plot at least 12.00 m long must front a public road with right-of-way at least 18.00 m wide that runs continuously to connect with another public road at least 18.00 m wide.",
  },
  mr33Setback: {
    source: "mr33",
    clause: "ข้อ 4",
    page: 2,
    thai: "ข้อ 4 ส่วนที่เป็นขอบเขตนอกสุดของอาคารสูงหรืออาคารขนาดใหญ่พิเศษไม่ว่าจะอยู่ในระดับเหนือพื้นดินหรือต่ำกว่าระดับพื้นดินต้องห่างจากเขตที่ดินของผู้อื่นหรือถนนสาธารณะไม่น้อยกว่า 6.00 เมตร ทั้งนี้ไม่รวมถึงส่วนที่เป็นฐานรากของอาคาร",
    english:
      "The outermost edge of a high-rise or extra-large building, above or below ground, must be at least 6.00 m from other people's land or a public road, excluding the foundations.",
  },
  mr33Far: {
    source: "mr33",
    clause: "ข้อ 5 para 1",
    page: 2,
    thai: "ข้อ 5 อาคารสูงหรืออาคารขนาดใหญ่พิเศษที่ก่อสร้างขึ้นในพื้นที่ดินที่ใช้เป็นที่ตั้งอาคาร ต้องมีค่าสูงสุดของอัตราส่วนพื้นที่อาคารรวมกันทุกชั้นของอาคารทุกหลังต่อพื้นที่ดินที่ใช้เป็นที่ตั้งอาคารไม่เกิน 10 ต่อ 1",
    english:
      "A high-rise or extra-large building must have a maximum ratio of total floor area of all buildings on the site to the site land area of no more than 10 to 1.",
  },
  mr33Open: {
    source: "mr33",
    clause: "ข้อ 6",
    page: 2,
    thai: "ข้อ 6 อาคารสูงหรืออาคารขนาดใหญ่พิเศษต้องมีที่ว่างไม่น้อยกว่าอัตราส่วนดังต่อไปนี้ (1) อาคารที่อยู่อาศัยต้องมีที่ว่างไม่น้อยกว่าร้อยละ 30 ของพื้นที่ดินที่ใช้เป็นที่ตั้งอาคาร (2) อาคารพาณิชย์ โรงงาน อาคารสาธารณะ และอาคารอื่นที่ไม่ได้ใช้เป็นที่อยู่อาศัยต้องมีที่ว่างไม่น้อยกว่าร้อยละ 10 ของพื้นที่ดินที่ใช้เป็นที่ตั้งอาคาร แต่ถ้าอาคารนั้นใช้เป็นที่อยู่อาศัยรวมอยู่ด้วยต้องมีที่ว่างตาม (1)",
    english:
      "A high-rise or extra-large building needs open space of at least 30 percent of the site for residential use, or 10 percent of the site for commercial, factory, public and other non-residential use, but 30 percent if any part is residential.",
  },
  bmaRow: {
    source: "bma-2544",
    clause: "ข้อ 5(4)",
    page: 1,
    thai: "(4) “เขตทาง” หมายความว่า ความกว้างรวมของทางระหว่างแนวที่ดินทั้งสองด้าน ซึ่งรวมความกว้างของผิวจราจร ทางเท้า ที่ว่างสำหรับปลูกต้นไม้ คูน้ำ และอื่นๆ เข้าด้วย",
    english:
      "Right-of-way (khet thang) means the total width of the way between the land lines on both sides, including the carriageway, footpath, planting strips, ditches and the like.",
  },
  bmaPublic: {
    source: "bma-2544",
    clause: "ข้อ 5(109)",
    page: 6,
    thai: "(109) “อาคารสาธารณะ” หมายความว่า อาคารที่ใช้เพื่อประโยชน์ในการชุมนุมได้โดยทั่วไปเพื่อกิจกรรมทางราชการ การเมือง การศึกษา การสังคม การศาสนา การนันทนาการ หรือการพาณิชยกรรม เช่น โรงมหรสพ หอประชุม โรงแรม โรงพยาบาล สถานศึกษา หอสมุด สนามกีฬากลางแจ้ง สถานกีฬาในร่ม ตลาด ห้างสรรพสินค้า ศูนย์การค้า สถานบริการ ท่าอากาศยาน อุโมงค์ สะพาน อาคารจอดรถ สถานีรถ ท่าจอดเรือ โป๊ะจอดเรือ สุสาน ฌาปนสถาน ศาสนสถาน เป็นต้น",
    english:
      "A public building is one used for general public assembly for official, political, educational, social, religious, recreational or commercial activities, for example theatres, halls, hotels, hospitals, schools, markets, shopping centres, car parks and so on.",
  },
  bmaHeight: {
    source: "bma-2544",
    clause: "ข้อ 49 para 1",
    page: 14,
    thai: "ข้อ 49 ความสูงของอาคารไม่ว่าจากจุดหนึ่งจุดใด ต้องไม่เกิน 2 เท่าของระยะราบ วัดจากจุดนั้นไปตั้งฉากกับแนวถนนด้านตรงข้ามของถนนสาธารณะที่อยู่ใกล้อาคารนั้นที่สุด",
    english:
      "The height of a building at any point must not exceed twice the horizontal distance measured from that point perpendicular to the line of the far side of the nearest public road.",
  },
  bmaRoadSetback: {
    source: "bma-2544",
    clause: "ข้อ 50 para 1-2 (items 1-3)",
    page: 15,
    thai: "ข้อ 50 อาคารที่ก่อสร้างหรือดัดแปลงใกล้ถนนสาธารณะที่มีความกว้างน้อยกว่า 6 เมตรให้ร่นแนวอาคารห่างจากกึ่งกลางถนนสาธารณะอย่างน้อย 3 เมตร มิให้มีส่วนของอาคารล้ำเข้ามาในแนวร่นดังกล่าว ยกเว้นรั้วหรือกำแพงกันแนวเขตที่สูงไม่เกิน 2 เมตร อาคารที่สูงเกิน 2 ชั้นหรือเกิน 8 เมตร อาคารขนาดใหญ่ ห้องแถว ตึกแถว อาคารพาณิชย์ โรงงาน อาคารสาธารณะ คลังสินค้า ป้ายหรือสิ่งที่สร้างขึ้นสำหรับติดหรือตั้งป้าย ยกเว้นอาคารอยู่อาศัยสูงไม่เกิน 3 ชั้นหรือไม่เกิน 10 เมตร และพื้นที่ไม่เกิน 1,000 ตารางเมตร ที่ก่อสร้างหรือดัดแปลงใกล้ถนนสาธารณะ ต้องมีระยะร่นดังต่อไปนี้ (1) ถ้าถนนสาธารณะนั้นมีความกว้างน้อยกว่า 10 เมตร ให้ร่นแนวอาคารห่างจากกึ่งกลางถนนสาธารณะอย่างน้อย 6 เมตร (2) ถ้าถนนสาธารณะนั้นมีความกว้างตั้งแต่ 10 เมตรขึ้นไป แต่ไม่เกิน 20 เมตร ให้ร่นแนวอาคารห่างจากเขตถนนสาธารณะอย่างน้อย 1 ใน 10 ของความกว้างของถนนสาธารณะ (3) ถ้าถนนสาธารณะนั้นมีความกว้างเกิน 20 เมตรขึ้นไป ให้ร่นแนวอาคารห่างจากเขตถนนสาธารณะอย่างน้อย 2 เมตร",
    english:
      "Any building near a public road narrower than 6 m must be set back at least 3 m from the road centreline; in addition, taller or larger buildings (over 2 storeys or 8 m, large, commercial, public, warehouse buildings and so on) must set back at least 6 m from the centreline if the road is under 10 m wide, at least one tenth of the road width from the road boundary if it is 10 to 20 m wide, and at least 2 m from the road boundary if it is wider than 20 m.",
  },
  bmaOpen: {
    source: "bma-2544",
    clause: "ข้อ 52 intro, (1), (2)",
    page: 15,
    thai: "ข้อ 52 อาคารแต่ละหลังหรือหน่วยต้องมีที่ว่างตามที่กำหนด ดังต่อไปนี้ (1) อาคารอยู่อาศัย ต้องมีที่ว่างไม่น้อยกว่า 30 ใน 100 ส่วนของพื้นที่ที่ดิน (2) ห้องแถว ตึกแถว อาคารพาณิชย์ โรงงาน อาคารสาธารณะและอาคารอื่น ซึ่งไม่ได้ใช้เป็นที่อยู่อาศัย ต้องมีที่ว่างไม่น้อยกว่า 10 ใน 100 ส่วนของพื้นที่ที่ดิน แต่ถ้าอาคารนั้นใช้เป็นที่อยู่อาศัยด้วยต้องมีที่ว่างตาม (1)",
    english:
      "Each building must have open space of at least 30 percent of the land area if residential, or at least 10 percent of the land area for shophouses, commercial, factory, public and other non-residential buildings, but 30 percent if also used as housing.",
  },
  bmaOpenings: {
    source: "bma-2544",
    clause: "ข้อ 54",
    page: 16,
    thai: "ข้อ 54 อาคารด้านชิดที่ดินเอกชน ช่องเปิด ประตู หน้าต่าง ช่องระบายอากาศ หรือริมระเบียงสำหรับชั้น 2 ลงมาหรือสูงไม่เกิน 9 เมตร ต้องอยู่ห่างเขตที่ดินไม่น้อยกว่า 2 เมตร และสำหรับชั้น 3 ขึ้นไปหรือสูงเกิน 9 เมตร ต้องห่างไม่น้อยกว่า 3 เมตร",
    english:
      "On the side adjoining private land, openings, doors, windows, vents and balcony edges must be at least 2 m from the boundary for the 2nd floor and below or up to 9 m high, and at least 3 m for the 3rd floor and above or above 9 m.",
  },
  mr55Public: {
    source: "mr55",
    clause: "ข้อ 1 (definition)",
    page: 1,
    thai: "“อาคารสาธารณะ” หมายความว่า อาคารที่ใช้เพื่อประโยชน์ในการชุมนุมคนได้โดยทั่วไป เพื่อกิจกรรมทางราชการ การเมือง การศึกษา การศาสนา การสังคม การนันทนาการ หรือการพาณิชยกรรม เช่น โรงมหรสพ หอประชุม โรงแรม โรงพยาบาล สถานศึกษา หอสมุด สนามกีฬากลางแจ้ง สนามกีฬาในร่ม ตลาด ห้างสรรพสินค้า ศูนย์การค้า สถานบริการ ท่าอากาศยาน อุโมงค์ สะพาน อาคารจอดรถ สถานีรถ ท่าจอดเรือ โป๊ะจอดเรือ สุสาน ฌาปนสถาน ศาสนสถาน เป็นต้น",
    english:
      "A public building is one used for general public assembly for official, political, educational, religious, social, recreational or commercial activities, for example theatres, halls, hotels, hospitals, schools, markets, shopping centres, car parks and so on.",
  },
  mr55Height: {
    source: "mr55",
    clause: "ข้อ 44 para 1",
    page: 9,
    thai: "ข้อ 44 ความสูงของอาคารไม่ว่าจากจุดหนึ่งจุดใด ต้องไม่เกินสองเท่าของระยะราบ วัดจากจุดนั้นไปตั้งฉากกับแนวเขตด้านตรงข้ามของถนนสาธารณะที่อยู่ใกล้อาคารนั้นที่สุด",
    english:
      "The height of a building at any point must not exceed twice the horizontal distance measured from that point perpendicular to the boundary line on the far side of the nearest public road.",
  },
  bcaS9: {
    source: "bca-2522",
    clause: "มาตรา 9 para 1-2",
    page: 5,
    thai: "มาตรา 9 ในกรณีที่ได้มีการออกกฎกระทรวงกำหนดเรื่องใดตามมาตรา 8 แล้ว ให้ราชการส่วนท้องถิ่นถือปฏิบัติตามกฎกระทรวงนั้น เว้นแต่เป็นกรณีตามมาตรา 10 ในกรณีที่ยังมิได้มีการออกกฎกระทรวงกำหนดเรื่องใดตามมาตรา 8 ให้ราชการส่วนท้องถิ่นมีอำนาจออกข้อบัญญัติท้องถิ่นกำหนดเรื่องนั้นได้",
    english:
      "Where a Ministerial Regulation has been issued on a matter under section 8, local authorities must follow it (except as section 10 allows); where none has been issued, the local authority may make a local ordinance on that matter.",
  },
  bcaS10: {
    source: "bca-2522",
    clause: "มาตรา 10 para 1 (items 1-2) and para 2",
    page: 5,
    thai: "มาตรา 10 ในกรณีที่ได้มีการออกกฎกระทรวงกำหนดเรื่องใดตามมาตรา 8 แล้ว ให้ราชการส่วนท้องถิ่นมีอำนาจออกข้อบัญญัติท้องถิ่นในเรื่องนั้นได้ในกรณีดังต่อไปนี้ (1) เป็นการออกข้อบัญญัติท้องถิ่นกำหนดรายละเอียดในเรื่องนั้นเพิ่มเติมจากที่กำหนดไว้ในกฎกระทรวงโดยไม่ขัดหรือแย้งกับกฎกระทรวงดังกล่าว (2) เป็นการออกข้อบัญญัติท้องถิ่นกำหนดเรื่องนั้นขัดหรือแย้งกับกฎกระทรวงดังกล่าวเนื่องจากมีความจำเป็นหรือมีเหตุผลพิเศษเฉพาะท้องถิ่น การออกข้อบัญญัติท้องถิ่นตาม (2) ให้มีผลใช้บังคับได้เมื่อได้รับความเห็นชอบจากคณะกรรมการควบคุมอาคารและได้รับอนุมัติจากรัฐมนตรี",
    english:
      "Even where a Ministerial Regulation exists, a local authority may make an ordinance that adds detail without conflicting with it, or one that conflicts with it for special local necessity, the latter taking effect only with Building Control Committee approval and the Minister's sanction.",
  },
  // Story 3 (PK-39): parking (BMA ข้อ 84–85) and the พ.5 use-in-zone road tests (plan ข้อ 22).
  bmaParkingHotel: {
    source: "bma-2544",
    clause: "ข้อ 84(2)",
    page: 27,
    thai: "(2) โรงแรมที่มีห้องพักไม่เกิน 100 ห้อง ให้มีที่จอดรถไม่น้อยกว่า 10 คัน สำหรับห้องพัก 30 ห้องแรก ส่วนที่เกิน 30 ห้องให้มีที่จอดรถ 1 คันต่อจำนวนห้องพัก 5 ห้อง โรงแรมที่มีห้องพักเกิน 100 ห้องให้มีที่จอดรถตามอัตราที่กำหนดไว้ในวรรคหนึ่งสำหรับห้องพัก 100 ห้องแรก ส่วนที่เกิน 100 ห้องให้มีที่จอดรถ 1 คันต่อจำนวนห้องพัก 10 ห้อง",
    english:
      "A hotel of up to 100 rooms needs at least 10 parking spaces for the first 30 rooms, then 1 space per 5 rooms; above 100 rooms, the first 100 rooms follow that rate and the rest need 1 space per 10 rooms.",
  },
  bmaParkingCondo: {
    source: "bma-2544",
    clause: "ข้อ 84(3)",
    page: 27,
    thai: "(3) อาคารอยู่อาศัยรวมหรืออาคารชุด ให้มีที่จอดรถ 1 คันต่อ 1 ห้องชุด",
    english: "A multi-family residential building or condominium needs 1 parking space per unit.",
  },
  bmaParkingRetail: {
    source: "bma-2544",
    clause: "ข้อ 84(5)",
    page: 27,
    thai: "(5) อาคารสรรพสินค้า ให้มีที่จอดรถ 1 คันต่อพื้นที่อาคาร 20 ตารางเมตร",
    english: "A department store needs 1 parking space per 20 m² of floor area.",
  },
  bmaParkingOffice: {
    source: "bma-2544",
    clause: "ข้อ 84(6)",
    page: 28,
    thai: "(6) สำนักงาน ให้มีที่จอดรถ 1 คันต่อพื้นที่อาคาร 60 ตารางเมตร",
    english: "An office needs 1 parking space per 60 m² of floor area.",
  },
  bmaParkingLarge: {
    source: "bma-2544",
    clause: "ข้อ 84(16)",
    page: 28,
    thai: "(16) อาคารขนาดใหญ่ ให้มีที่จอดรถ 1 คันต่อพื้นที่อาคาร 120 ตารางเมตร หรือให้มีที่จอดรถตามจำนวนที่กำหนดของแต่ละประเภทของอาคารที่ใช้เป็นที่ประกอบกิจการในอาคารขนาดใหญ่นั้นรวมกัน ทั้งนี้ ให้ถือที่จอดรถจำนวนที่มากกว่าเป็นเกณฑ์บังคับ ยกเว้น โรงงาน คลังสินค้า",
    english:
      "A large building needs 1 parking space per 120 m² of floor area, or the sum of the spaces each use inside it requires, whichever is greater (factories and warehouses excepted).",
  },
  bmaParkingMixed: {
    source: "bma-2544",
    clause: "ข้อ 85",
    page: 28,
    thai: "ข้อ 85 การคำนวณที่จอดรถตามที่กำหนดไว้ในข้อ 84 ให้คำนวณตามประเภทการใช้สอยรวมกัน หรือประเภทอาคารโดยให้ใช้จำนวนที่จอดรถรวมที่มากกว่าเป็นเกณฑ์ หากมีเศษของจำนวนที่จอดรถในแต่ละประเภทการใช้สอย ให้คิดเป็นที่จอดรถ 1 คันของแต่ละประเภท",
    english:
      "Parking under ข้อ 84 is calculated by adding up the uses, or by building type, taking the larger total; a fraction of a space for any use counts as 1 space for that use.",
  },
  pa5Hotel: {
    source: "bkk-plan-2556",
    clause: "ข้อ 22 para 2(8)",
    page: 49,
    thai: "(8) โรงแรมตามกฎหมายว่าด้วยโรงแรมที่มีจำนวนห้องพักเกิน 80 ห้อง เว้นแต่ที่ตั้งอยู่ริมถนนสาธารณะที่มีขนาดเขตทางไม่น้อยกว่า 12 เมตร หรือตั้งอยู่ภายในระยะ 500 เมตร จากบริเวณโดยรอบสถานีรถไฟฟ้าขนส่งมวลชน",
    english:
      "In zone Por.5 a hotel with more than 80 rooms is banned unless it fronts a public road with a right-of-way of at least 12 m, or lies within 500 m of a mass-transit station.",
  },
  pa5Retail: {
    source: "bkk-plan-2556",
    clause: "ข้อ 22 para 2(9)",
    page: 49,
    thai: "(9) การประกอบพาณิชยกรรมที่มีพื้นที่ประกอบการเกิน 10,000 ตารางเมตร เว้นแต่ที่ตั้งอยู่ริมถนนสาธารณะที่มีขนาดเขตทางไม่น้อยกว่า 16 เมตร หรือตั้งอยู่ภายในระยะ 500 เมตร จากบริเวณโดยรอบสถานีรถไฟฟ้าขนส่งมวลชน",
    english:
      "In zone Por.5 commerce with more than 10,000 m² of business floor area is banned unless it fronts a public road with a right-of-way of at least 16 m, or lies within 500 m of a mass-transit station.",
  },
  pa5Office: {
    source: "bkk-plan-2556",
    clause: "ข้อ 22 para 2(10)",
    page: 49,
    thai: "(10) สำนักงานที่มีพื้นที่ประกอบการเกิน 10,000 ตารางเมตร เว้นแต่ที่ตั้งอยู่ริมถนนสาธารณะที่มีขนาดเขตทางไม่น้อยกว่า 12 เมตร หรือตั้งอยู่ภายในระยะ 500 เมตร จากบริเวณโดยรอบสถานีรถไฟฟ้าขนส่งมวลชน",
    english:
      "In zone Por.5 an office with more than 10,000 m² of business floor area is banned unless it fronts a public road with a right-of-way of at least 12 m, or lies within 500 m of a mass-transit station.",
  },
  // Checked later, on drawings (FR-034, Story 4). The detailed fire, accessibility and energy
  // codes are not archived; these Act clauses are what make them apply to the drawings.
  bcaS8Fire: {
    source: "bca-2522",
    clause: "มาตรา 8 para 1(4)",
    page: 4,
    thai: "มาตรา 8 เพื่อประโยชน์แห่งความมั่นคงแข็งแรง ความปลอดภัย การป้องกันอัคคีภัย การสาธารณสุข การรักษาคุณภาพสิ่งแวดล้อม การผังเมือง การสถาปัตยกรรม และการอำนวยความสะดวกแก่การจราจร ตลอดจนการอื่นที่จำเป็นเพื่อปฏิบัติตามพระราชบัญญัตินี้ ให้รัฐมนตรีโดยคำแนะนำของคณะกรรมการควบคุมอาคารมีอำนาจออกกฎกระทรวงกำหนด (4) แบบและวิธีการเกี่ยวกับการติดตั้งระบบประปา ก๊าซ ไฟฟ้า เครื่องกล ความปลอดภัยเกี่ยวกับอัคคีภัยหรือภัยพิบัติอย่างอื่น และการป้องกันอันตรายเมื่อมีเหตุชุลมุนวุ่นวาย",
    english:
      "For strength, safety, fire prevention, public health, environmental quality, town planning, architecture and traffic, the Minister may issue Ministerial Regulations setting (4) the design and installation of water, gas, electrical and mechanical systems, safety against fire and other disasters, and protection in a disturbance.",
  },
  bcaS8Systems: {
    source: "bca-2522",
    clause: "มาตรา 8 para 1(6)",
    page: 4,
    thai: "(6) ระบบการจัดการเกี่ยวกับสภาพแวดล้อมของอาคาร เช่น ระบบการจัดแสงสว่าง การระบายอากาศ การปรับอากาศ การฟอกอากาศ การระบายน้ำ การบำบัดน้ำเสีย และการกำจัดขยะมูลฝอยและสิ่งปฏิกูล",
    english:
      "Ministerial Regulations may also set (6) the building's environmental systems, such as lighting, ventilation, air conditioning, air purification, drainage, wastewater treatment and refuse disposal.",
  },
  bcaS39bis6: {
    source: "bca-2522",
    clause: "มาตรา 39 ทวิ para 1(6)",
    page: 12,
    thai: "(6) หนังสือรับรองของบุคคลตาม (1) และ (2) ซึ่งรับรองว่าตนเป็นผู้รับผิดชอบงานออกแบบอาคาร หรือเป็นผู้รับผิดชอบงานออกแบบและคำนวณอาคาร แล้วแต่กรณี พร้อมทั้งรับรองว่าการออกแบบอาคาร และการออกแบบและคำนวณอาคารดังกล่าว ถูกต้องตามบทบัญญัติแห่งพระราชบัญญัตินี้ กฎกระทรวงและข้อบัญญัติท้องถิ่นที่ออกตามพระราชบัญญัตินี้ และกฎหมายอื่นที่เกี่ยวข้อง ทั้งนี้ สำหรับอาคารที่ต้องจัดให้มีสิ่งอำนวยความสะดวกสำหรับผู้พิการ ผู้ทุพพลภาพ คนชรา หรือผู้สูงอายุ ตามที่กฎหมายกำหนด ให้รับรองการเข้าถึงและใช้ประโยชน์ได้จากอาคารและสิ่งอำนวยความสะดวกนั้นด้วย",
    english:
      "When building by notification, the architect and engineer certify that the design complies with this Act, its Ministerial Regulations and local ordinances, and other relevant laws; where the law requires facilities for disabled, infirm or elderly people, they also certify that the building and those facilities can be reached and used.",
  },
  // EIA trigger (PK-84). Both gazette PDFs have an unreadable text layer: this Thai was read from
  // the rendered page images (docs/research/domain/sources/eia/*.png, eia-trigger.md).
  eiaCl3: {
    source: "monre-eia-2566",
    clause: "ข้อ 3",
    page: 3,
    thai: "ข้อ 3 ให้โครงการ กิจการ หรือการดำเนินการใดของรัฐหรือที่รัฐจะอนุญาต ตามขนาดที่กำหนดไว้ในเอกสารท้ายประกาศ 3 และ 4 เป็นโครงการ กิจการ หรือการดำเนินการซึ่งผู้ดำเนินการหรือผู้ขออนุญาตต้องจัดทำรายงานผลกระทบสิ่งแวดล้อมเบื้องต้น หรือรายงานการประเมินผลกระทบสิ่งแวดล้อม แล้วแต่กรณี",
    english:
      "A project the state will permit, at a size set in Annex 3 or 4, needs a preliminary environmental report (Annex 3) or a full environmental impact assessment report (Annex 4) from its developer or applicant.",
  },
  eiaHotel: {
    source: "monre-eia-2566",
    clause: "Annex 4 row 30",
    page: 24,
    thai: "30 โรงแรมหรือสถานที่พักตากอากาศตามกฎหมายว่าด้วยโรงแรม ที่มีจำนวนห้องพักตั้งแต่ 80 ห้องขึ้นไป หรือมีพื้นที่ใช้สอยตั้งแต่ 4,000 ตารางเมตรขึ้นไป ในขั้นขออนุญาตก่อสร้าง หรือหากใช้วิธีการแจ้งต่อเจ้าพนักงานท้องถิ่นตามกฎหมายว่าด้วยการควบคุมอาคาร โดยไม่ยื่นขอรับใบอนุญาต ให้เสนอในขั้นการแจ้งต่อเจ้าพนักงานท้องถิ่น แล้วแต่กรณี",
    english:
      "A hotel or resort under the Hotel Act with 80 rooms or more, or 4,000 m² of usable floor area or more, needs an EIA report, filed with the building-permit application (or with the notification, when building by notification).",
  },
  eiaResidential: {
    source: "monre-eia-2566",
    clause: "Annex 4 row 31",
    page: 24,
    thai: "31 อาคารอยู่อาศัยรวมตามกฎหมายว่าด้วยการควบคุมอาคาร ที่มีจำนวนห้องชุดหรือห้องพักตั้งแต่ 80 ห้องขึ้นไป หรือมีพื้นที่ใช้สอยตั้งแต่ 4,000 ตารางเมตรขึ้นไป ในขั้นขออนุญาตก่อสร้าง หรือหากใช้วิธีการแจ้งต่อเจ้าพนักงานท้องถิ่นตามกฎหมายว่าด้วยการควบคุมอาคาร โดยไม่ยื่นขอรับใบอนุญาต ให้เสนอในขั้นการแจ้งต่อเจ้าพนักงานท้องถิ่น แล้วแต่กรณี",
    english:
      "A residential building (Building Control Act) with 80 units or rooms or more, or 4,000 m² of usable floor area or more, needs an EIA report, filed with the building-permit application (or with the notification).",
  },
  eiaHighRise: {
    source: "monre-eia-2568",
    clause: "Annex 4 row 27",
    page: 3,
    thai: "27 อาคารสูงหรืออาคารขนาดใหญ่พิเศษตามกฎหมายว่าด้วยการควบคุมอาคาร ซึ่งมีลักษณะที่ตั้งหรือการใช้ประโยชน์ในอาคารอย่างหนึ่งอย่างใดทั้งอาคารหรือที่มีพื้นที่รวมกันตั้งแต่ 10,000 ตารางเมตรขึ้นไป ดังนี้ 27.1 อาคารที่ตั้งอยู่ติดแม่น้ำตามเอกสารท้ายประกาศ 2 ฝั่งทะเล ทะเลสาบสงขลา หรือชายหาด หรือที่ตั้งอยู่ติดหรืออยู่ในอุทยานแห่งชาติหรืออุทยานประวัติศาสตร์ 27.2 อาคารพาณิชย์ ที่ใช้ประโยชน์ในการประกอบธุรกิจอย่างหนึ่งอย่างใดเพื่อ (1) ค้าปลีกหรือค้าส่งซึ่งสินค้าอุปโภคบริโภคที่ใช้ในชีวิตประจำวัน หรือเสื้อผ้าเครื่องนุ่งห่ม แต่ไม่หมายความรวมถึงตลาดตามกฎหมายว่าด้วยการสาธารณสุข (2) ค้าวัสดุหรืออุปกรณ์ที่ใช้ในการก่อสร้าง เครื่องใช้ไฟฟ้า หรือเครื่องเรือน (3) ห้างสรรพสินค้า หรือศูนย์การค้า 27.3 อาคารที่ใช้เป็นสำนักงานหรือที่ทำการของเอกชน 27.4 อาคารที่ใช้เพื่อประโยชน์ในกิจการหลายประเภทในอาคารหลังเดียวกัน โดยมีลักษณะการใช้ประโยชน์ในอาคารตามที่กำหนดไว้ในลำดับที่ 27.2 และ 27.3 ที่มีความสูงตั้งแต่ 23 เมตรขึ้นไป หรือมีพื้นที่รวมกันทุกชั้นหรือชั้นหนึ่งชั้นใดในหลังเดียวกัน ตั้งแต่ 10,000 ตารางเมตรขึ้นไป",
    english:
      "A high-rise (23 m or taller) or extra-large building (10,000 m² or more on all floors, or on any one floor) needs an EIA report when, for the whole building or over a combined 10,000 m² or more, it is: 27.1 next to a listed river, the sea, Songkhla lake, a beach or a national or historical park; 27.2 a commercial building for retail or wholesale of daily goods or clothes, building materials, electrical goods or furniture, or a department store or shopping centre; 27.3 a private office; or 27.4 a mix of the 27.2 and 27.3 uses in one building.",
  },
  // Story 11 (PK-47): zone ย.10 (Bangkok Comprehensive Plan B.E. 2556 ข้อ 17, pages 35–37).
  ya10Zone: {
    source: "bkk-plan-2556",
    clause: "ข้อ 17 para 1",
    page: 35,
    thai: "ข้อ 17 ที่ดินประเภท ย.10 เป็นที่ดินประเภทที่อยู่อาศัยหนาแน่นมากที่มีวัตถุประสงค์เพื่อรองรับการอยู่อาศัยในบริเวณพื้นที่เขตเมืองชั้นในที่ต่อเนื่องกับย่านพาณิชยกรรมศูนย์กลางเมืองและเขตการให้บริการของระบบขนส่งมวลชน",
    english:
      "Land zone Yor.10 is a high-density residential zone whose purpose is to accommodate housing in the inner-city area adjoining the central business district and the mass-transit service area.",
  },
  ya10Far: {
    source: "bkk-plan-2556",
    clause: "ข้อ 17 para 3(1)",
    page: 37,
    thai: "(1) มีอัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดินไม่เกิน 8 : 1 ทั้งนี้ ที่ดินแปลงใดที่ได้ใช้ประโยชน์แล้ว หากมีการแบ่งแยกหรือแบ่งโอนไม่ว่าจะกี่ครั้งก็ตาม อัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดินของที่ดินแปลงที่เกิดจากการแบ่งแยกหรือแบ่งโอนทั้งหมดรวมกันต้องไม่เกิน 8 : 1",
    english:
      "In zone Yor.10 the FAR must not exceed 8:1, and for a plot already used and later subdivided or transferred, the combined FAR of all resulting plots must also not exceed 8:1.",
  },
  ya10Osr: {
    source: "bkk-plan-2556",
    clause: "ข้อ 17 para 3(2)",
    page: 37,
    thai: "(2) มีอัตราส่วนของที่ว่างต่อพื้นที่อาคารรวมไม่น้อยกว่าร้อยละสี่ แต่อัตราส่วนของที่ว่างต้องไม่ต่ำกว่าเกณฑ์ขั้นต่ำของที่ว่างอันปราศจากสิ่งปกคลุมตามกฎหมายว่าด้วยการควบคุมอาคาร",
    english:
      "In zone Yor.10 the OSR must be at least 4 percent, but never below the minimum uncovered open space required by the building-control law.",
  },
  ya10Permeable: {
    source: "bkk-plan-2556",
    clause: "ข้อ 17 para 3(2)",
    page: 37,
    thai: "และให้มีพื้นที่น้ำซึมผ่านได้เพื่อปลูกต้นไม้ไม่น้อยกว่าร้อยละห้าสิบของพื้นที่ว่าง",
    english: "At least 50 percent of the open space must be permeable ground for planting trees.",
  },
  ya10Hotel: {
    source: "bkk-plan-2556",
    clause: "ข้อ 17 para 2(8)",
    page: 36,
    thai: "(8) โรงแรมตามกฎหมายว่าด้วยโรงแรมที่มีจำนวนห้องพักเกิน 80 ห้อง เว้นแต่ที่ตั้งอยู่ริมถนนสาธารณะที่มีขนาดเขตทางไม่น้อยกว่า 12 เมตร หรือตั้งอยู่ภายในระยะ 500 เมตร จากบริเวณโดยรอบสถานีรถไฟฟ้าขนส่งมวลชน",
    english:
      "In zone Yor.10 a hotel with more than 80 rooms is banned unless it fronts a public road with a right-of-way of at least 12 m, or lies within 500 m of a mass-transit station.",
  },
  ya10Retail5k: {
    source: "bkk-plan-2556",
    clause: "ข้อ 17 para 2(9)(ก)",
    page: 36,
    thai: "(ก) การประกอบพาณิชยกรรมที่มีพื้นที่ประกอบการเกิน 5,000 ตารางเมตร แต่ไม่เกิน 10,000 ตารางเมตร ที่ตั้งอยู่ริมถนนสาธารณะที่มีขนาดเขตทางไม่น้อยกว่า 12 เมตร หรือตั้งอยู่ภายในระยะ 500 เมตร จากบริเวณโดยรอบสถานีรถไฟฟ้าขนส่งมวลชน",
    english:
      "In zone Yor.10 commerce with more than 5,000 m² and up to 10,000 m² of business floor area is allowed only if it fronts a public road with a right-of-way of at least 12 m, or lies within 500 m of a mass-transit station.",
  },
  ya10Retail10k: {
    source: "bkk-plan-2556",
    clause: "ข้อ 17 para 2(9)(ข)",
    page: 36,
    thai: "(ข) การประกอบพาณิชยกรรมที่มีพื้นที่ประกอบการเกิน 10,000 ตารางเมตร ที่ตั้งอยู่ริมถนนสาธารณะที่มีขนาดเขตทางไม่น้อยกว่า 16 เมตร หรือตั้งอยู่ภายในระยะ 500 เมตร จากบริเวณโดยรอบสถานีรถไฟฟ้าขนส่งมวลชน",
    english:
      "In zone Yor.10 commerce with more than 10,000 m² of business floor area is allowed only if it fronts a public road with a right-of-way of at least 16 m, or lies within 500 m of a mass-transit station.",
  },
  ya10Office: {
    source: "bkk-plan-2556",
    clause: "ข้อ 17 para 2(10)",
    page: 36,
    thai: "(10) สำนักงานที่มีพื้นที่ประกอบการเกิน 10,000 ตารางเมตร เว้นแต่ที่ตั้งอยู่ริมถนนสาธารณะที่มีขนาดเขตทางไม่น้อยกว่า 12 เมตร หรือตั้งอยู่ภายในระยะ 500 เมตร จากบริเวณโดยรอบสถานีรถไฟฟ้าขนส่งมวลชน",
    english:
      "In zone Yor.10 an office with more than 10,000 m² of business floor area is banned unless it fronts a public road with a right-of-way of at least 12 m, or lies within 500 m of a mass-transit station.",
  },
} as const satisfies Record<string, Citation>;
