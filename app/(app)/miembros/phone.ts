/** Celulares colombianos: 10 dígitos que empiezan por 3. Con indicativo: 57 + esos 10. */

function digitsOf(phone: string) {
  return phone.replace(/\D/g, "");
}

/** Número para wa.me (solo dígitos, con indicativo), o null si no se puede armar. */
export function whatsappNumber(phone: string | null | undefined): string | null {
  const digits = digitsOf(phone ?? "");
  if (digits.length === 10 && digits.startsWith("3")) return `57${digits}`;
  if (digits.startsWith("57")) return digits;
  return null;
}

export function whatsappUrl(phone: string | null | undefined): string | null {
  const number = whatsappNumber(phone);
  return number ? `https://wa.me/${number}` : null;
}

/** "3001234567" → "300 123 4567". Si no es un celular colombiano, lo deja como está. */
export function formatPhone(phone: string | null | undefined): string {
  const raw = (phone ?? "").trim();
  let digits = digitsOf(raw);
  if (digits.length === 12 && digits.startsWith("57")) digits = digits.slice(2);
  if (digits.length === 10 && digits.startsWith("3")) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  }
  return raw;
}
