import { ChevronLeft, ChevronRight } from "lucide-react";
import { candidatesText } from "@/lib/countText";
import styles from "./Pagination.module.css";

type PaginationProps = {
  page: number;
  pageCount: number;
  matchingCount: number;
  totalCount: number;
  hasActiveFilters: boolean;
  onPage: (page: number) => void;
};

// "Showing page x of y" with the number of candidates, filtered or not (S4-B13, S6-B9). Used by a
// version's candidate list; the candidate list has its own copy, ListPagination (Day 22 cleanup).
export function Pagination({ page, pageCount, matchingCount, totalCount, hasActiveFilters, onPage }: PaginationProps) {
  const isFirst = page <= 1;
  const isLast = page >= pageCount;
  const total = hasActiveFilters
    ? `${matchingCount} of ${candidatesText(totalCount)} match`
    : candidatesText(totalCount);

  return (
    <nav aria-label="Pagination" className={styles.pagination}>
      <span className={styles.pageText}>
        Showing page <span className={styles.pageNumber}>{page}</span> of {pageCount} · {total}
      </span>
      <div className={styles.pageButtons}>
        <button type="button" onClick={() => onPage(page - 1)} disabled={isFirst} className={styles.pageButton}>
          <ChevronLeft aria-hidden="true" size={16} />
          Previous
        </button>
        <button type="button" onClick={() => onPage(page + 1)} disabled={isLast} className={styles.pageButton}>
          Next
          <ChevronRight aria-hidden="true" size={16} />
        </button>
      </div>
    </nav>
  );
}
