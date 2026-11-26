import { useState } from "react";
import { Link } from "react-router";
import Layout from "../components/Layout";
import { AlertIcon, ChevronLeftIcon, RefreshIcon, TrashIcon } from "../components/Icons";
import domainService from "../services/domainService";

interface RemoveSummary {
    removed: number;
    notFound: string[];
    invalid: string[];
}

function RemoveDomains() {
    const [text, setText] = useState("");
    const [confirming, setConfirming] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [summary, setSummary] = useState<RemoveSummary | null>(null);
    const [error, setError] = useState("");
    const [rpzFailed, setRpzFailed] = useState(false);

    const urls = text.split("\n").map(l => l.trim()).filter(Boolean);
    const plural = urls.length === 1 ? "" : "s";

    function askConfirmation(event: React.FormEvent) {
        event.preventDefault();
        if (urls.length > 0) setConfirming(true);
    }

    async function handleRemove() {
        if (isSubmitting) return;
        setIsSubmitting(true);
        setError("");
        setRpzFailed(false);
        try {
            const { removed, notFound, invalid } = await domainService.deleteDomains(urls);
            setSummary({ removed: removed.length, notFound, invalid });
            // Mantém no campo apenas o que não foi removido, para revisão
            setText([...notFound, ...invalid].join("\n"));
            if (removed.length > 0) {
                const ok = await domainService.saveRpz(); // Zona mudou: regerar RPZ uma única vez
                setRpzFailed(!ok);
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
        } finally {
            setIsSubmitting(false);
            setConfirming(false);
        }
    }

    return (
        <Layout>
            <header className="page-header-text">
                <Link to="/view-domains" className="back-link"><ChevronLeftIcon size={14} /> Domínios bloqueados</Link>
                <h1 className="page-title">Remover domínios</h1>
                <p className="page-subtitle">Cole uma lista de desbloqueio. Os domínios saem da zona RPZ e voltam a resolver normalmente.</p>
            </header>

            <div className="split">
                <form className="card card-pad split-main" onSubmit={askConfirmation} aria-label="Domínios a remover">
                    <div className="field" style={{ gap: 8 }}>
                        <div className="field-row">
                            <label htmlFor="remove-list" className="label">Um domínio por linha</label>
                            <span className="hint">{urls.length} domínio{plural}</span>
                        </div>
                        <textarea
                            id="remove-list"
                            className="textarea"
                            rows={12}
                            value={text}
                            onChange={(e) => { setText(e.target.value); setConfirming(false); }}
                            placeholder={"exemplo.com\noutro-exemplo.com"}
                            spellCheck={false}
                            disabled={isSubmitting}
                        />
                        <p className="hint">A remoção é exata: remover exemplo.com não remove www.exemplo.com.</p>
                    </div>

                    {error && <div className="alert alert-error" role="alert"><AlertIcon /> Erro ao remover domínios: {error}</div>}

                    {confirming ? (
                        <div className="confirm-bar" role="alertdialog" aria-labelledby="confirm-title" aria-describedby="confirm-desc">
                            <AlertIcon size={22} />
                            <div className="confirm-text">
                                <strong id="confirm-title">Remover {urls.length} domínio{plural} da zona?</strong>
                                <span id="confirm-desc">Esta ação não pode ser desfeita.</span>
                            </div>
                            <div className="actions" style={{ gap: 8 }}>
                                <button type="button" className="btn btn-danger-outline" onClick={() => setConfirming(false)} disabled={isSubmitting} autoFocus>
                                    Cancelar
                                </button>
                                <button type="button" className="btn btn-danger" onClick={handleRemove} disabled={isSubmitting}>
                                    {isSubmitting && <span className="spinner" aria-hidden="true"></span>}
                                    {isSubmitting ? "Removendo…" : "Sim, remover"}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="form-actions">
                            <button type="button" className="btn btn-secondary" onClick={() => setText("")}>Limpar</button>
                            <button type="submit" className="btn btn-danger" disabled={urls.length === 0}>
                                <TrashIcon /> Remover {urls.length} domínio{plural}
                            </button>
                        </div>
                    )}
                </form>

                <aside className="split-side" aria-label="Resultado da última remoção">
                    {summary && (
                        <div className="card card-pad" role="status" style={{ gap: 18 }}>
                            <h2 className="card-title">Última remoção</h2>
                            <div className="stat-grid">
                                <div className="stat tile-accent">
                                    <span className="stat-value">{summary.removed}</span>
                                    <span className="stat-label">Removidos</span>
                                </div>
                                <div className="stat tile-warn">
                                    <span className="stat-value">{summary.notFound.length}</span>
                                    <span className="stat-label">Não encontrados</span>
                                </div>
                                <div className="stat tile-neutral">
                                    <span className="stat-value">{summary.invalid.length}</span>
                                    <span className="stat-label">Inválidos</span>
                                </div>
                            </div>
                            {summary.removed === 0 && <p className="hint">Nenhum domínio foi removido.</p>}
                            {summary.notFound.length > 0 && (
                                <div className="field" style={{ gap: 8 }}>
                                    <span className="hint" style={{ fontWeight: 600 }}>Não encontrados — ficaram no campo para revisão</span>
                                    <ul className="result-list" style={{ marginLeft: 0 }}>{summary.notFound.map((d, i) => <li key={`${d}-${i}`}>{d}</li>)}</ul>
                                </div>
                            )}
                            {summary.invalid.length > 0 && (
                                <div className="field" style={{ gap: 8 }}>
                                    <span className="hint" style={{ fontWeight: 600 }}>Inválidos</span>
                                    <ul className="result-list" style={{ marginLeft: 0 }}>{summary.invalid.map((d, i) => <li key={`${d}-${i}`}>{d}</li>)}</ul>
                                </div>
                            )}
                            {rpzFailed && (
                                <div className="alert alert-error"><AlertIcon /> Domínios removidos, mas a zona RPZ não pôde ser enviada. Tente “Regerar e enviar” na lista.</div>
                            )}
                        </div>
                    )}

                    <div className="alert alert-info">
                        <RefreshIcon size={20} />
                        <span>A zona RPZ só é regerada e enviada se ao menos um domínio for removido.</span>
                    </div>
                </aside>
            </div>
        </Layout>
    );
}

export default RemoveDomains;
