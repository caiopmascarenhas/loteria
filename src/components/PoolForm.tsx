import { formatMessage, type LocalizedMessage } from "../i18n/messages";
import {useTranslation} from "react-i18next";
import "../screens/Pools/Form/Form.i18n";
import { useState } from "react";
import { Plus, Trash2, Users } from "lucide-react";
import { Modal } from "./Shared";
import { poolSchema, type Pool, type Participant } from "../domain/pools";
import { useAppDispatch } from "../app/hooks";
import { savePool } from "../features/vault";

const newParticipant = (): Participant => ({
  id: crypto.randomUUID(),
  name: "",
  shares: 1,
  contributionPaid: false,
});
export default function PoolForm({
  pool,
  close,
  onSaved,
}: {
  pool?: Pool;
  close: () => void;
  onSaved: (id: string) => void;
}) {
  const {t}=useTranslation("screens.pools.form");
  const dispatch = useAppDispatch();
  const [name, setName] = useState(pool?.name ?? "");
  const [shares, setShares] = useState(String(pool?.totalShares ?? ""));
  const [note, setNote] = useState(pool?.note ?? "");
  const [participants, setParticipants] = useState<Participant[]>(
    pool?.participants ?? [],
  );
  const [error, setError] = useState<LocalizedMessage | null>(null);
  const total = participants.reduce((s, p) => s + p.shares, 0);
  const update = (id: string, patch: Partial<Participant>) =>
    setParticipants((ps) =>
      ps.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    );
  return (
    <Modal title={pool ? t("label0") : t("label1")} close={close}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = poolSchema.safeParse({
            id: pool?.id ?? crypto.randomUUID(),
            name,
            totalShares: Number(shares),
            participants,
            note,
            createdAt: pool?.createdAt ?? new Date().toISOString(),
          });
          if (!parsed.success) {
            const issue = parsed.error.issues[0];
            setError(issue?.code === "custom" ? {key:issue.message} : {key:"label2",ns:"screens.pools.form"});
            return;
          }
          dispatch(savePool(parsed.data));
          onSaved(parsed.data.id);
          close();
        }}
      >
        <p>
          {t("label3")}
        </p>
        <label>
          {t("label4")}
          <input
            required
            maxLength={120}
            placeholder={t("label5")}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          {t("label6")}
          <input
            required
            type="number"
            min="1"
            max="1000000"
            step="1"
            inputMode="numeric"
            placeholder={t("label7")}
            value={shares}
            onChange={(e) => setShares(e.target.value)}
          />
          <small>
            {t("label8")}
          </small>
        </label>
        <div className="spread">
          <h3 className="pool-heading">
            <Users size={18} /> {t("label9")}
          </h3>
          <span
            className={"status " + (total > Number(shares) ? "pending" : "")}
          >
            {t("shareCount",{total,shares:shares||"—"})}
          </span>
        </div>
        {participants.map((p, i) => (
          <div className="participant-editor" key={p.id}>
            <div className="spread">
              <b>{t("label10")} {i + 1}</b>
              <button
                type="button"
                className="icon-btn"
                aria-label={t("label11") + (i + 1)}
                onClick={() =>
                  setParticipants((ps) => ps.filter((x) => x.id !== p.id))
                }
              >
                <Trash2 size={17} />
              </button>
            </div>
            <div className="participant-fields">
              <label>
                {t("label12")}
                <input
                  required
                  maxLength={100}
                  value={p.name}
                  onChange={(e) => update(p.id, { name: e.target.value })}
                  placeholder={t("label13")}
                />
              </label>
              <label>
                {t("label14")}
                <input
                  required
                  min="1"
                  max="1000000"
                  step="1"
                  type="number"
                  inputMode="numeric"
                  value={p.shares || ""}
                  onChange={(e) =>
                    update(p.id, { shares: Number(e.target.value) })
                  }
                />
              </label>
            </div>
            <label className="check-label">
              <input
                type="checkbox"
                checked={p.contributionPaid}
                onChange={(e) =>
                  update(p.id, { contributionPaid: e.target.checked })
                }
              />{" "}
              {t("label15")}
            </label>
          </div>
        ))}
        <button
          type="button"
          className="secondary"
          onClick={() => setParticipants((ps) => [...ps, newParticipant()])}
        >
          <Plus size={18} /> {t("label16")}
        </button>
        <label>
          {t("label17")}
          <textarea
            rows={2}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("label18")}
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {formatMessage(error)}
          </p>
        )}
        <button type="submit" className="primary wide">
          {t("label19")}
        </button>
      </form>
    </Modal>
  );
}
