import { describe, expect, it } from "vitest";
import {
  ALL,
  DEFAULT_FILTERS,
  activeFilterCount,
  filterErrorMessage,
  filterErrorSummary,
  filterErrorsFromApi,
  listQueryToSearch,
  parseListQuery,
  validateFilters,
  type ListFilters,
  type ListQuery,
} from "./listQuery";

function parse(search: string) {
  return parseListQuery(new URLSearchParams(search));
}

function filters(changes: Partial<ListFilters>): ListFilters {
  return { ...DEFAULT_FILTERS, ...changes };
}

describe("list address (S4-B18, S4-B22)", () => {
  it("gives the defaults for an empty address, and an empty address for the defaults", () => {
    const { query, needsRewrite } = parse("");
    expect(query).toEqual({ filters: DEFAULT_FILTERS, sort: "newest", page: 1 });
    expect(needsRewrite).toBe(false);
    expect(listQueryToSearch(query)).toBe("");
  });

  it("round-trips every filter, the sort, and the page", () => {
    const query: ListQuery = {
      filters: { status: "evaluated", fit: "possible", scoreMin: "50", scoreMax: "74", yearsMin: "2", yearsMax: "10" },
      sort: "score_desc",
      page: 3,
    };
    const search = listQueryToSearch(query);
    expect(search).toBe("status=evaluated&fit=possible&score_min=50&score_max=74&years_min=2&years_max=10&sort=score_desc&page=3");
    expect(parse(search)).toEqual({ query, needsRewrite: false });
  });

  it("uses the backend's query names, so the list request repeats the address", () => {
    expect(listQueryToSearch({ filters: filters({ scoreMin: "60" }), sort: "score_asc", page: 1 })).toBe(
      "score_min=60&sort=score_asc",
    );
  });

  it("keeps an invalid range value as typed, so it can be shown with its message", () => {
    expect(parse("score_min=abc&years_max=-3").query.filters).toEqual(filters({ scoreMin: "abc", yearsMax: "-3" }));
    expect(parse("score_min=abc").needsRewrite).toBe(false);
  });

  it("trims range values in the address", () => {
    expect(listQueryToSearch({ filters: filters({ scoreMin: " 60 " }), sort: "newest", page: 1 })).toBe("score_min=60");
  });

  it.each([
    ["status=hired", { status: "all" }],
    ["fit=great", { fit: "all" }],
    ["sort=name", { sort: "newest" }],
  ])("replaces an unknown value by its default and asks for a rewrite: %s", (search, expected) => {
    const { query, needsRewrite } = parse(search);
    expect(needsRewrite).toBe(true);
    expect({ ...query.filters, sort: query.sort }).toMatchObject(expected);
  });

  it.each(["0", "-1", "abc", "1.5", "", "99999999999999999999"])("gives page 1 for an invalid page %j (S4-E16)", (page) => {
    const { query, needsRewrite } = parse(`page=${page}`);
    expect(query.page).toBe(1);
    expect(needsRewrite).toBe(true);
  });

  it("keeps a page beyond the last: the backend brings it back (S4-E16)", () => {
    expect(parse("page=40").query.page).toBe(40);
  });
});

describe("filter validation (S4-B17, S4-AC22)", () => {
  it("accepts empty filters and whole numbers in range, at both ends", () => {
    expect(validateFilters(DEFAULT_FILTERS)).toEqual({});
    expect(validateFilters(filters({ scoreMin: "0", scoreMax: "100", yearsMin: "0", yearsMax: "60" }))).toEqual({});
    expect(validateFilters(filters({ scoreMin: " 75 " }))).toEqual({});
  });

  it.each(["4.5", "abc", "1e2", "٥", "+5", "5 0"])("rejects %j as not a whole number", (value) => {
    expect(validateFilters(filters({ scoreMin: value }))).toEqual({ score_min: "not_whole_number" });
  });

  it.each([
    [{ scoreMin: "-1" }, { score_min: "out_of_range" }],
    [{ scoreMax: "101" }, { score_max: "out_of_range" }],
    [{ yearsMin: "-5" }, { years_min: "out_of_range" }],
    [{ yearsMax: "61" }, { years_max: "out_of_range" }],
  ])("rejects a value outside its range: %j", (changes, expected) => {
    expect(validateFilters(filters(changes))).toEqual(expected);
  });

  it("puts minimum above maximum on the minimum field, for both groups", () => {
    expect(validateFilters(filters({ scoreMin: "80", scoreMax: "60", yearsMin: "10", yearsMax: "5" }))).toEqual({
      score_min: "min_above_max",
      years_min: "min_above_max",
    });
    expect(validateFilters(filters({ scoreMin: "60", scoreMax: "60" }))).toEqual({});
  });

  it("does not compare a range whose other end is itself invalid", () => {
    expect(validateFilters(filters({ scoreMin: "80", scoreMax: "120" }))).toEqual({ score_max: "out_of_range" });
  });

  it("builds the messages from the constants", () => {
    expect(filterErrorMessage("score_min", "not_whole_number")).toBe("Enter a whole number.");
    expect(filterErrorMessage("score_max", "out_of_range")).toBe("Enter a score from 0 to 100.");
    expect(filterErrorMessage("years_min", "out_of_range")).toBe("Enter years from 0 to 60.");
    expect(filterErrorMessage("years_min", "min_above_max")).toBe("Minimum must not be more than maximum.");
    expect(filterErrorSummary(1)).toBe("1 filter needs a fix before it can be applied.");
    expect(filterErrorSummary(3)).toBe("3 filters need a fix before they can be applied.");
  });
});

describe("backend rule codes (architecture.md section 4)", () => {
  it("maps the range fields and their rules, and ignores the rest", () => {
    expect(
      filterErrorsFromApi([
        { field: "score_min", rule: "min_above_max" },
        { field: "years_max", rule: "out_of_range" },
        { field: "score_max", rule: "not_whole_number" },
        { field: "status", rule: "invalid" },
        { field: "years_min", rule: "something_new" },
      ]),
    ).toEqual({ score_min: "min_above_max", years_max: "out_of_range", score_max: "not_whole_number" });
  });
});

describe("activeFilterCount", () => {
  it("counts filter groups, not inputs; the sort is not a filter", () => {
    expect(activeFilterCount(DEFAULT_FILTERS)).toBe(0);
    expect(activeFilterCount(filters({ status: "evaluated", scoreMin: "60", scoreMax: "90" }))).toBe(2);
    expect(activeFilterCount(filters({ fit: "weak", yearsMax: "3" }))).toBe(2);
  });
});

describe("a version's candidate list has no status filter (S6-B7, S6-B17)", () => {
  function parseWithoutStatus(search: string) {
    return parseListQuery(new URLSearchParams(search), { hasStatusFilter: false });
  }

  it("ignores a status in the address and asks for it to be removed", () => {
    const { query, needsRewrite } = parseWithoutStatus("status=failed&fit=strong&score_min=60&sort=score_desc&page=2");
    expect(query.filters.status).toBe(ALL);
    expect(listQueryToSearch(query)).toBe("fit=strong&score_min=60&sort=score_desc&page=2");
    expect(needsRewrite).toBe(true);
  });

  it("keeps a clean address as it is", () => {
    const { query, needsRewrite } = parseWithoutStatus("fit=weak&years_max=3");
    expect(listQueryToSearch(query)).toBe("fit=weak&years_max=3");
    expect(needsRewrite).toBe(false);
  });

  it("still checks the other filters with the Spec 4 rules", () => {
    const { query } = parseWithoutStatus("score_min=high&years_max=80");
    expect(validateFilters(query.filters)).toEqual({ score_min: "not_whole_number", years_max: "out_of_range" });
  });
});
