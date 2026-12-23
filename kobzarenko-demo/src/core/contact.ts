// Regla de email compartida por el formulario y el Worker: parte local sin punto al inicio, al final ni doble;
// dominio de etiquetas válidas (sin guion en los bordes ni guion bajo) y TLD de letras. Admite letras no latinas.
export const EMAIL_RE = /^(?!\.)(?!.*\.\.)[\p{L}\p{N}.!#$%&'*+/=?^_`{|}~-]{1,64}(?<!\.)@(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+\p{L}{2,24}$/u;
