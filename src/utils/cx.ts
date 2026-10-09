/** Joins class names, skipping empty and falsy values. */
export function cx(...classes: (string | false | undefined)[]) {
  return classes.filter(Boolean).join(' ')
}
