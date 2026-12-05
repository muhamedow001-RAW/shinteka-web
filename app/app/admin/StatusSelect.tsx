"use client";
import { useTransition } from "react";
import { setBookingStatus, setOrderStatus } from "./actions";
import type { Booking, Order } from "@/lib/types";

const BOOKING: Record<Booking["status"], string> = { new: "Новая", confirmed: "Подтверждена", done: "Выполнена", cancelled: "Отменена" };
const ORDER: Record<Order["status"], string> = { new: "Новый (не обработан)", sent_to_ts: "Передан в Tires Sync", confirmed: "Заказ оформлен", at_point: "На точке (ждём клиента)", issued: "Выдан", cancelled: "Отменён" };

export default function StatusSelect({ kind, id, value }: { kind: "booking" | "order"; id: string; value: string }) {
  const [pending, start] = useTransition();
  const opts = kind === "booking" ? BOOKING : ORDER;
  return (
    <select aria-label="Статус" defaultValue={value} disabled={pending} style={{ height: 36, borderRadius: 6, border: "1px solid var(--c-border)", padding: "0 8px" }}
      onChange={(e) => {
        const v = e.target.value;
        start(() => (kind === "booking" ? setBookingStatus(id, v as Booking["status"]) : setOrderStatus(id, v as Order["status"])));
      }}>
      {Object.entries(opts).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
    </select>
  );
}
