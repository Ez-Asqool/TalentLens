import { MAX_CV_SIZE_MB } from "@/lib/constants";

// The CV checks the browser makes when a file is chosen or dropped (design assumption: count,
// type and size). Everything else (English, pages, password, text, read time) is decided by the
// server after Submit (S3-B5).

// 1 MB = 1024 x 1024 bytes (Constants table, MAX_CV_SIZE_MB).
const BYTES_PER_MB = 1024 * 1024;
export const MAX_CV_SIZE_BYTES = MAX_CV_SIZE_MB * BYTES_PER_MB;
const PDF_TYPE = "application/pdf";

export type ChooseTimeProblem =
  | { kind: "multiple" }
  | { kind: "notPdf"; fileName: string }
  | { kind: "tooLarge"; fileName: string };

export type ChosenFiles = { file: File } | { problem: ChooseTimeProblem };

// Null when nothing was chosen (the picker was closed).
export function checkChosenFiles(files: readonly File[]): ChosenFiles | null {
  if (files.length === 0) return null;
  if (files.length > 1) return { problem: { kind: "multiple" } };
  const [file] = files;
  const isPdf = file.name.toLowerCase().endsWith(".pdf") || file.type === PDF_TYPE;
  if (!isPdf) return { problem: { kind: "notPdf", fileName: file.name } };
  if (file.size > MAX_CV_SIZE_BYTES) return { problem: { kind: "tooLarge", fileName: file.name } };
  return { file };
}

// "248 KB" under a megabyte, "1.8 MB" from a megabyte (design Copy: chosen file).
export function fileSizeLabel(bytes: number): string {
  const kilobytes = 1024;
  if (bytes < BYTES_PER_MB) return `${Math.max(1, Math.round(bytes / kilobytes))} KB`;
  return `${(bytes / BYTES_PER_MB).toFixed(1)} MB`;
}
