import { fireEvent, screen } from "@testing-library/react";

// The shared Select (components/Select.tsx) from a page test: its trigger is a button named by
// the field label followed by the shown value, for example "Fit label Strong match". It is found
// in a closed filter container too, which is hidden from screen readers but keeps its values.
export function selectTrigger(fieldName: string, scope: Pick<typeof screen, "getByRole"> = screen): HTMLElement {
  return scope.getByRole("button", { name: new RegExp(`^${fieldName} `), hidden: true });
}

// The value the trigger shows.
export function selectedText(fieldName: string, scope: Pick<typeof screen, "getByRole"> = screen): string {
  return selectTrigger(fieldName, scope).textContent ?? "";
}

// Opens the field and picks an option by its name. The list is rendered into the body.
export function chooseOption(fieldName: string, optionName: string): void {
  fireEvent.click(selectTrigger(fieldName));
  fireEvent.click(screen.getByRole("option", { name: optionName }));
}

// The names of the options of the open list, in order.
export function optionNames(): string[] {
  return screen.getAllByRole("option").map((option) => option.textContent ?? "");
}
