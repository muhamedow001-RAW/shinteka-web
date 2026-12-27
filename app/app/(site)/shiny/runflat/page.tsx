import { isRunflat } from "@/lib/catalog";
import special from "../special";

// «Шины RunFlat»: только позиции с признаком runflat из фида Tires Sync (без догадок по названию).
// Спрос по СПб (Вордстат, 17.12): «зимние шины runflat» 83/мес, «шины runflat 225» 42, «runflat r17» 28, «r19» 24, «шипованные runflat» 23.
const p = special({ id: "runflat", path: "/shiny/runflat/", crumb: "RunFlat", is: isRunflat });
export const generateMetadata = p.generateMetadata;
export default p.Page;
