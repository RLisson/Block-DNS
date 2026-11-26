import { useState } from "react";
import { CheckIcon, PencilIcon, TrashIcon, XIcon } from "./Icons";

interface DomainRowProps {
    id: number;
    url: string;
    /** Retorna true quando salvou; false mantém a linha em edição. */
    onSave: (id: number, newUrl: string) => Promise<boolean>;
    onDelete: (id: number) => Promise<void>;
}

/** Linha da tabela de domínios com edição inline e confirmação de remoção. */
function DomainRow({ id, url, onSave, onDelete }: DomainRowProps) {
    const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");
    const [draft, setDraft] = useState(url);
    const [busy, setBusy] = useState(false);

    const startEdit = () => {
        setDraft(url);
        setMode("edit");
    };

    const save = async () => {
        const value = draft.trim();
        if (!value || value === url) {
            setMode("view");
            return;
        }
        setBusy(true);
        const ok = await onSave(id, value);
        setBusy(false);
        if (ok) setMode("view");
    };

    const remove = async () => {
        setBusy(true);
        try {
            await onDelete(id);
        } finally {
            setBusy(false);
            setMode("view");
        }
    };

    const onKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter") save();
        if (e.key === "Escape") setMode("view");
    };

    return (
        <tr className={busy ? "busy" : undefined}>
            <td>
                {mode === "edit" ? (
                    <>
                        <label htmlFor={`edit-${id}`} className="sr-only">Editar domínio {url}</label>
                        <input
                            id={`edit-${id}`}
                            className="input input-mono"
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onKeyDown={onKeyDown}
                            disabled={busy}
                            autoFocus
                            spellCheck={false}
                        />
                    </>
                ) : (
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--danger)", flex: "none" }}></span>
                        <span className="mono" style={{ wordBreak: "break-all" }}>{url}</span>
                    </div>
                )}
            </td>
            <td className="mono" style={{ color: "var(--muted)", fontSize: 13 }}>#{id}</td>
            <td className="cell-actions">
                <div className="row-actions">
                    {mode === "view" && (
                        <>
                            <button type="button" className="icon-btn" onClick={startEdit} aria-label={`Editar ${url}`} title="Editar">
                                <PencilIcon />
                            </button>
                            <button type="button" className="icon-btn danger" onClick={() => setMode("confirm")} aria-label={`Remover ${url}`} title="Remover">
                                <TrashIcon />
                            </button>
                        </>
                    )}
                    {mode === "edit" && (
                        <>
                            <button type="button" className="icon-btn accent" onClick={save} disabled={busy} aria-label="Salvar" title="Salvar">
                                {busy ? <span className="spinner" aria-hidden="true"></span> : <CheckIcon />}
                            </button>
                            <button type="button" className="icon-btn" onClick={() => setMode("view")} disabled={busy} aria-label="Cancelar edição" title="Cancelar">
                                <XIcon />
                            </button>
                        </>
                    )}
                    {mode === "confirm" && (
                        <>
                            <span style={{ fontSize: 13, color: "var(--danger-ink)", fontWeight: 500, marginRight: 4 }}>Remover?</span>
                            <button type="button" className="icon-btn danger" onClick={remove} disabled={busy} aria-label={`Confirmar remoção de ${url}`} title="Confirmar">
                                {busy ? <span className="spinner" aria-hidden="true"></span> : <CheckIcon />}
                            </button>
                            <button type="button" className="icon-btn" onClick={() => setMode("view")} disabled={busy} aria-label="Cancelar remoção" title="Cancelar">
                                <XIcon />
                            </button>
                        </>
                    )}
                </div>
            </td>
        </tr>
    );
}

export default DomainRow;
