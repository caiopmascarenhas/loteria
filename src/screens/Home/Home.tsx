import type {ReactNode,ElementType} from "react";
import {Plus,ArrowUpRight,Ticket,TicketCheck} from "lucide-react";
import {useTranslation} from "react-i18next";
import "./Home.i18n";
type Props={hasGames:boolean;recentGames:ReactNode;stats:{label:string;value:string;icon:ElementType;small:string}[];onCreate:()=>void;onResults:()=>void;onGames:()=>void};
export default function Home({hasGames,recentGames,stats,onCreate,onResults,onGames}:Props){
const {t}=useTranslation("screens.home");
return (<>
              <section className="hero">
                <div>
                  <div className="hero-kicker">
                    <span /> {t("text0")}
                  </div>
                  <h1>
                    {t("text1")}
                    <br />
                    {t("text2")}
                  </h1>
                  <p>
                    {t("text3")}
                  </p>
                  <div className="hero-buttons">
                    <button className="lime" onClick={() => onCreate()}>
                      <Plus size={20} /> {t("text4")}
                    </button>
                    <button
                      className="ghost-light"
                      onClick={() => onResults()}
                    >
                      {t("text5")} <ArrowUpRight size={17} />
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
                    <h2>{t("text6")}</h2>
                    <p>{t("text7")}</p>
                  </div>
                  <button className="text-btn" onClick={() => onGames()}>
                    {t("text8")} <ArrowUpRight size={16} />
                  </button>
                </div>
                {hasGames ? (
                  <div className="game-grid">
                    {recentGames}
                  </div>
                ) : (
                  <div className="empty panel">
                    <div className="empty-icon">
                      <Ticket size={30} />
                    </div>
                    <h3>{t("text9")}</h3>
                    <p>
                      {t("text10")}
                    </p>
                    <button className="secondary" onClick={() => setForm(true)}>
                      <Plus size={18} /> {t("text11")}
                    </button>
                  </div>
                )}
              </section>
            </>);
}
