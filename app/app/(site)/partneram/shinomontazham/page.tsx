import subPage from "../sub";

/** Кластер «шины для шиномонтажа / для СТО / поставщик шин для шиномонтажа» (plans/2026-12-23-b2b-seo). Факты — бриф 07.12. */
const p = subPage({ id: "shinomontazham", path: "/partneram/shinomontazham/", crumb: "Шиномонтажам и СТО", service: "Шины для шиномонтажей и СТО в СПб", money: "sell" });
export const generateMetadata = p.generateMetadata;
export default p.Page;
