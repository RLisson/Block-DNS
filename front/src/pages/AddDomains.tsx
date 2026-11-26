import { useState } from "react";
import { Link } from "react-router";
import Layout from "../components/Layout";
import {
    AlertIcon, CheckIcon, ChevronLeftIcon, CopyIcon, PlusIcon, RefreshIcon, XCircleIcon,
} from "../components/Icons";
import domainService, { type BatchAddResult } from "../services/domainService";

type Mode = "list" | "single";

function AddDomains() {
    const [mode, setMode] = useState<Mode>("list");
    const [text, setText] = useState("");
    const [single, setSingle] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [result, setResult] = useState<BatchAddResult | null>(null);
    const [rpzFailed, setRpzFailed] = useState(false);

    const entries = mode === "list"
        ? text.split("\n").map(l => l.trim()).filter(Boolean)
        : [single.trim()].filter(Boolean);

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        if (isSubmitting || entries.length === 0) return;

        setIsSubmitting(true);
        setRpzFailed(false);
        try {
            const res = await domainService.createDomain(entries);
            setResult(res);
            // Mantém no campo apenas o que não foi adicionado, para revisão
            if (mode === "list") setText(res.failed.join("\n"));
            else setSingle(res.failed[0] ?? "");
            if (res.added.length > 0) {
                const ok = await domainService.saveRpz(); // Zona mudou: regerar RPZ uma única vez
                setRpzFailed(!ok);
            }
        } finally {
            setIsSubmitting(false);
        }
    }

    const submitLabel = mode === "list"
        ? `Adicionar ${entries.length} domínio${entries.length === 1 ? "" : "s"}`
        : "Adicionar domínio";

    return (
        <Layout>
            <header className="page-header-text">
                <Link to="/view-domains" className="back-link"><ChevronLeftIcon size={14} /> Domínios bloqueados</Link>
                <h1 className="page-title">Adicionar domínios</h1>
                <p className="page-subtitle">Os domínios entram na zona RPZ e passam a ser bloqueados assim que a zona é enviada ao DNS.</p>
            </header>

            <div className="split">
                <form className="card card-pad split-main" onSubmit={handleSubmit} aria-label="Domínios a adicionar">
                    <div className="tabs" role="tablist" aria-label="Modo de entrada">
                        <button type="button" role="tab" className="tab" aria-selected={mode === "list"} onClick={() => setMode("list")}>Lista</button>
                        <button type="button" role="tab" className="tab" aria-selected={mode === "single"} onClick={() => setMode("single")}>Domínio único</button>
                    </div>

                    {mode === "list" ? (
                        <div className="field" style={{ gap: 8 }}>
                            <div className="field-row">
                                <label htmlFor="add-list" className="label">Um domínio por linha</label>
                                <span className="hint">{entries.length} domínio{entries.length === 1 ? "" : "s"}</span>
                            </div>
                            <textarea
                                id="add-list"
                                className="textarea"
                                rows={12}
                                value={text}
                                onChange={(e) => setText(e.target.value)}
                                placeholder={"exemplo.com\nhttps://outro-exemplo.com/pagina"}
                                spellCheck={false}
                            />
                            <p className="hint">http(s)://, caminhos e maiúsculas são removidos automaticamente. Até 10.000 por envio.</p>
                        </div>
                    ) : (
                        <div className="field" style={{ gap: 8 }}>
                            <label htmlFor="add-one" className="label">Domínio</label>
                            <input
                                id="add-one"
                                className="input input-mono"
                                style={{ minHeight: 48 }}
                                value={single}
                                onChange={(e) => setSingle(e.target.value)}
                                placeholder="exemplo.com"
                                spellCheck={false}
                            />
                            <p className="hint">Aceita URL completa; só o domínio é salvo.</p>
                        </div>
                    )}

                    <div className="form-actions">
                        <button type="button" className="btn btn-secondary" onClick={() => (mode === "list" ? setText("") : setSingle(""))} disabled={isSubmitting}>
                            Limpar
                        </button>
                        <button type="submit" className="btn btn-primary" disabled={isSubmitting || entries.length === 0}>
                            {isSubmitting ? <span className="spinner" aria-hidden="true"></span> : <PlusIcon />}
                            {isSubmitting ? "Adicionando…" : submitLabel}
                        </button>
                    </div>
                </form>

                <aside className="split-side" aria-label="Resultado do último envio">
                    {result && (
                        <div className="card card-pad" role="status" style={{ gap: 18 }}>
                            <h2 className="card-title">Último envio</h2>
                            {result.error ? (
                                <div className="alert alert-error"><AlertIcon /> {result.error}</div>
                            ) : (
                                <div>
                                    <div className="result-group">
                                        <div className="result-head">
                                            <span className="icon-tile sm tile-accent"><CheckIcon size={16} /></span>
                                            <strong>Adicionados</strong>
                                            <span className="mono">{result.added.length}</span>
                                        </div>
                                        {result.added.length > 0 && (
                                            <ul className="result-list">{result.added.map(d => <li key={d.id}>{d.url}</li>)}</ul>
                                        )}
                                    </div>
                                    <div className="result-group">
                                        <div className="result-head">
                                            <span className="icon-tile sm tile-warn"><CopyIcon size={16} /></span>
                                            <strong>Já cadastrados</strong>
                                            <span className="mono">{result.duplicates.length}</span>
                                        </div>
                                        {result.duplicates.length > 0 && (
                                            <ul className="result-list">{result.duplicates.map((d, i) => <li key={`${d}-${i}`}>{d}</li>)}</ul>
                                        )}
                                    </div>
                                    <div className="result-group">
                                        <div className="result-head">
                                            <span className="icon-tile sm tile-danger"><XCircleIcon size={16} /></span>
                                            <strong>Inválidos</strong>
                                            <span className="mono">{result.invalid.length}</span>
                                        </div>
                                        {result.invalid.length > 0 && (
                                            <ul className="result-list">{result.invalid.map((d, i) => <li key={`${d}-${i}`}>{d}</li>)}</ul>
                                        )}
                                    </div>
                                </div>
                            )}
                            {rpzFailed && (
                                <div className="alert alert-error"><AlertIcon /> Domínios salvos, mas a zona RPZ não pôde ser enviada. Tente “Regerar e enviar” na lista.</div>
                            )}
                        </div>
                    )}

                    <div className="alert alert-info">
                        <RefreshIcon size={20} />
                        <span>Ao adicionar, a zona RPZ é regerada e enviada ao servidor DNS uma única vez. O que não for adicionado fica no campo para revisão.</span>
                    </div>
                </aside>
            </div>
        </Layout>
    );
}

export default AddDomains;
