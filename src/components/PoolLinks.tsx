import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Search } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { gameSelectors, linkPoolGames } from "../features/vault";
import { modes, money } from "../domain/lotteries";
import { Balls, Modal, Pagination } from "./Shared";

export default function PoolLinks({
  poolId,
  close,
}: {
  poolId: string;
  close: () => void;
}) {
  const {t}=useTranslation();
  const dispatch = useAppDispatch();
  const games = useAppSelector((s) => gameSelectors.selectAll(s.vault));
  const eligible = games.filter((g) => !g.poolId || g.poolId === poolId);
  const [selected, setSelected] = useState(
    () => new Set(eligible.filter((g) => g.poolId === poolId).map((g) => g.id)),
  );
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const filtered = eligible.filter((g) =>
    [modes[g.mode].name, g.contest, g.note]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / 5)));
  return (
    <Modal title={t("Vincular comprovantes")} close={close}>
      <div className="form">
        <p>
          {t("Selecione os jogos já registrados que pertencem ao mesmo bolão. Um jogo não pode integrar dois bolões.")}
        </p>
        <label className="pool-search">
          <Search size={17} />
          <input
            aria-label={t("Buscar jogos")}
            placeholder={t("Buscar concurso ou modalidade")}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <div className="pool-link-list">
          {filtered.slice((current - 1) * 5, current * 5).map((g) => (
            <label key={g.id} className="pool-link-row">
              <input
                type="checkbox"
                checked={selected.has(g.id)}
                onChange={(e) =>
                  setSelected((old) => {
                    const next = new Set(old);
                    if (e.target.checked) next.add(g.id);
                    else next.delete(g.id);
                    return next;
                  })
                }
              />
              <div>
                <b>
                  {modes[g.mode].name} · {t("Concurso")} {g.contest}
                </b>
                <small>{money(g.cost)}</small>
                <Balls mode={g.mode} numbers={g.numbers} />
              </div>
            </label>
          ))}
        </div>
        {!filtered.length && (
          <p className="muted">
            {t("Nenhum comprovante disponível. Registre o jogo primeiro.")}
          </p>
        )}
        <Pagination
          page={current}
          total={filtered.length}
          size={5}
          onChange={setPage}
        />
        <button
          className="primary"
          onClick={() => {
            dispatch(linkPoolGames({ poolId, gameIds: [...selected] }));
            close();
          }}
        >
          {t("Salvar vínculos ({{count}})",{count:selected.size})}
        </button>
      </div>
    </Modal>
  );
}
