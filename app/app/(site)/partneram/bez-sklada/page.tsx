import subPage from "../sub";

/** Кластер «шины без склада / под заказ / дропшиппинг шин / шины оптом» (plans/2026-12-23-b2b-seo). Факты — бриф 07.12. */
const p = subPage({ id: "bez-sklada", path: "/partneram/bez-sklada/", crumb: "Продажа шин без склада", service: "Продажа шин без склада для партнёров в СПб", money: "sell" });
export const generateMetadata = p.generateMetadata;
export default p.Page;
