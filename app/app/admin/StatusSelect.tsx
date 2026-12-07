"use client";
import { useTransition } from "react";
import { setBookingStatus } from "./actions";
import type { Booking } from "@/lib/types";

// Только для записей на монтаж (раздел скрыт: онлайн-записи нет, решение 01.12). Заказы, звонки, заявки — _shell/QuickStatus.
const BOOKING: Record<Booking["status"], string> = { new: "Новая", confirmed: "Подтверждена", done: "Выполнена", cancelled: "Отменена" };

export default function StatusSelect({ id, value }: { kind?: "booking"; id: string; value: string }) {
  const [pending, start] = useTransition();
  return (
    <select aria-label="Статус" defaultValue={value} disabled={pending} className="adm-select"
      onChange={(e) => {
        const v = e.target.value as Booking["status"];
        start(() => setBookingStatus(id, v));
      }}>
      {Object.entries(BOOKING).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
    </select>
  );
}
