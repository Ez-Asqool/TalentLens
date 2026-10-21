import { ChevronLeft, ChevronRight } from "lucide-react";
import { candidatesText } from "../../labels";
import type { CandidatePage } from "../../types";
import styles from "./CandidateList.module.css";

type PaginationProps = {
  result: CandidatePage;
  hasActiveFilters: boolean;
  onPage: (page: number) => void;
};

// "Showing page x of y" with the number of candidates, filtered or not (S4-B13).
export function Pagination({ result, hasActiveFilters, onPage }: PaginationProps) {
  const isFirst = result.page <= 1;
  const isLast = result.page >= result.pageCount;
  const total = hasActiveFilters
    ? `${result.matchingCount} of ${candidatesText(result.totalCount)} match`
    : candidatesText(result.totalCount);

  return (
    <nav aria-label="Pagination" className={styles.pagination}>
      <span className={styles.pageText}>
        Showing page <span className={styles.pageNumber}>{result.page}</span> of {result.pageCount} · {total}
      </span>
      <div className={styles.pageButtons}>
        <button type="button" onClick={() => onPage(result.page - 1)} disabled={isFirst} className={styles.pageButton}>
          <ChevronLeft aria-hidden="true" size={16} />
          Previous
        </button>
        <button type="button" onClick={() => onPage(result.page + 1)} disabled={isLast} className={styles.pageButton}>
          Next
          <ChevronRight aria-hidden="true" size={16} />
        </button>
      </div>
    </nav>
  );
}
