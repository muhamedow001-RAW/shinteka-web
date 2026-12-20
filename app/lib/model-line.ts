/** Линейка модели: без хвоста SUV / FR SUV. Отдельный файл без импортов — нужен и сводке бренда, и страницам моделей */
export const lineOf = (model: string) => model.replace(/\s+(FR\s+)?SUV$/i, "").trim();
