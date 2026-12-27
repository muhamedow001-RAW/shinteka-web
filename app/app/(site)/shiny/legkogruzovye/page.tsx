import { isLightTruck } from "@/lib/catalog";
import special from "../special";

// «Лёгкогрузовые шины (C)»: только шины с маркировкой C из фида TS (carType "C") — для микроавтобусов, фургонов, Газели.
// Спрос: «шины газель» ~1 тыс./мес по СПб (Вордстат, базовая, 15.12).
const p = special({ id: "legkogruzovye", path: "/shiny/legkogruzovye/", crumb: "Лёгкогрузовые (C)", is: isLightTruck, full: true });
export const generateMetadata = p.generateMetadata;
export default p.Page;
