/** Saves a generated file. The link goes beside the button so it stays usable inside a modal dialog. */
export function downloadFile(button: HTMLElement, data: BlobPart, type: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  button.after(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
