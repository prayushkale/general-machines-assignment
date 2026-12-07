import { describe, expect, it } from "vitest";
import { locate, normalize, parseWords, type Word } from "./locate.ts";

const w = (text: string, x: number, y: number): Word => ({
  text,
  x0: x,
  y0: y,
  x1: x + 10,
  y1: y + 12,
});

describe("normalize", () => {
  it("drops spaces, quotes and Thai marks, and writes Thai digits as Arabic", () => {
    expect(normalize("“อัตรา” ข้อ ๒๒")).toBe(normalize("อตรา ขอ 22"));
    expect(normalize("น้ำ")).toBe(normalize("นํา"));
  });
});

describe("parseWords", () => {
  it("reads word boxes from pdftotext -bbox-layout output, decoding entities", () => {
    const html = `<line><word xMin="1.5" yMin="2" xMax="3" yMax="4">ข้อ</word>
      <word xMin="5" yMin="2" xMax="9" yMax="4">A&amp;B</word></line>`;
    expect(parseWords(html)).toEqual([
      { text: "ข้อ", x0: 1.5, y0: 2, x1: 3, y1: 4 },
      { text: "A&B", x0: 5, y0: 2, x1: 9, y1: 4 },
    ]);
  });
});

describe("locate", () => {
  const words = [
    w("หัวเรื่อง", 0, 0),
    w("ข้อ", 0, 20),
    w("๒๒", 20, 20),
    w("ที่ดิน", 40, 20),
    w("ท้าย", 0, 40),
  ];

  it("boxes exactly the words the quote covers", () => {
    expect(locate(words, "ข้อ 22 ที่ดิน")).toEqual({ x0: 0, y0: 20, x1: 50, y1: 32, exact: true });
  });

  it("matches a quote whose text layer lost tone marks and spacing", () => {
    expect(locate([w("ขอ", 0, 0), w("22ทดน", 10, 0)], "ข้อ 22 ที่ดิน")).toMatchObject({
      x0: 0,
      x1: 20,
    });
  });

  it("falls back to the quote's head and tail when the middle differs", () => {
    const long = "ก".repeat(30) + "ข".repeat(40) + "ค".repeat(30);
    const page = [w("ก".repeat(30), 0, 0), w("x".repeat(40), 0, 20), w("ค".repeat(30), 0, 40)];
    expect(locate(page, long)).toEqual({ x0: 0, y0: 0, x1: 10, y1: 52, exact: false });
  });

  it("returns undefined when the quote is not on the page", () => {
    expect(locate(words, "ไม่มีข้อความนี้ในหน้า")).toBeUndefined();
  });
});
