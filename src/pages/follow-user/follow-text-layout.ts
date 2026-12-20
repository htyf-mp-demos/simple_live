/** Original standard AlertDialog: outer48 + field32 + caret3; min280. */
export function followTextDialogWidth(
  textWidth: number,
  viewportWidth: number,
) {
  const available = Math.max(0, viewportWidth - 80);
  return Math.min(available, Math.max(280, textWidth + 83));
}

/** Original TextField minLines5/maxLines8, line24 and vertical content padding32. */
export function followTextInputHeight(lines: number) {
  return 32 + 24 * Math.max(5, Math.min(8, lines));
}
