export const SITE = {
  name: "Шинтека",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://shinteka.ru",
  phone: "+7 (812) 000-00-00",
  phoneHref: "tel:+78120000000",
  city: "Санкт-Петербург",
  region: "СПб и Ленобласть",
  ymapsKey: process.env.NEXT_PUBLIC_YMAPS_KEY ?? "",
};

/** Онлайн-запись на монтаж выключена: владелец 01.12 — пока не нужна, клиенты приезжают в часы работы.
 *  Код формы сохранён; включить — BOOKING_ONLINE=1 (и вернуть ссылки на /zapis/ в шапке и на страницах). */
export const bookingOnline = () => process.env.BOOKING_ONLINE === "1";
