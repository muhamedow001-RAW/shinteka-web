/** Страницы с личной ссылкой заказа: их адрес даёт доступ к заказу, поэтому в счётчики он не уходит (152-ФЗ). Предпросмотр из админки — тоже */
export const isPrivatePath = (p: string) => /^\/(zakaz|prosmotr)(\/|$)/.test(p);

/** Главная — или её предпросмотр в админке */
export const isHomePath = (p: string | null) => p === "/" || /^\/prosmotr\/(glavnaya|obshee)\/?$/.test(p ?? "");
