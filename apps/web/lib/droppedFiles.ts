/** Every file in what was dropped, with its path in `webkitRelativePath`. A dropped folder arrives as one empty file otherwise. */
export async function droppedFiles(data: DataTransfer): Promise<File[]> {
  // The list is gone after the first `await`.
  const entries = Array.from(data.items, (item) => item.webkitGetAsEntry?.() ?? null).filter((e) => e !== null);
  if (entries.length === 0) return Array.from(data.files);
  return (await Promise.all(entries.map(filesIn))).flat();
}

async function filesIn(entry: FileSystemEntry): Promise<File[]> {
  if (entry.isFile) {
    const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
    return [Object.defineProperty(file, 'webkitRelativePath', { value: entry.fullPath.replace(/^\//, ''), configurable: true })];
  }
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  const files: File[] = [];
  // It hands out 100 at a time.
  for (;;) {
    const some = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (some.length === 0) return files;
    for (const child of some) files.push(...(await filesIn(child)));
  }
}
