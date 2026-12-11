import { describe, expect, it } from "vitest";
import { collapsePersonNameParts } from "../src/modules/staff/person-name.pure";

describe("collapsePersonNameParts", () => {
  it("familiya ism ichida qaytarilsa, bir marta qoladi", () => {
    expect(
      collapsePersonNameParts({
        last_name: "Nabiyev",
        first_name: "Nabiyev Muxammad",
        middle_name: null
      })
    ).toEqual({
      last_name: "Nabiyev",
      first_name: "Muxammad",
      middle_name: "",
      display: "Nabiyev Muxammad"
    });
  });

  it("ism sharif bilan bir xil bo‘lsa, sharif tushadi", () => {
    expect(
      collapsePersonNameParts({
        last_name: "Xojiyev",
        first_name: "Xojiyev Akram",
        middle_name: "Akram"
      }).display
    ).toBe("Xojiyev Akram");
  });

  it("otasining ismi ism oxirida takrorlansa, alohida qoladi", () => {
    expect(
      collapsePersonNameParts({
        last_name: "FAZILOVA",
        first_name: "FAZILOVA DILRABOXON ODILJON QIZI",
        middle_name: "ODILJON QIZI"
      })
    ).toEqual({
      last_name: "FAZILOVA",
      first_name: "DILRABOXON",
      middle_name: "ODILJON QIZI",
      display: "FAZILOVA DILRABOXON ODILJON QIZI"
    });
  });

  it("toza ismni o‘zgartirmaydi", () => {
    expect(
      collapsePersonNameParts({ last_name: "Boqiyev", first_name: "Abdullo", middle_name: null }).display
    ).toBe("Boqiyev Abdullo");
  });
});
