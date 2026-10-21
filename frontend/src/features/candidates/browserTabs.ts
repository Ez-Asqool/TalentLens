// Opening and downloading the CV in the browser. Kept apart so the tests can replace them.

// A new tab opened at once, while the click still counts as the user's action: a tab opened
// after waiting for the signed link would be blocked by Safari and some Firefox settings.
// The tab cannot reach this page (opener cleared). Null when the browser blocked it.
export function openBlankTab(): Window | null {
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  return tab;
}

export function showInTab(tab: Window, url: string): void {
  tab.location.href = url;
}

// The download link answers as an attachment (D-53), so the browser saves the file and this
// page stays where it is.
export function startDownload(url: string): void {
  window.location.assign(url);
}

// Whether the browser can show a PDF inside the page (S4-E21). Browsers without the property
// are assumed to have a viewer, as all supported browsers do (NFR-3).
export function hasPdfViewer(): boolean {
  return navigator.pdfViewerEnabled !== false;
}
