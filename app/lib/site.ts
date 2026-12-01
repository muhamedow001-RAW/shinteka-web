export const SITE = {
  name: "Шинтека",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://shinteka.ru",
  phone: "+7 (981) 173-66-25",
  phoneHref: "tel:+79811736625",
  /** второй номер — только в подвале (владелец 01.12) */
  phone2: "+7 (900) 201-59-00",
  phone2Href: "tel:+79002015900",
  city: "Санкт-Петербург",
  region: "СПб и Ленобласть",
  ymapsKey: process.env.NEXT_PUBLIC_YMAPS_KEY ?? "",
};

/** Онлайн-запись на монтаж выключена: владелец 01.12 — пока не нужна, клиенты приезжают в часы работы.
 *  Код формы сохранён; включить — BOOKING_ONLINE=1 (и вернуть ссылки на /zapis/ в шапке и на страницах). */
/** Ссылка «открыть в Яндекс Картах» по адресу: точнее примерных координат и не требует ключа */
export const ymapsUrl = (address: string) => `https://yandex.ru/maps/?text=${encodeURIComponent(address)}`;

export const bookingOnline = () => process.env.BOOKING_ONLINE === "1";
