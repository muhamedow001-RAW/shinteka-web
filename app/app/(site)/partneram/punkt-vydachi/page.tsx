import subPage from "../sub";

/** Кластер «пункт выдачи шин» (plans/2026-12-23-b2b-seo). Факты — бриф 07.12; потолок ₽ за шину не писать. */
const p = subPage({ id: "punkt-vydachi", path: "/partneram/punkt-vydachi/", crumb: "Пункт выдачи шин", service: "Пункт выдачи шин Шинтеки на точке партнёра", money: "pickup" });
export const generateMetadata = p.generateMetadata;
export default p.Page;
