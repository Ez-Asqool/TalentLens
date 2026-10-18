import { describe, expect, it } from "vitest";
import { PASSWORD_MAX_LENGTH, PASSWORD_REQUIRED_CHARACTER_SETS } from "@/lib/constants";
import {
  checkPasswordRules,
  countCharacters,
  countUtf8Bytes,
  isPasswordTooLong,
  meetsAllPasswordRules,
} from "./passwordRules";

function unmetRules(password: string): string[] {
  return checkPasswordRules(password)
    .filter((result) => !result.isMet)
    .map((result) => result.id);
}

describe("checkPasswordRules (S1-B11, S1-B12)", () => {
  it("meets every rule with a normal strong password", () => {
    expect(unmetRules("Quiet-Ledger42")).toEqual([]);
    expect(meetsAllPasswordRules("Quiet-Ledger42")).toBe(true);
  });

  it("rejects the password that started this change", () => {
    expect(unmetRules("12345678")).toEqual(["lowercase", "uppercase", "symbol"]);
  });

  it.each([
    ["AB1!CDEF", "lowercase"],
    ["ab1!cdef", "uppercase"],
    ["Ab!cdefg", "digit"],
    ["Ab1cdefg", "symbol"],
    ["Ab1!def", "length"],
  ])("%j misses only %s (S1-AC18)", (password, missing) => {
    expect(unmetRules(password)).toEqual([missing]);
  });

  it("returns the rules in checklist order", () => {
    expect(checkPasswordRules("").map((result) => result.id)).toEqual([
      "length",
      "lowercase",
      "uppercase",
      "digit",
      "symbol",
    ]);
  });

  it.each(Array.from(PASSWORD_REQUIRED_CHARACTER_SETS.symbol))(
    "counts %j as the symbol",
    (symbol) => {
      expect(unmetRules(`Abcdef1${symbol}`)).toEqual([]);
    },
  );

  it("counts letters outside a-z and A-Z toward the length only (S1-E14)", () => {
    expect(unmetRules("ÉCOLE1!x")).toEqual([]);
    expect(unmetRules("école1!X")).toEqual([]);
    expect(unmetRules("ABC1!éèê")).toEqual(["lowercase"]);
    expect(unmetRules("abc1!ÉÈÊ")).toEqual(["uppercase"]);
    expect(unmetRules("Abc1مرحبا")).toEqual(["symbol"]);
  });

  it("does not count a space as a symbol, and counts it toward the length (S1-E15)", () => {
    expect(unmetRules("Abcdef1 ")).toEqual(["symbol"]);
    expect(unmetRules(" Ab1!de ")).toEqual([]);
  });

  it.each(["€", "£", "×", "¡", "…", "＠"])(
    "does not count %j as a symbol (S1-E16)",
    (character) => {
      expect(unmetRules(`Abcdef1${character}`)).toEqual(["symbol"]);
    },
  );

  it("counts code points, not UTF-16 units, toward the minimum", () => {
    // Each emoji is 2 UTF-16 units but 1 character.
    expect(countCharacters("Ab1!😀😀😀")).toBe(7);
    expect(unmetRules("Ab1!😀😀😀")).toEqual(["length"]);
  });
});

describe("isPasswordTooLong (S1-AC22, S1-E17)", () => {
  it("counts UTF-8 bytes", () => {
    expect(countUtf8Bytes("é")).toBe(2);
    expect(countUtf8Bytes("😀")).toBe(4);
  });

  it("accepts PASSWORD_MAX_LENGTH ASCII bytes and rejects one more", () => {
    const atLimit = "Aa1!" + "x".repeat(PASSWORD_MAX_LENGTH - 4);
    expect(isPasswordTooLong(atLimit)).toBe(false);
    expect(isPasswordTooLong(atLimit + "x")).toBe(true);
  });

  it('accepts "Aa1!" + 34 "é" (72 bytes) and rejects "Aa1!" + 35 "é" (74 bytes)', () => {
    const accepted = "Aa1!" + "é".repeat(34);
    const rejected = "Aa1!" + "é".repeat(35);
    expect(countUtf8Bytes(accepted)).toBe(72);
    expect(countUtf8Bytes(rejected)).toBe(74);
    expect(isPasswordTooLong(accepted)).toBe(false);
    expect(isPasswordTooLong(rejected)).toBe(true);
    expect(meetsAllPasswordRules(accepted)).toBe(true);
  });
});
