/**
 * Doto's zero is a thin diamond; its capital O is what an LED board really shows. Only for the eye:
 * use it in an aria-hidden element, with the real value in a visually hidden one next to it.
 */
export const lit = (text) => String(text).replaceAll('0', 'O')
