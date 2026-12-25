import { useTranslation } from "react-i18next";
import ExportReports from "./ExportReports";
import { useMemo, useState } from "react";
import {
  Users,
  Plus,
  Pencil,
  Trash2,
  TicketCheck,
  Trophy,
  Wallet,
  Search,
  ArrowLeft,
  Link2,
  RefreshCw,
  ChevronRight,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import {
  gameSelectors,
  poolSelectors,
  deletePool,
  savePool,
} from "../features/vault";
import { summarizePool, type Pool } from "../domain/pools";
import { key, money, translateAssessmentDetail, type Game } from "../domain/lotteries";
import { formatDate } from "../domain/contests";
import { lotteryApi } from "../services/lotteryApi";
import { Balls, ModeTag, Modal, Pagination } from "./Shared";
import { LoadingHint, Skeleton } from "./Skeleton/Skeleton";
import PoolForm from "./PoolForm";
import PoolLinks from "./PoolLinks";

type Props = {
  onRegister: (poolId: string) => void;
  onEditGame: (game: Game) => void;
  onReviewGame: (game: Game) => void;
};
const cash = (c: number) => money(c / 100);
const resultLabels = {
  won: "Premiado",
  lost: "Não premiado",
  pending: "Aguardando",
  review: "Conferência manual",
};

export default function Pools({ onRegister, onEditGame, onReviewGame }: Props) {
  const {t,i18n}=useTranslation();
  const [exportOpen, setExportOpen] = useState(false);
  const dispatch = useAppDispatch();
  const v = useAppSelector((s) => s.vault);
  const pools = useMemo(() => poolSelectors.selectAll(v.pools), [v.pools]);
  const games = useMemo(() => gameSelectors.selectAll(v), [v]);
  const [selected, setSelected] = useState<string | null>(null);
  const [edit, setEdit] = useState<Pool | true | null>(null);
  const [links, setLinks] = useState(false);
  const [remove, setRemove] = useState<Pool | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [gamePage, setGamePage] = useState(1);
  const [participantPage, setParticipantPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState<{key:string;count:number}[]>([]);
  const pool = selected ? v.pools.entities[selected] : undefined;
  const stats = pool ? summarizePool(pool, games, v.draws) : undefined;
  const filtered = pools.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.participants.some((m) =>
        m.name.toLowerCase().includes(search.toLowerCase()),
      ),
  );
  const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / 6)));
  const open = (id: string) => {
    setSelected(id);
    setGamePage(1);
    setParticipantPage(1);
    setMessage([]);
  };
  const sync = async () => {
    if (!stats) return;
    setRefreshing(true);
    setMessage([]);
    let updated = 0,
      unavailable = 0;
    const seen = new Set<string>();
    for (const g of stats.linked) {
      const k = key(g.mode, g.contest);
      if (seen.has(k)) continue;
      seen.add(k);
      const req = dispatch(
        lotteryApi.endpoints.getDraw.initiate(
          { mode: g.mode, contest: g.contest },
          { subscribe: false, forceRefetch: true },
        ),
      );
      try {
        await req.unwrap();
        updated++;
      } catch {
        unavailable++;
      } finally {
        req.unsubscribe();
      }
    }
    setRefreshing(false);
    setMessage([
      {key:"{{count}} concurso(s) atualizado(s).",count:updated},
      ...(unavailable ? [{key:"{{count}} concurso(s) ainda sem resultado disponível.",count:unavailable}] : []),
    ]);
  };
  return (
    <>
      {!pool || !stats ? (
        <>
          <div className="page-head">
            <div>
              <h1>{t("Meus bolões")}</h1>
              <p>{t("Comprovantes em grupo, participantes e rateio por cota.")}</p>
            </div>
            <button className="primary" onClick={() => setEdit(true)}>
              <Plus size={19} />{" "}{t("Registrar bolão")}
            </button>
          </div>
          <button className="secondary" onClick={()=>setExportOpen(true)}>{t("Exportar bolões")}</button>
          {pools.length > 0 && (
            <div className="pool-overview">
              <article className="stat">
                <div className="spread">
                  <span>{t("Bolões registrados")}</span>
                  <span className="stat-icon">
                    <Users size={19} />
                  </span>
                </div>
                <strong>{pools.length}</strong>
              </article>
              <article className="stat">
                <div className="spread">
                  <span>{t("Registros de participantes")}</span>
                  <span className="stat-icon">
                    <Users size={19} />
                  </span>
                </div>
                <strong>
                  {pools.reduce((s, p) => s + p.participants.length, 0)}
                </strong>
              </article>
              <article className="stat">
                <div className="spread">
                  <span>{t("Jogos vinculados")}</span>
                  <span className="stat-icon">
                    <TicketCheck size={19} />
                  </span>
                </div>
                <strong>
                  {
                    games.filter((g) => g.poolId && v.pools.entities[g.poolId])
                      .length
                  }
                </strong>
              </article>
            </div>
          )}
          {pools.length > 0 && (
            <div className="filters panel">
              <label>
                <Search size={17} />
                <input
                  placeholder={t("Buscar bolão ou participante")}
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </label>
            </div>
          )}
          {filtered.length ? (
            <div className="pool-grid">
              {filtered.slice((current - 1) * 6, current * 6).map((p) => {
                const a = summarizePool(p, games, v.draws);
                return (
                  <button
                    key={p.id}
                    className="pool-card panel"
                    onClick={() => open(p.id)}
                  >
                    <div className="spread">
                      <span className="pool-icon">
                        <Users size={23} />
                      </span>
                      <span
                        className={
                          "status " + (a.completed ? "won" : "pending")
                        }
                      >
                        {a.completed
                          ? t("Conferido")
                          : a.linked.length
                            ? t("A conferir")
                            : t("Sem jogos")}
                      </span>
                    </div>
                    <h2>{p.name}</h2>
                    <p>
                      {t("{{count}} participante(s) · {{games}} jogo(s)",{count:p.participants.length,games:a.linked.length})}
                    </p>
                    <div className="pool-progress">
                      <span
                        style={{
                          width: (100 * a.assigned) / p.totalShares + "%",
                        }}
                      />
                    </div>
                    <small>
                      {t("{{assigned}} de {{total}} cotas registradas",{assigned:a.assigned,total:p.totalShares})}
                    </small>
                    <div className="pool-card-bottom">
                      <span>
                        <small>{t("Prêmios conhecidos")}</small>
                        <b>{cash(a.knownPrize)}</b>
                      </span>
                      <ChevronRight size={20} />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="panel empty">
              <div className="empty-icon">
                <Users size={30} />
              </div>
              <h3>
                {pools.length
                  ? t("Nenhum bolão encontrado")
                  : t("Nenhum bolão registrado")}
              </h3>
              <p>
                {pools.length
                  ? t("Experimente outra busca.")
                  : t("Registre um comprovante coletivo que você já possui e organize as cotas dos participantes.")}
              </p>
              {!pools.length && (
                <button className="secondary" onClick={() => setEdit(true)}>
                  <Plus size={18} />{" "}{t("Registrar bolão")}
                </button>
              )}
            </div>
          )}
          <Pagination
            page={current}
            total={filtered.length}
            size={6}
            onChange={setPage}
          />
        </>
      ) : (
        <>
          <button
            className="text-btn pool-back"
            onClick={() => setSelected(null)}
          >
            <ArrowLeft size={17} />{" "}{t("Voltar aos bolões")}
          </button>
          <div className="page-head">
            <div>
              <h1>{pool.name}</h1>
              <p>
                {t("{{count}} participante(s) · {{shares}} cotas no total",{count:pool.participants.length,shares:pool.totalShares})}
              </p>
            </div>
            <div className="pool-actions">
              <button className="secondary" onClick={() => setEdit(pool)}>
                <Pencil size={17} />{" "}{t("Editar")}
              </button>
              <button
                className="secondary"
                aria-label={t("Excluir bolão")}
                onClick={() => setRemove(pool)}
              >
                <Trash2 size={17} />
              </button>
            </div>
          </div>
          <button className="secondary" onClick={()=>setExportOpen(true)}>{t("Exportar bolão")}</button>
          {pool.note && <p className="pool-note">{pool.note}</p>}
          <div className="pool-overview">
            <article className="stat">
              <div className="spread">
                <span>{t("Valor dos comprovantes")}</span>
                <span className="stat-icon">
                  <Wallet size={19} />
                </span>
              </div>
              <strong>{cash(stats.totalCost)}</strong>
              <small>{t("Valor integral do bolão")}</small>
            </article>
            <article className="stat">
              <div className="spread">
                <span>{t("Prêmio conhecido")}</span>
                <span className="stat-icon">
                  <Trophy size={19} />
                </span>
              </div>
              <strong>{cash(stats.knownPrize)}</strong>
              <small>
                {stats.completed
                  ? t("Resultados conferidos")
                  : t("Valor parcial, sujeito a confirmação")}
              </small>
            </article>
            <article className="stat">
              <div className="spread">
                <span>{t("Cotas registradas")}</span>
                <span className="stat-icon">
                  <Users size={19} />
                </span>
              </div>
              <strong>
                {stats.assigned}/{pool.totalShares}
              </strong>
              <small>{t("{{count}} não atribuída(s)",{count:stats.unassignedShares})}</small>
            </article>
          </div>
          <div className="panel pool-participants">
            <div className="spread">
              <div>
                <h2>{t("Participantes e rateio")}</h2>
                <p className="muted">
                  {t("Distribuição proporcional ao total de cotas.")}
                </p>
              </div>
              <button className="secondary" onClick={() => setEdit(pool)}>
                <Plus size={17} />{" "}{t("Participantes")}
              </button>
            </div>
            {!stats.completed && (
              <div className="notice warning">
                {stats.linked.length
                  ? t("{{count}} jogo(s) aguardando conferência. Os valores são parciais; não representam um rateio definitivo.",{count:stats.open})
                  : t("Vincule comprovantes para obter o cálculo.")}
              </div>
            )}
            {!!stats.unassignedShares && (
              <div className="notice">
                {t("As cotas não atribuídas permanecem separadas no rateio e não são distribuídas entre os participantes cadastrados.")}
              </div>
            )}
            {pool.participants.length > 0 ? (
              <div className="participant-table">
                <div className="participant-table-header">
                  <span>{t("Participante")}</span>
                  <span>{t("Cotas")}</span>
                  <span>{t("Contribuição calculada")}</span>
                  <span>
                    {stats.completed ? t("Prêmio calculado") : t("Prêmio conhecido")}
                  </span>
                </div>
                {pool.participants
                  .slice(
                    (Math.min(
                      participantPage,
                      Math.max(1, Math.ceil(pool.participants.length / 10)),
                    ) -
                      1) *
                      10,
                    Math.min(
                      participantPage,
                      Math.max(1, Math.ceil(pool.participants.length / 10)),
                    ) * 10,
                  )
                  .map((p) => (
                    <div className="participant-table-row" key={p.id}>
                      <div className="participant-name">
                        <span className="participant-avatar">
                          {p.name.charAt(0).toUpperCase()}
                        </span>
                        <span>
                          <b>{p.name}</b>
                          <button
                            type="button"
                            className={
                              "text-btn contribution-toggle " +
                              (p.contributionPaid ? "paid" : "")
                            }
                            onClick={() =>
                              dispatch(
                                savePool({
                                  ...pool,
                                  participants: pool.participants.map((x) =>
                                    x.id === p.id
                                      ? {
                                          ...x,
                                          contributionPaid: !x.contributionPaid,
                                        }
                                      : x,
                                  ),
                                }),
                              )
                            }
                          >
                            {p.contributionPaid
                              ? t("Recebido ✓")
                              : t("Marcar recebido")}
                          </button>
                        </span>
                      </div>
                      <span data-label={t("Cotas")}>
                        {p.shares}
                        <small>
                          {((p.shares / pool.totalShares) * 100).toLocaleString(
                            i18n.resolvedLanguage,
                            { maximumFractionDigits: 2 },
                          )}
                          %
                        </small>
                      </span>
                      <span data-label={t("Contribuição")}>
                        {cash(stats.contribution.byParticipant[p.id] ?? 0)}
                      </span>
                      <strong data-label={t("Prêmio")}>
                        {cash(stats.payout.byParticipant[p.id] ?? 0)}
                      </strong>
                    </div>
                  ))}
                {stats.unassignedShares > 0 && (
                  <div className="participant-table-row unassigned-row">
                    <div>{t("Não atribuídas")}</div>
                    <span data-label={t("Cotas")}>{stats.unassignedShares}</span>
                    <span data-label={t("Contribuição")}>
                      {cash(stats.contribution.unassigned)}
                    </span>
                    <strong data-label={t("Prêmio")}>
                      {cash(stats.payout.unassigned)}
                    </strong>
                  </div>
                )}
              </div>
            ) : (
              <div className="empty">
                <Users size={26} />
                <p>
                  {t("Nenhum participante. Adicione os nomes e as cotas do comprovante.")}
                </p>
              </div>
            )}
            <Pagination
              page={Math.min(
                participantPage,
                Math.max(1, Math.ceil(pool.participants.length / 10)),
              )}
              total={pool.participants.length}
              size={10}
              onChange={setParticipantPage}
            />
            <small>
              {t("O cálculo usa centavos, distribui resíduos de arredondamento e considera o prêmio integral dos jogos vinculados. Confirme o valor indicado no comprovante oficial antes de efetuar qualquer pagamento.")}
            </small>
          </div>
          <div className="section pool-games">
            <div className="spread">
              <div>
                <h2>{t("Jogos do bolão")}</h2>
                <p>{t("{{count}} comprovante(s) vinculado(s)",{count:stats.linked.length})}</p>
              </div>
              <div className="pool-actions">
                <button className="secondary" onClick={() => setLinks(true)}>
                  <Link2 size={17} />{" "}{t("Vincular")}
                </button>
                <button
                  className="secondary"
                  onClick={() => onRegister(pool.id)}
                >
                  <Plus size={17} />{" "}{t("Registrar jogo")}
                </button>
              </div>
            </div>
            <button
              className="primary"
              disabled={refreshing || !stats.linked.length}
              onClick={sync}
            >
              <RefreshCw size={17} className={refreshing ? "spin" : ""} />
              {refreshing ? t("Consultando resultados…") : t("Conferir resultados")}
            </button>
            {refreshing && <LoadingHint label={t("Consultando resultados do bolão…")} />}
            {message.length > 0 && (
              <div role="status" className="notice">
                {message.map(m=>t(m.key,{count:m.count})).join(" ")}
              </div>
            )}
            <div className="game-grid pool-game-grid">
              {stats.assessments
                .slice(
                  (Math.min(
                    gamePage,
                    Math.max(1, Math.ceil(stats.linked.length / 6)),
                  ) -
                    1) *
                    6,
                  Math.min(
                    gamePage,
                    Math.max(1, Math.ceil(stats.linked.length / 6)),
                  ) * 6,
                )
                .map(({ game: g, result: a }) => (
                  <article className="game-card" key={g.id}>
                    <div className="spread">
                      <ModeTag mode={g.mode} />
                      {refreshing && a.status === "pending" && !v.draws[key(g.mode, g.contest)]
                        ? <Skeleton width={92} height={23} />
                        : <span className={"status " + a.status}>{t(resultLabels[a.status])}</span>}
                    </div>
                    <div className="spread">
                      <div>
                        <h3>{t("Concurso")}{" "}{g.contest}</h3>
                        <small>
                          {t("Sorteio:")}{" "}
                          {formatDate(
                            v.draws[key(g.mode, g.contest)]?.date || g.drawDate,
                          )}{" "}
                          · {money(g.cost)}
                        </small>
                      </div>
                      <button
                        className="icon-btn"
                        aria-label={t("Editar jogo")}
                        onClick={() => onEditGame(g)}
                      >
                        <Pencil size={17} />
                      </button>
                    </div>
                    <Balls mode={g.mode} numbers={g.numbers} />
                    <div className="game-footer">
                      {refreshing && a.status === "pending" && !v.draws[key(g.mode, g.contest)] ? <Skeleton width="55%" /> : <span>{translateAssessmentDetail(a.detail)}</span>}
                      {a.status === "won" && (
                        <b>
                          {a.prize === null
                            ? t("Rateio a confirmar")
                            : money(a.prize)}
                        </b>
                      )}
                      {(a.status === "review" ||
                        a.status === "pending" ||
                        a.prize === null ||
                        g.manual) && (
                        <button
                          className="text-btn"
                          onClick={() => onReviewGame(g)}
                        >
                          {t("Conferir manualmente")}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
            </div>
            {!stats.linked.length && (
              <div className="panel empty">
                <TicketCheck size={28} />
                <p>{t("Nenhum jogo vinculado.")}</p>
              </div>
            )}
            <Pagination
              page={Math.min(
                gamePage,
                Math.max(1, Math.ceil(stats.linked.length / 6)),
              )}
              total={stats.linked.length}
              size={6}
              onChange={setGamePage}
            />
          </div>
        </>
      )}
      {exportOpen && <ExportReports kind="pools" ids={pool?[pool.id]:filtered.map(p=>p.id)} close={()=>setExportOpen(false)}/>}
      {edit && (
        <PoolForm
          pool={edit === true ? undefined : edit}
          close={() => setEdit(null)}
          onSaved={open}
        />
      )}
      {links && pool && (
        <PoolLinks poolId={pool.id} close={() => setLinks(false)} />
      )}
      {remove && (
        <Modal size="compact" title={t("Excluir bolão?")} close={() => setRemove(null)}>
          <p>
            {t("Os participantes e o rateio serão removidos. Os comprovantes continuarão em Meus jogos, sem vínculo com este bolão.")}
          </p>
          <div className="modal-actions">
            <button className="secondary" onClick={() => setRemove(null)}>
              {t("Cancelar")}
            </button>
            <button
              className="danger"
              onClick={() => {
                dispatch(deletePool(remove.id));
                setRemove(null);
                setSelected(null);
              }}
            >
              {t("Excluir bolão")}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
