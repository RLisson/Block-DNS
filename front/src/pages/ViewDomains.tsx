import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router";
import { usePagination } from "../hooks/usePagination";
import type { Domain } from "../types/domain";
import Layout from "../components/Layout";
import DomainRow from "../components/DomainRow";
import PaginationControls from "../components/PaginationControls";
import LoadingSpinner from "../components/LoadingSpinner";
import {
    AlertIcon, CheckIcon, GlobeIcon, MinusCircleIcon, PlusIcon, RefreshIcon, SearchIcon, ServerIcon,
} from "../components/Icons";
import domainService, { errorMessage, type ScpStatus } from "../services/domainService";

const SORTS = {
    newest: { label: "Mais recentes", sortBy: "id", sortOrder: "DESC" },
    oldest: { label: "Mais antigos", sortBy: "id", sortOrder: "ASC" },
    az: { label: "Domínio (A–Z)", sortBy: "url", sortOrder: "ASC" },
} as const;
type SortKey = keyof typeof SORTS;

type Notice = { kind: "success" | "error"; text: string } | null;

function ZoneStatus({ status }: { status: ScpStatus | null | undefined }) {
    if (status === undefined) return <span className="badge badge-neutral">Verificando servidor…</span>;
    if (status === null) return <span className="badge badge-warn">Status indisponível</span>;
    if (!status.enabled || !status.configured) return <span className="badge badge-neutral">Envio SCP desativado</span>;
    if (status.sshConnection?.success) return <span className="badge badge-ok"><CheckIcon size={14} /> Servidor DNS acessível</span>;
    return <span className="badge badge-warn"><AlertIcon size={14} /> Sem conexão com o servidor DNS</span>;
}

function ViewDomains() {
    const {
        data: domains,
        loading,
        error,
        pagination,
        goToPage,
        nextPage,
        prevPage,
        changeLimit,
        changeSort,
        refresh,
        setSearchTerm
    } = usePagination<Domain>('/domains', {
        page: 1,
        limit: 10,
        sortBy: SORTS.newest.sortBy,
        sortOrder: SORTS.newest.sortOrder
    });

    const [searchInput, setSearchInput] = useState('');
    const [sort, setSort] = useState<SortKey>('newest');
    const [zoneTotal, setZoneTotal] = useState<number | null>(null);
    const [scp, setScp] = useState<ScpStatus | null | undefined>(undefined);
    const [sending, setSending] = useState(false);
    const [notice, setNotice] = useState<Notice>(null);

    // Debounce para a busca
    useEffect(() => {
        const timeoutId = setTimeout(() => setSearchTerm(searchInput.trim()), 500);
        return () => clearTimeout(timeoutId);
    }, [searchInput, setSearchTerm]);

    // Total da zona = total sem filtro de busca
    useEffect(() => {
        if (pagination && !searchInput.trim()) setZoneTotal(pagination.total);
    }, [pagination, searchInput]);

    useEffect(() => {
        domainService.getScpStatus().then(setScp).catch(() => setScp(null));
    }, []);

    const handleSort = useCallback((key: SortKey) => {
        setSort(key);
        changeSort(SORTS[key].sortBy, SORTS[key].sortOrder);
    }, [changeSort]);

    const sendZone = async () => {
        setSending(true);
        setNotice(null);
        const ok = await domainService.saveRpz();
        setSending(false);
        setNotice(ok
            ? { kind: "success", text: `Zona RPZ regerada e enviada às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.` }
            : { kind: "error", text: "Não foi possível regerar ou enviar a zona RPZ." });
    };

    const handleDelete = async (id: number) => {
        setNotice(null);
        try {
            const ok = await domainService.deleteDomain(id);
            if (!ok) throw new Error('Domínio não encontrado');
            await domainService.saveRpz();
            refresh();
        } catch (err) {
            setNotice({ kind: "error", text: `Erro ao remover domínio: ${errorMessage(err)}` });
        }
    };

    const handleSave = async (id: number, newUrl: string): Promise<boolean> => {
        setNotice(null);
        try {
            await domainService.updateDomain(id, newUrl);
            await domainService.saveRpz();
            refresh();
            return true;
        } catch (err) {
            setNotice({ kind: "error", text: `Erro ao atualizar domínio: ${errorMessage(err)}` });
            return false;
        }
    };

    const searching = searchInput.trim().length > 0;

    return (
        <Layout>
            <header className="page-header">
                <div className="page-header-text">
                    <h1 className="page-title">Domínios bloqueados</h1>
                    <p className="page-subtitle">Cada domínio da lista é respondido com NXDOMAIN pela zona RPZ.</p>
                </div>
                <div className="actions">
                    <Link to="/remove-domains" className="btn btn-secondary"><MinusCircleIcon /> Remover em lote</Link>
                    <Link to="/add-domains" className="btn btn-primary"><PlusIcon /> Adicionar domínios</Link>
                </div>
            </header>

            <section aria-label="Resumo" style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                <div className="card" style={{ flex: "1 1 260px", padding: "20px 24px", display: "flex", alignItems: "center", gap: 16 }}>
                    <span className="icon-tile tile-accent"><GlobeIcon size={22} /></span>
                    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                        <span style={{ fontSize: 13, color: "var(--muted)" }}>Domínios na zona</span>
                        <span style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 600 }}>
                            {zoneTotal === null ? "—" : zoneTotal.toLocaleString('pt-BR')}
                        </span>
                    </div>
                </div>

                <div className="card" style={{ flex: "2 1 440px", padding: "20px 24px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16 }}>
                    <span className="icon-tile tile-neutral"><ServerIcon size={22} /></span>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: "1 1 200px" }}>
                        <span style={{ fontSize: 13, color: "var(--muted)" }}>Zona RPZ · db.rpz.zone · TTL 1h</span>
                        <div><ZoneStatus status={scp} /></div>
                    </div>
                    <button type="button" className="btn btn-secondary" onClick={sendZone} disabled={sending}>
                        {sending ? <span className="spinner" aria-hidden="true"></span> : <RefreshIcon />}
                        {sending ? "Enviando…" : "Regerar e enviar"}
                    </button>
                </div>
            </section>

            {notice && (
                <div className={`alert ${notice.kind === "success" ? "alert-success" : "alert-error"}`} role={notice.kind === "error" ? "alert" : "status"}>
                    {notice.kind === "success" ? <CheckIcon /> : <AlertIcon />}
                    {notice.text}
                </div>
            )}

            <section className="card" aria-label="Lista de domínios" style={{ overflow: "hidden" }}>
                <div className="toolbar">
                    <div className="input-group">
                        <SearchIcon />
                        <label htmlFor="domain-search" className="sr-only">Buscar domínio</label>
                        <input
                            id="domain-search"
                            type="search"
                            placeholder="Buscar domínio…"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                        />
                        {loading && <span className="spinner" aria-hidden="true"></span>}
                    </div>
                    <label className="inline-label">
                        Ordenar
                        <select className="select" value={sort} onChange={(e) => handleSort(e.target.value as SortKey)}>
                            {Object.entries(SORTS).map(([key, s]) => <option key={key} value={key}>{s.label}</option>)}
                        </select>
                    </label>
                </div>

                {error ? (
                    <div className="table-state" role="alert">
                        <span style={{ color: "var(--danger-ink)" }}>Erro ao carregar domínios: {error}</span>
                        <button type="button" className="btn btn-secondary" onClick={refresh}><RefreshIcon /> Tentar novamente</button>
                    </div>
                ) : loading && domains.length === 0 ? (
                    <LoadingSpinner message="Carregando domínios…" />
                ) : domains.length === 0 ? (
                    <div className="table-state">
                        {searching ? 'Nenhum domínio encontrado para a busca.' : 'Nenhum domínio cadastrado ainda.'}
                        {!searching && <Link to="/add-domains" className="btn btn-primary"><PlusIcon /> Adicionar domínios</Link>}
                    </div>
                ) : (
                    <div className="table-wrap" aria-busy={loading}>
                        <table className="table">
                            <thead>
                                <tr>
                                    <th scope="col">Domínio</th>
                                    <th scope="col" style={{ width: 100 }}>ID</th>
                                    <th scope="col" className="col-actions" style={{ width: 150 }}>Ações</th>
                                </tr>
                            </thead>
                            <tbody>
                                {domains.map((domain) => (
                                    <DomainRow key={domain.id} id={domain.id} url={domain.url} onSave={handleSave} onDelete={handleDelete} />
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {pagination && pagination.total > 0 && !error && (
                    <PaginationControls
                        currentPage={pagination.page}
                        totalPages={pagination.totalPages}
                        hasNext={pagination.hasNext}
                        hasPrev={pagination.hasPrev}
                        onPageChange={goToPage}
                        onNext={nextPage}
                        onPrev={prevPage}
                        onLimitChange={changeLimit}
                        currentLimit={pagination.limit}
                        total={pagination.total}
                    />
                )}
            </section>
        </Layout>
    );
}

export default ViewDomains;
