import { isSuv } from "@/lib/catalog";
import special from "../special";

// «Шины для кроссоверов и внедорожников»: только модели, которые производитель сам выпускает в версии SUV/4x4.
// Спрос: «шины для кроссовера» ~27 тыс./мес (Вордстат, 10.12).
const p = special({ id: "krossovery", path: "/shiny/dlya-krossoverov/", crumb: "Для кроссоверов и внедорожников", is: isSuv });
export const generateMetadata = p.generateMetadata;
export default p.Page;
