import { SEASON_NAME, sizeLabel, type Filter } from "@/lib/catalog";
import Drop from "./Drop";
import SizePicker from "./SizePicker";

/** Подбор, свёрнутый в строку «205/55 R16 · зимние · Изменить»: покупатель размер уже выбрал, форма не должна закрывать шины */
export default function PickBar({ f = {}, season }: { f?: Filter; season?: string }) {
  const size = f.width && f.profile && f.diameter ? sizeLabel(f as Required<Filter>) : f.diameter ? `R${f.diameter}` : "";
  return (
    <Drop
      className="pick"
      label={<><b className="num">{size || "Размер"}</b><span className="pick-s">{f.season ? SEASON_NAME[f.season].many.toLowerCase() : size ? "все сезоны" : "любой"}</span><span className="pick-chg">{size ? "Изменить" : "Выбрать"}</span></>}
    >
      <SizePicker brand={f.brand} initial={{ width: f.width, profile: f.profile, diameter: f.diameter, season: season ?? (f.season ? SEASON_NAME[f.season].slug : "") }} />
    </Drop>
  );
}
