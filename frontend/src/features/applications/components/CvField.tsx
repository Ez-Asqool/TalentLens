"use client";

import { FileText, FileUp, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { fileSizeLabel } from "../fileChecks";
import { COPY, removeLabel } from "../messages";
import styles from "./ApplicationForm.module.css";
import { FieldMessage } from "./FieldMessage";

type CvFieldProps = {
  file: File | null;
  error: string | null;
  // The server refused the chosen file: the row stays, outlined in red.
  isRefused: boolean;
  isBusy: boolean;
  onChooseFiles: (files: readonly File[]) => void;
  onRemove: () => void;
};

// The CV field (design A02 to A04, E03 to E10). Desktop shows a drop area, tablet and mobile a
// "Choose PDF" button (drag and drop is desktop only); CSS shows the one for the screen size. The
// file input itself is hidden; both open it.
export function CvField({ file, error, isRefused, isBusy, onChooseFiles, onRemove }: CvFieldProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const helperId = `${id}-helper`;
  const messageId = `${id}-message`;
  const describedBy = error ? `${helperId} ${messageId}` : helperId;
  const inputRef = useRef<HTMLInputElement>(null);
  const zoneButtonRef = useRef<HTMLButtonElement>(null);
  const narrowButtonRef = useRef<HTMLButtonElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const focusChooseNext = useRef(false);

  // After Remove, focus goes to the Choose PDF button the screen shows.
  useEffect(() => {
    if (!focusChooseNext.current || file) return;
    focusChooseNext.current = false;
    const visibleButton = [zoneButtonRef.current, narrowButtonRef.current].find(
      (button) => button !== null && button.offsetParent !== null,
    );
    (visibleButton ?? zoneButtonRef.current)?.focus();
  }, [file]);

  const openPicker = () => {
    const input = inputRef.current;
    if (!input) return;
    // Choosing the same file again must still fire a change.
    input.value = "";
    input.click();
  };

  const remove = () => {
    focusChooseNext.current = true;
    onRemove();
  };

  const dragOver = (event: DragEvent) => {
    event.preventDefault();
    if (!isBusy) setIsDragging(true);
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setIsDragging(false);
    if (!isBusy) onChooseFiles(Array.from(event.dataTransfer.files));
  };

  return (
    <div role="group" aria-labelledby={labelId} className={styles.field}>
      <div className={styles.cvHeading}>
        <span id={labelId} className={styles.label}>
          {COPY.cvLabel}
        </span>
        <span id={helperId} className={styles.helper}>
          {COPY.cvHelper}
        </span>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        tabIndex={-1}
        aria-hidden="true"
        className={styles.fileInput}
        onChange={(event) => onChooseFiles(Array.from(event.target.files ?? []))}
      />

      {!file && (
        <>
          <div
            onDragOver={dragOver}
            onDragLeave={() => setIsDragging(false)}
            onDrop={drop}
            className={`${styles.dropZone} ${isDragging ? styles.dropZoneActive : ""} ${error ? styles.dropZoneError : ""}`}
          >
            <span className={styles.dropIcon}>
              <FileUp aria-hidden="true" size={24} />
            </span>
            <span className={styles.dropText}>{isDragging ? COPY.dropAreaDragging : COPY.dropArea}</span>
            <button
              ref={zoneButtonRef}
              type="button"
              onClick={openPicker}
              disabled={isBusy}
              aria-describedby={describedBy}
              className={`tl-press ${styles.secondaryButton}`}
            >
              {COPY.choosePdf}
            </button>
          </div>
          <button
            ref={narrowButtonRef}
            type="button"
            onClick={openPicker}
            disabled={isBusy}
            aria-describedby={describedBy}
            className={`tl-press ${styles.chooseButton} ${error ? styles.chooseButtonError : ""}`}
          >
            <FileUp aria-hidden="true" size={16} className={styles.accentIcon} />
            {COPY.choosePdf}
          </button>
        </>
      )}

      {file && (
        <div className={`tl-enter ${styles.fileRow} ${isRefused ? styles.fileRowRefused : ""}`}>
          <span className={`${styles.fileIcon} ${isRefused ? styles.fileIconRefused : ""}`}>
            <FileText aria-hidden="true" size={16} />
          </span>
          <span className={styles.fileDetails}>
            <span className={styles.fileName}>{file.name}</span>
            <span className={styles.fileSize}>{fileSizeLabel(file.size)}</span>
          </span>
          <button
            type="button"
            onClick={remove}
            disabled={isBusy}
            aria-label={removeLabel(file.name)}
            className={styles.removeButton}
          >
            <X aria-hidden="true" size={16} />
            {COPY.remove}
          </button>
        </div>
      )}

      <FieldMessage id={messageId} error={error} />
    </div>
  );
}
