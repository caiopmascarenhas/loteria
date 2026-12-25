import { Preferences, usePreferences } from "./components/Preferences";
import { Select } from "./components/Pickers";
import ExportReports from "./components/ExportReports";
import { formatDate } from "./domain/contests";
import { useState, useMemo } from "react";
import {
  LayoutDashboard,
  Ticket,
  ChartNoAxesCombined,
  Trophy,
  Settings,
  Plus,
  ShieldCheck,
  ArrowUpRight,
  ArrowDownToLine,
  Upload,
  Search,
  Trash2,
  Pencil,
  RefreshCw,
  CheckCircle2,
  Clock,
  Wallet,
  TicketCheck,
  Users,
} from "lucide-react";
import { useAppDispatch, useAppSelector, useAppStore } from "./app/hooks";
import {
  gameSelectors,
  poolSelectors,
  deleteGame,
  saveGame,
  importSnapshot,
  snapshotSchema,
} from "./features/vault";
import {
  assess,
  key,
  modes,
  modeKeys,
  money,
  type Game,
  type Mode,
} from "./domain/lotteries";
import { lotteryApi } from "./services/lotteryApi";
import { Balls, ModeTag, Modal, Pagination } from "./components/Shared";
import GameForm from "./components/GameForm";
import Results from "./components/Results";
import Pools from "./components/Pools";
import CleanupSettings from "./components/Cleanup/CleanupSettings";
import { Skeleton, LoadingHint, ResultSkeleton } from "./components/Skeleton/Skeleton";
type Page = "home" | "games" | "pools" | "results" | "prizes" | "settings";
const baseNav = [
  { id: "home", label: "Visão geral", short: "Início", icon: LayoutDashboard },
  { id: "games", label: "Meus jogos", short: "Jogos", icon: Ticket },
  { id: "pools", label: "Bolões", short: "Bolões", icon: Users },
  { id: "results", label: "Resultados", short: "Resultados", icon: ChartNoAxesCombined },
  { id: "prizes", label: "Premiações", short: "Prêmios", icon: Trophy },
  { id: "settings", label: "Configurações", short: "Ajustes", icon: Settings },
] as const;
const statusLabels = {
  won: "Premiado",
  lost: "Não premiado",
  pending: "Aguardando",
  review: "Conferir manualmente",
};
export default function App() {
  const preferences = usePreferences();
  const {t} = preferences;
  const nav = baseNav.map((n,i)=>({...n,label:t(n.label,["Overview","My games","Pools","Results","Prizes","Settings"][i],["Resumen","Mis juegos","Grupos","Resultados","Premios","Configuración"][i]),short:t(n.short,["Home","Games","Pools","Results","Prizes","Settings"][i],["Inicio","Juegos","Grupos","Resultados","Premios","Ajustes"][i])}));
  const [exportOpen, setExportOpen] = useState(false);
  const dispatch = useAppDispatch(),
    store = useAppStore();
  const v = useAppSelector((s) => s.vault);
  const games = useMemo(() => gameSelectors.selectAll(v), [v]);
  const records = useMemo(
    () =>
      games.map((g) => ({ g, a: assess(g, v.draws[key(g.mode, g.contest)]) })),
    [games, v.draws],
  );
  const [page, setPage] = useState<Page>("home"),
    [form, setForm] = useState<Game | true | null>(null),
    [formPoolId, setFormPoolId] = useState<string | undefined>(undefined),
    [filter, setFilter] = useState("all"),
    [modeFilter, setModeFilter] = useState("all"),
    [search, setSearch] = useState(""),
    [listPage, setListPage] = useState(1),
    [deleteId, setDeleteId] = useState<string | null>(null),
    [manualGame, setManualGame] = useState<Game | null>(null),
    [manualStatus, setManualStatus] = useState<"won" | "lost">("won"),
    [manualPrize, setManualPrize] = useState(""),
    [sync, setSync] = useState(false),
    [message, setMessage] = useState("");
  const won = records.filter((r) => r.a.status === "won"),
    pending = records.filter(
      (r) => r.a.status === "pending" || r.a.status === "review",
    ),
    spent = games.reduce((s, g) => s + g.cost, 0),
    earned = won.reduce((s, r) => s + (r.a.prize ?? 0), 0);
  const go = (p: Page) => {
    setPage(p);
    setListPage(1);
    setFilter("all");
    setModeFilter("all");
    setSearch("");
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  async function syncAll() {
    setSync(true);
    setMessage("");
    let count = 0,
      errors = 0;
    const seen = new Set<string>();
    for (const { g } of records) {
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
        count++;
      } catch {
        errors++;
      } finally {
        req.unsubscribe();
      }
    }
    setSync(false);
    setMessage(
      count +
        " concurso(s) atualizado(s). " +
        (errors ? errors + " não puderam ser consultados." : ""),
    );
  }
  function backup() {
    const state = store.getState().vault;
    const blob = new Blob(
      [
        JSON.stringify(
          {
            version: 1,
            games: gameSelectors.selectAll(state),
            draws: Object.values(state.draws),
            pools: poolSelectors.selectAll(state.pools),
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "loteria-backup.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function restore(file?: File) {
    if (!file) return;
    try {
      if (file.size > 20 * 1024 * 1024) throw Error();
      const snap = snapshotSchema.parse(JSON.parse(await file.text()));
      dispatch(importSnapshot(snap));
      setMessage(
        "Backup importado. Os jogos e bolões foram mesclados por identificador.",
      );
    } catch {
      setMessage("Backup inválido ou incompatível.");
    }
  }
  const filtered = records.filter(
    ({ g, a }) =>
      (page !== "prizes" || a.status === "won") &&
      (filter === "all" || a.status === filter) &&
      (modeFilter === "all" || g.mode === modeFilter) &&
      (!search ||
        [modes[g.mode].name, String(g.contest), g.note, g.numbers.join(" ")]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase())),
  );
  const p = Math.min(listPage, Math.max(1, Math.ceil(filtered.length / 8)));
  const renderGame = ({ g, a }: (typeof records)[number]) => (
    <article className="game-card" key={g.id}>
      <div className="spread">
        <ModeTag mode={g.mode} />
        {sync && a.status === "pending" && !v.draws[key(g.mode, g.contest)] ? <Skeleton width={83} height={23}/> : <span className={"status " + a.status}>{statusLabels[a.status]}</span>}
      </div>
      <div className="spread game-heading">
        <div>
          <h3>Concurso {g.contest}</h3>
          {g.poolId && v.pools.entities[g.poolId] && (
            <small className="pool-game-label">
              <Users size={13} /> {v.pools.entities[g.poolId]?.name}
            </small>
          )}
          <small>
            Compra: {formatDate(g.date)} · {money(g.cost)}
          </small>
          <small className="game-draw-date">
            Sorteio:{" "}
            {formatDate(v.draws[key(g.mode, g.contest)]?.date || g.drawDate)}
          </small>
        </div>
        <div className="actions">
          <button
            className="icon-btn"
            title="Editar"
            aria-label="Editar jogo"
            onClick={() => setForm(g)}
          >
            <Pencil size={17} />
          </button>
          <button
            className="icon-btn"
            title="Excluir"
            aria-label="Excluir jogo"
            onClick={() => setDeleteId(g.id)}
          >
            <Trash2 size={17} />
          </button>
        </div>
      </div>
      <Balls
        mode={g.mode}
        numbers={g.numbers}
        hits={
          g.mode === "supersete" || g.mode === "loteca"
            ? []
            : v.draws[key(g.mode, g.contest)]?.numbers
        }
      />
      {g.extra && <small>{g.extra}</small>}
      {g.note && <p className="note">{g.note}</p>}
      <div className="game-footer">
        {sync && a.status === "pending" && !v.draws[key(g.mode, g.contest)] ? <div className="skeleton-game-result"><Skeleton width="75%"/><Skeleton width="45%" height={10}/></div> : <>
        <span>
          {a.hits !== null ? a.hits + " acertos · " : ""}
          {a.detail}
        </span>
        {a.status === "won" && (
          <b>{a.prize === null ? "Rateio a confirmar" : money(a.prize)}</b>
        )}
        {(a.status === "review" ||
          a.status === "pending" ||
          a.prize === null ||
          !!g.manual) && (
          <button
            className="text-btn"
            onClick={() => {
              setManualGame(g);
              setManualStatus("won");
              setManualPrize("");
            }}
          >
            Conferir manualmente
          </button>
        )}
        </>}
      </div>
    </article>
  );
  const stats = [
    {
      label: "Jogos registrados",
      value: String(games.length),
      icon: Ticket,
      small: pending.length + " a conferir",
    },
    {
      label: "Valor registrado",
      value: money(spent),
      icon: Wallet,
      small: "Valor integral dos comprovantes",
    },
    {
      label: "Jogos premiados",
      value: String(won.length),
      icon: TicketCheck,
      small: "Resultados conferidos",
    },
    {
      label: "Prêmios conhecidos",
      value: money(earned),
      icon: Trophy,
      small:
        won.filter((r) => r.a.prize === null).length + " com valor a confirmar",
    },
  ];
  return (
    <div className="app">
      <aside className="sidebar">
        <button className="brand" onClick={() => go("home")} aria-label="Loteria, início">
          <span className="logo"><TicketCheck size={25} /></span>
          <span className="brand-text">Loteria<span className="brand-sub">MEUS COMPROVANTES</span></span>
        </button>
        <nav aria-label="Navegação principal">
          {nav.map((n) => (
            <button
              key={n.id}
              className={page === n.id ? "selected" : ""}
              aria-current={page === n.id ? "page" : undefined}
              aria-label={n.label}
              onClick={() => go(n.id)}
            >
              <n.icon size={21} aria-hidden="true" />
              <span className="nav-label">{n.label}</span>
              <span className="nav-short">{n.short}</span>
            </button>
          ))}
        </nav>
        <div className="private">
          <ShieldCheck size={20} />
          <div>
            <b>Seus dados, só seus</b>
            <small>Armazenamento no dispositivo</small>
          </div>
        </div>
      </aside>
      <main>
        <header className="topbar">
          <div className="header-context">
            <button className="mobile-brand" onClick={() => go("home")} aria-label="Loteria, início">
              <span className="logo"><TicketCheck size={22} /></span>
            </button>
            <div className="crumb">
              <span className="crumb-prefix">Meu painel <span>/</span></span>
              <strong>{nav.find((n) => n.id === page)?.label}</strong>
            </div>
          </div>
          <button className="primary" onClick={() => setForm(true)}>
            <Plus size={20} /> <span>{t("Novo jogo","New game","Nuevo juego")}</span>
          </button>
        </header>
        <div className="content">
          {v.storageError && (
            <div className="notice warning">
              Armazenamento indisponível ou cheio. Exporte um backup antes de
              sair.
            </div>
          )}
          {message && (
            <div className="notice" role="status">
              {message}
              <button className="text-btn" onClick={() => setMessage("")}>
                Fechar
              </button>
            </div>
          )}
          {page === "home" && (
            <>
              <section className="hero">
                <div>
                  <div className="hero-kicker">
                    <span /> MEUS JOGOS
                  </div>
                  <h1>
                    Seus jogos,
                    <br />
                    tudo em um só lugar.
                  </h1>
                  <p>
                    Registre seus comprovantes, consulte resultados e organize
                    seu histórico de premiações.
                  </p>
                  <div className="hero-buttons">
                    <button className="lime" onClick={() => setForm(true)}>
                      <Plus size={20} /> Registrar comprovante
                    </button>
                    <button
                      className="ghost-light"
                      onClick={() => go("results")}
                    >
                      Ver resultados <ArrowUpRight size={17} />
                    </button>
                  </div>
                </div>
                <div className="hero-art" aria-hidden="true">
                  <div className="ticket-art">
                    <TicketCheck size={52} />
                    <div className="ticket-lines">
                      <i />
                      <i />
                      <i />
                    </div>
                    <div className="ticket-dots">
                      <i />
                      <i />
                      <i />
                    </div>
                  </div>
                  <div className="art-orbit" />
                </div>
              </section>
              <div className="stats">
                {stats.map((s) => (
                  <article className="stat" key={s.label}>
                    <div className="spread">
                      <span>{s.label}</span>
                      <span className="stat-icon">
                        <s.icon size={19} />
                      </span>
                    </div>
                    <strong>{s.value}</strong>
                    <small>{s.small}</small>
                  </article>
                ))}
              </div>
              <section className="section">
                <div className="spread">
                  <div>
                    <h2>Jogos recentes</h2>
                    <p>Seus últimos registros</p>
                  </div>
                  <button className="text-btn" onClick={() => go("games")}>
                    Ver todos <ArrowUpRight size={16} />
                  </button>
                </div>
                {games.length ? (
                  <div className="game-grid">
                    {records.slice(0, 4).map(renderGame)}
                  </div>
                ) : (
                  <div className="empty panel">
                    <div className="empty-icon">
                      <Ticket size={30} />
                    </div>
                    <h3>Nenhum jogo registrado</h3>
                    <p>
                      Adicione um comprovante que você já possui para começar
                      seu histórico.
                    </p>
                    <button className="secondary" onClick={() => setForm(true)}>
                      <Plus size={18} /> Adicionar jogo
                    </button>
                  </div>
                )}
              </section>
            </>
          )}
          {(page === "games" || page === "prizes") && (
            <>
              <div className="page-head">
                <div>
                  <h1>{page === "games" ? t("Meus jogos","My games","Mis juegos") : t("Premiações","Prizes","Premios")}</h1>
                  <p>
                    {page === "games"
                      ? "Organize e confira seus comprovantes."
                      : "Acompanhe os valores e resultados registrados."}
                  </p>
                </div>
                <div className="page-actions"><button
                  className="secondary"
                  disabled={sync || !games.length}
                  onClick={syncAll}
                >
                  <RefreshCw size={18} className={sync ? "spin" : ""} />
                  {sync ? t("Consultando…","Checking…","Consultando…") : t("Conferir resultados","Check results","Comprobar resultados")}
                </button>
                <button className="secondary" onClick={() => setExportOpen(true)}><ArrowDownToLine size={18}/> {t("Exportar jogos","Export games","Exportar juegos")}</button></div>
              </div>
              {page === "prizes" && (
                <div className="total-banner">
                  <Trophy size={26} />
                  <div>
                    <small>{t("Prêmios conhecidos","Known prizes","Premios conocidos")}</small>
                    <strong>{money(earned)}</strong>
                    <small>
                      {won.length} jogos premiados · valores pendentes não
                      incluídos
                    </small>
                  </div>
                </div>
              )}
              <div className="filters panel">
                <label>
                  <Search size={18} />
                  <input
                    placeholder="Buscar concurso ou dezenas"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setListPage(1);
                    }}
                  />
                </label>
                <Select
                  aria-label="Modalidade"
                  value={modeFilter}
                  onChange={(e) => {
                    setModeFilter(e.target.value);
                    setListPage(1);
                  }}
                >
                  <option value="all">Todas modalidades</option>
                  {modeKeys.map((k) => (
                    <option key={k} value={k}>
                      {modes[k].name}
                    </option>
                  ))}
                </Select>
                {page === "games" && (
                  <Select
                    aria-label="Status"
                    value={filter}
                    onChange={(e) => {
                      setFilter(e.target.value);
                      setListPage(1);
                    }}
                  >
                    <option value="all">Todos os status</option>
                    {Object.entries(statusLabels).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </Select>
                )}
              </div>
              {sync && <LoadingHint label="Consultando resultados dos seus jogos…"/>}
              <p className="muted">{filtered.length} registro(s)</p>
              {filtered.length ? (
                <div className="game-grid">
                  {filtered.slice((p - 1) * 8, p * 8).map(renderGame)}
                </div>
              ) : sync && page === "prizes" ? <ResultSkeleton/> : (
                <div className="empty panel">
                  <Clock size={25} />
                  <h3>Nenhum registro encontrado</h3>
                  <p>
                    Os resultados e os filtros aparecerão conforme você
                    registrar seus comprovantes.
                  </p>
                </div>
              )}
              <Pagination
                page={p}
                total={filtered.length}
                size={8}
                onChange={setListPage}
              />
            </>
          )}
          {page === "pools" && (
            <Pools
              onRegister={(id) => {
                setFormPoolId(id);
                setForm(true);
              }}
              onEditGame={(g) => setForm(g)}
              onReviewGame={(g) => {
                setManualGame(g);
                setManualStatus(g.manual?.status ?? "won");
                setManualPrize(
                  g.manual?.prize == null ? "" : String(g.manual.prize),
                );
              }}
            />
          )}
          {page === "results" && <Results />}
          {page === "settings" && (
            <>
              <div className="page-head">
                <div>
                  <h1>{t("Configurações","Settings","Configuración")}</h1>
                  <p>{t("Controle seus dados e sua privacidade.","Manage your data and privacy.","Controla tus datos y privacidad.")}</p>
                </div>
              </div>
              <Preferences {...preferences}/>
              <section className="panel settings">
                <h2>{t("Backup dos dados","Data backup","Copia de seguridad")}</h2>
                <p>
                  Os registros são armazenados no navegador. Exporte
                  regularmente para evitar perdas ao limpar os dados do
                  dispositivo. O backup não contém os arquivos originais.
                </p>
                <button className="secondary" onClick={backup}>
                  <ArrowDownToLine size={19} /> Exportar backup
                </button>
                <label className="secondary file-btn">
                  <Upload size={19} /> Importar backup
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={(e) => void restore(e.target.files?.[0])}
                  />
                </label>
              </section>
              <CleanupSettings backup={backup} onDeleted={count=>setMessage(count + " jogo(s) excluído(s) do dispositivo.")}/>
              <section className="panel settings">
                <h2>{t("Privacidade","Privacy","Privacidad")}</h2>
                <p>
                  A leitura de imagens e PDFs acontece no dispositivo. Os
                  serviços de resultados recebem apenas a modalidade e o
                  concurso solicitado. O reconhecimento utiliza modelos de idioma hospedados neste site, sem transferir os comprovantes.
                </p>
                <p>
                  Este aplicativo não realiza apostas nem substitui a
                  conferência oficial dos bilhetes.
                </p>
              </section>
            </>
          )}
          <footer>
            Conferência pessoal · confirme premiações no{" "}
            <a
              href="https://loterias.caixa.gov.br"
              target="_blank"
              rel="noreferrer"
            >
              Portal das Loterias Caixa
            </a>
            .
          </footer>
        </div>
      </main>
      <nav className="bottom-nav" aria-label="Navegação principal móvel">
        {nav.map((n) => (
          <button key={n.id} className={page === n.id ? "selected" : ""}
            aria-label={n.label} aria-current={page === n.id ? "page" : undefined}
            onClick={() => go(n.id)}>
            <n.icon size={22} aria-hidden="true" />
            <small>{n.short}</small>
          </button>
        ))}
      </nav>
      {exportOpen && <ExportReports kind="games" ids={filtered.map(r=>r.g.id)} close={()=>setExportOpen(false)}/>}
      {form && (
        <GameForm
          existing={form === true ? undefined : form}
          initialPoolId={formPoolId}
          close={() => {
            setForm(null);
            setFormPoolId(undefined);
          }}
        />
      )}
      {deleteId && (
        <Modal size="compact" title="Excluir registro?" close={() => setDeleteId(null)}>
          <p>
            Este jogo será removido deste dispositivo. O comprovante original
            não será afetado.
          </p>
          <div className="modal-actions">
            <button className="secondary" onClick={() => setDeleteId(null)}>
              Cancelar
            </button>
            <button
              className="danger"
              onClick={() => {
                dispatch(deleteGame(deleteId));
                setDeleteId(null);
              }}
            >
              Excluir
            </button>
          </div>
        </Modal>
      )}
      {manualGame && (
        <Modal title="Conferência manual" close={() => setManualGame(null)}>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              dispatch(
                saveGame({
                  ...manualGame,
                  manual: {
                    status: manualStatus,
                    prize:
                      manualStatus === "lost"
                        ? 0
                        : manualPrize === ""
                          ? null
                          : Number(manualPrize),
                  },
                }),
              );
              setManualGame(null);
            }}
          >
            <p>
              Confira o bilhete e os rateios oficiais antes de registrar o
              resultado.
            </p>
            <label>
              Status
              <Select
                value={manualStatus}
                onChange={(e) =>
                  setManualStatus(e.target.value as "won" | "lost")
                }
              >
                <option value="won">Premiado</option>
                <option value="lost">Não premiado</option>
              </Select>
            </label>
            {manualStatus === "won" && (
              <label>
                Valor confirmado (opcional)
                <input
                  type="number"
                  min="0"
                  step=".01"
                  value={manualPrize}
                  onChange={(e) => setManualPrize(e.target.value)}
                />
              </label>
            )}
            <button className="primary">
              <CheckCircle2 size={18} /> Confirmar registro
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
