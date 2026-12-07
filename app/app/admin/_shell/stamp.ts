/** Отпечаток данных: форма-редактор с key={stamp(данные)} пересоздаётся, когда данные сменились (откат версии) */
export const stamp = (data: unknown) => {
  const s = JSON.stringify(data) ?? "";
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i);
  return (h >>> 0).toString(36);
};
