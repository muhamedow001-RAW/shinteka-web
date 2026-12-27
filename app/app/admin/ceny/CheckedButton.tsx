"use client";
import { useActionState } from "react";
import { useToastAction } from "../_shell/toast";
import { markArticlesChecked, type PriceState } from "./actions";

export default function CheckedButton() {
  const [, act, pending] = useActionState<PriceState, FormData>(useToastAction(markArticlesChecked), { ok: false, message: "" });
  return (
    <form action={act} style={{ marginTop: 12 }}>
      <button className="btn btn-secondary btn-sm" disabled={pending}>Остальное верно, убрать список</button>
    </form>
  );
}
