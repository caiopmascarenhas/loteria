import {useTranslation} from "react-i18next";
import "./Skeleton.i18n";
import type { CSSProperties } from "react";
import "./skeleton.css";

export function Skeleton({ width = "100%", height = 14, round = false }: {
  width?: number | string; height?: number; round?: boolean;
}) {
  return <span aria-hidden="true" className={"skeleton" + (round ? " skeleton-round" : "")}
    style={{ "--skeleton-width": typeof width === "number" ? width + "px" : width, "--skeleton-height": height + "px" } as CSSProperties} />;
}

export function ResultSkeleton() {
  const {t}=useTranslation("components.skeleton");
  return <article className="draw-card result-skeleton" role="status" aria-label={t("loading")} aria-busy="true">
    <div className="spread"><Skeleton width={110} /><Skeleton width={90} /></div>
    <Skeleton width="55%" height={25} />
    <div className="balls">{Array.from({length:6},(_,i)=><Skeleton key={i} width={36} height={36} round />)}</div>
    <Skeleton width="70%" />
    <div className="skeleton-prizes">{Array.from({length:3},(_,i)=><div className="spread" key={i}><Skeleton width="30%" /><Skeleton width="22%" /><Skeleton width="28%" /></div>)}</div>
  </article>;
}

export function ContestSkeleton({ compact = false }: { compact?: boolean }) {
  return <div className="contest-row skeleton-contest" aria-hidden="true">
    <div className="contest-row-info"><Skeleton width={105} /><Skeleton width={85} height={11} /></div>
    {!compact && <div className="balls">{Array.from({length:6},(_,i)=><Skeleton key={i} width={26} height={26} round />)}</div>}
    <Skeleton width={62} height={23} />
  </div>;
}

export function LoadingHint({ label }: { label: string }) {
  return <div className="loading-hint" role="status" aria-live="polite">
    <span>{label}</span><Skeleton width="100%" height={4} />
  </div>;
}
