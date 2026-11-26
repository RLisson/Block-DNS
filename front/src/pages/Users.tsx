import { useState } from "react";
import Layout from "../components/Layout";
import LoadingSpinner from "../components/LoadingSpinner";
import { AlertIcon, CheckIcon, PencilIcon, PlusIcon, RefreshIcon, TrashIcon, UserPlusIcon, XIcon } from "../components/Icons";
import { useUsers } from "../hooks/useUsers";
import { useAuth } from "../hooks/useAuth";
import type { User } from "../types/auth";

type Notice = { kind: "success" | "error"; text: string } | null;

function UserRow({ user, isMe, onUpdate, onDelete }: {
    user: User;
    isMe: boolean;
    onUpdate: (id: number, username: string, email: string, password?: string) => Promise<void>;
    onDelete: (id: number) => Promise<void>;
}) {
    const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");
    const [username, setUsername] = useState(user.username);
    const [email, setEmail] = useState(user.email);
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);

    const startEdit = () => {
        setUsername(user.username);
        setEmail(user.email);
        setPassword("");
        setMode("edit");
    };

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        await onUpdate(user.id, username.trim(), email.trim(), password.trim() || undefined);
        setBusy(false);
        setMode("view");
    };

    const remove = async () => {
        setBusy(true);
        await onDelete(user.id);
        setBusy(false);
        setMode("view");
    };

    if (mode === "edit") {
        return (
            <tr>
                <td colSpan={3}>
                    <form onSubmit={save} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end", padding: "6px 0" }}>
                        <div className="field" style={{ flex: "1 1 150px" }}>
                            <label htmlFor={`u-name-${user.id}`} className="label">Usuário</label>
                            <input id={`u-name-${user.id}`} className="input" value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus />
                        </div>
                        <div className="field" style={{ flex: "2 1 200px" }}>
                            <label htmlFor={`u-mail-${user.id}`} className="label">E-mail</label>
                            <input id={`u-mail-${user.id}`} className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                        </div>
                        <div className="field" style={{ flex: "1 1 150px" }}>
                            <label htmlFor={`u-pass-${user.id}`} className="label">Nova senha</label>
                            <input id={`u-pass-${user.id}`} className="input" type="password" autoComplete="new-password" placeholder="Manter atual" value={password} onChange={(e) => setPassword(e.target.value)} />
                        </div>
                        <div className="actions" style={{ gap: 8 }}>
                            <button type="button" className="btn btn-secondary" onClick={() => setMode("view")} disabled={busy}>Cancelar</button>
                            <button type="submit" className="btn btn-primary" disabled={busy}>
                                {busy && <span className="spinner" aria-hidden="true"></span>} Salvar
                            </button>
                        </div>
                    </form>
                </td>
            </tr>
        );
    }

    return (
        <tr className={busy ? "busy" : undefined}>
            <td>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span className={`avatar${isMe ? " me" : ""}`} aria-hidden="true">{user.username.charAt(0)}</span>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                        <span style={{ fontWeight: 600 }}>{user.username}</span>
                        {isMe && <span style={{ fontSize: 12, color: "var(--muted)" }}>Você</span>}
                    </div>
                </div>
            </td>
            <td style={{ color: "var(--ink-2)", wordBreak: "break-all" }}>{user.email}</td>
            <td className="cell-actions">
                <div className="row-actions">
                    {mode === "confirm" ? (
                        <>
                            <span style={{ fontSize: 13, color: "var(--danger-ink)", fontWeight: 500, marginRight: 4 }}>Excluir?</span>
                            <button type="button" className="icon-btn danger" onClick={remove} disabled={busy} aria-label={`Confirmar exclusão de ${user.username}`} title="Confirmar">
                                {busy ? <span className="spinner" aria-hidden="true"></span> : <CheckIcon />}
                            </button>
                            <button type="button" className="icon-btn" onClick={() => setMode("view")} disabled={busy} aria-label="Cancelar exclusão" title="Cancelar">
                                <XIcon />
                            </button>
                        </>
                    ) : (
                        <>
                            <button type="button" className="icon-btn" onClick={startEdit} aria-label={`Editar ${user.username}`} title="Editar">
                                <PencilIcon />
                            </button>
                            {!isMe && (
                                <button type="button" className="icon-btn danger" onClick={() => setMode("confirm")} aria-label={`Excluir ${user.username}`} title="Excluir">
                                    <TrashIcon />
                                </button>
                            )}
                        </>
                    )}
                </div>
            </td>
        </tr>
    );
}

function NewUserForm({ onCreated }: { onCreated: (username: string) => void }) {
    const { register } = useAuth();
    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const mismatch = confirm.length > 0 && confirm !== password;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (password !== confirm) return;
        setLoading(true);
        setError("");
        try {
            const result = await register(username.trim(), email.trim(), password);
            if (result.success) {
                onCreated(username.trim());
                setUsername(""); setEmail(""); setPassword(""); setConfirm("");
            } else {
                setError(result.message || "Erro ao criar usuário");
            }
        } catch {
            setError("Erro de conexão. Tente novamente.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <section className="card card-pad split-side" aria-labelledby="new-user-title" style={{ gap: 16 }}>
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span className="icon-tile tile-accent" style={{ width: 36, height: 36 }}><UserPlusIcon /></span>
                    <h2 id="new-user-title" className="card-title">Novo usuário</h2>
                </div>
                <div className="field">
                    <label htmlFor="nu-user" className="label">Usuário</label>
                    <input id="nu-user" className="input" autoComplete="off" value={username} onChange={(e) => setUsername(e.target.value)} required />
                </div>
                <div className="field">
                    <label htmlFor="nu-mail" className="label">E-mail</label>
                    <input id="nu-mail" className="input" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                    <div className="field" style={{ flex: "1 1 140px" }}>
                        <label htmlFor="nu-pass" className="label">Senha</label>
                        <input id="nu-pass" className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                    </div>
                    <div className="field" style={{ flex: "1 1 140px" }}>
                        <label htmlFor="nu-pass2" className="label">Confirmar senha</label>
                        <input
                            id="nu-pass2"
                            className={`input${mismatch ? " invalid" : ""}`}
                            type="password"
                            autoComplete="new-password"
                            value={confirm}
                            onChange={(e) => setConfirm(e.target.value)}
                            aria-invalid={mismatch}
                            aria-describedby={mismatch ? "nu-pass2-err" : undefined}
                            required
                        />
                    </div>
                </div>
                {mismatch && <p id="nu-pass2-err" className="hint" style={{ color: "var(--danger-ink)" }}>As senhas não coincidem.</p>}
                {error && <div className="alert alert-error" role="alert"><AlertIcon /> {error}</div>}
                <button type="submit" className="btn btn-primary" disabled={loading || mismatch}>
                    {loading ? <span className="spinner" aria-hidden="true"></span> : <PlusIcon />}
                    {loading ? "Criando…" : "Criar usuário"}
                </button>
            </form>
        </section>
    );
}

export default function Users() {
    const { users, loading, error, refresh, deleteUser, updateUser } = useUsers();
    const { user: me } = useAuth();
    const [notice, setNotice] = useState<Notice>(null);

    const handleUpdate = async (id: number, username: string, email: string, password?: string) => {
        setNotice(null);
        const res = await updateUser(id, username, email, password);
        if (res) setNotice({ kind: "success", text: `Usuário ${username} atualizado.` });
    };

    const handleDelete = async (id: number) => {
        setNotice(null);
        await deleteUser(id);
    };

    const handleCreated = (username: string) => {
        setNotice({ kind: "success", text: `Usuário ${username} criado.` });
        refresh();
    };

    return (
        <Layout>
            <header className="page-header-text">
                <h1 className="page-title">Usuários</h1>
                <p className="page-subtitle">Quem pode entrar no painel e alterar a lista de bloqueio.</p>
            </header>

            {notice && (
                <div className={`alert ${notice.kind === "success" ? "alert-success" : "alert-error"}`} role="status">
                    {notice.kind === "success" ? <CheckIcon /> : <AlertIcon />} {notice.text}
                </div>
            )}
            {error && users.length > 0 && (
                <div className="alert alert-error" role="alert"><AlertIcon /> {error}</div>
            )}

            <div className="split">
                <section className="card split-main" aria-labelledby="users-title" style={{ overflow: "hidden" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 20px", borderBottom: "1px solid var(--border)" }}>
                        <h2 id="users-title" className="card-title">Cadastrados</h2>
                        <span className="hint">{users.length} usuário{users.length === 1 ? "" : "s"}</span>
                    </div>

                    {loading && users.length === 0 ? (
                        <LoadingSpinner message="Carregando usuários…" />
                    ) : error && users.length === 0 ? (
                        <div className="table-state" role="alert">
                            <span style={{ color: "var(--danger-ink)" }}>Erro: {error}</span>
                            <button type="button" className="btn btn-secondary" onClick={refresh}><RefreshIcon /> Tentar novamente</button>
                        </div>
                    ) : (
                        <div className="table-wrap">
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th scope="col">Usuário</th>
                                        <th scope="col">E-mail</th>
                                        <th scope="col" className="col-actions" style={{ width: 150 }}>Ações</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.map(u => (
                                        <UserRow key={u.id} user={u} isMe={u.id === me?.id} onUpdate={handleUpdate} onDelete={handleDelete} />
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <NewUserForm onCreated={handleCreated} />
            </div>
        </Layout>
    );
}
