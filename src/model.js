/** Create independent rows; do not share mutable default objects between blocks. */
export function createEmptyItem() {
	return { text: '', url: '', source: '', saveToLibrary: false };
}
