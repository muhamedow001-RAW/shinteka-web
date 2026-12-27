/** Телефон РФ → +7XXXXXXXXXX или null */
export function normPhone(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  const n = d.length === 11 && (d[0] === "7" || d[0] === "8") ? d.slice(1) : d.length === 10 ? d : null;
  return n && n[0] === "9" ? `+7${n}` : n && /^[3-8]/.test(n) ? `+7${n}` : null;
}

/** «+7 (981) 173-66-25» — один вид номера на всём сайте */
export const phoneText = (e164: string) => e164.replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/, "+7 ($1) $2-$3-$4");
