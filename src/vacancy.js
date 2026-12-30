export function vacancyFromInput(raw) {
  const text = String(raw ?? "").trim();
  if (text === "") return null;
  if (!/^\d+$/.test(text)) return { error: "Vacancies must be a whole number, or left blank if unknown." };
  const value = Number(text);
  if (value > 500) return { error: "Vacancies must be 500 or fewer." };
  return value;
}
