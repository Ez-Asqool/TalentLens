import { describe, expect, it } from "vitest";
import { MAX_CV_SIZE_BYTES, checkChosenFiles, fileSizeLabel } from "./fileChecks";

function fileOf(name: string, size: number, type = "application/pdf"): File {
  const file = new File(["%PDF-"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

describe("checkChosenFiles", () => {
  it("accepts one PDF up to the size limit", () => {
    const file = fileOf("cv.pdf", MAX_CV_SIZE_BYTES);

    expect(checkChosenFiles([file])).toEqual({ file });
  });

  it("knows a PDF by its extension or its type", () => {
    expect(checkChosenFiles([fileOf("CV.PDF", 10, "")])).toHaveProperty("file");
    expect(checkChosenFiles([fileOf("cv", 10, "application/pdf")])).toHaveProperty("file");
  });

  it("refuses more than one file before anything else", () => {
    expect(checkChosenFiles([fileOf("a.pdf", 10), fileOf("b.docx", 10, "x")])).toEqual({
      problem: { kind: "multiple" },
    });
  });

  it("refuses a file that is not a PDF, then one over the limit", () => {
    expect(checkChosenFiles([fileOf("cv.docx", 10, "application/msword")])).toEqual({
      problem: { kind: "notPdf", fileName: "cv.docx" },
    });
    expect(checkChosenFiles([fileOf("big.pdf", MAX_CV_SIZE_BYTES + 1)])).toEqual({
      problem: { kind: "tooLarge", fileName: "big.pdf" },
    });
  });

  it("does nothing when the picker was closed", () => {
    expect(checkChosenFiles([])).toBeNull();
  });
});

describe("fileSizeLabel", () => {
  it("shows kilobytes under a megabyte and megabytes with one decimal from there", () => {
    expect(fileSizeLabel(248 * 1024)).toBe("248 KB");
    expect(fileSizeLabel(10)).toBe("1 KB");
    expect(fileSizeLabel(1.8 * 1024 * 1024)).toBe("1.8 MB");
  });
});
