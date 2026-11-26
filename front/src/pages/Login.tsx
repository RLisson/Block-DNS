import React, { useState } from "react";
import { Navigate } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { AlertIcon, ArrowRightIcon, LockIcon, ShieldIcon, UserIcon } from "../components/Icons";
import "./Login.css";

/** Ilustração decorativa: a zona RPZ protegendo a rede, com destinos bloqueados. */
function ZoneIllustration() {
    const blocked = [
        { cx: 330, cy: 248, r: 11 },
        { cx: 96, cy: 250, r: 11 },
        { cx: 58, cy: 168, r: 9 },
    ];
    return (
        <svg className="login-illustration" viewBox="0 0 420 320" fill="none" aria-hidden="true" focusable="false">
            <circle cx="210" cy="160" r="150" stroke="#1C2C42" />
            <circle cx="210" cy="160" r="108" stroke="#1C2C42" />
            <circle cx="210" cy="160" r="66" stroke="#24364F" strokeDasharray="3 5" />
            <path d="M210 160L84 78M210 160L346 92M210 160L330 248M210 160L96 250M210 160L210 12M210 160L58 168" stroke="#1C2C42" />
            <circle cx="84" cy="78" r="7" fill="#16263B" stroke="#3A4E6B" />
            <circle cx="346" cy="92" r="7" fill="#16263B" stroke="#3A4E6B" />
            <circle cx="210" cy="12" r="6" fill="#16263B" stroke="#3A4E6B" />
            {blocked.map(({ cx, cy, r }) => (
                <g key={`${cx}-${cy}`}>
                    <circle cx={cx} cy={cy} r={r} fill="#2A1712" stroke="#E2735E" />
                    <path d={`M${cx - r / 2} ${cy - r / 2}l${r} ${r}M${cx + r / 2} ${cy - r / 2}l${-r} ${r}`} stroke="#E2735E" strokeWidth="2" strokeLinecap="round" />
                </g>
            ))}
            <path d="M210 104l46 20v30c0 28-19 52-46 62-27-10-46-34-46-62v-30l46-20z" fill="#0F1E31" style={{ stroke: "var(--accent)" }} strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M192 160l13 13 24-26" style={{ stroke: "var(--accent)" }} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

function Login() {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const { login, authenticated } = useAuth();

    // Se já estiver autenticado, redirecionar
    if (authenticated) {
        return <Navigate to="/view-domains" replace />;
    }

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        setError("");
        setLoading(true);
        try {
            const result = await login(username, password);
            if (!result.success) {
                setError(result.message || "Usuário ou senha incorretos.");
            }
            // Em caso de sucesso o redirecionamento acontece pelo `authenticated` acima
        } catch (err) {
            console.error("Erro de autenticação:", err);
            setError("Erro de conexão. Tente novamente.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="login">
            <section className="login-brand" aria-label="Block DNS">
                <div className="brand">
                    <span className="brand-mark"><ShieldIcon size={24} /></span>
                    <span className="brand-name">Block DNS</span>
                </div>
                <div className="login-art"><ZoneIllustration /></div>
                <div className="login-pitch">
                    <h1>Bloqueio de domínios na camada DNS</h1>
                    <p>Mantenha a zona RPZ dos seus servidores DNS atualizada a partir de uma única lista.</p>
                </div>
            </section>

            <main className="login-main">
                <form className="login-form" onSubmit={handleSubmit}>
                    <div className="page-header-text">
                        <h2 className="page-title">Entrar</h2>
                        <p className="page-subtitle">Use as credenciais criadas pelo administrador.</p>
                    </div>

                    <div className="field">
                        <label htmlFor="login-user" className="label">Usuário</label>
                        <div className="input-group">
                            <UserIcon />
                            <input
                                id="login-user"
                                type="text"
                                autoComplete="username"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                required
                                autoFocus
                            />
                        </div>
                    </div>

                    <div className="field">
                        <label htmlFor="login-pass" className="label">Senha</label>
                        <div className="input-group">
                            <LockIcon />
                            <input
                                id="login-pass"
                                type="password"
                                autoComplete="current-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    {error && (
                        <div className="alert alert-error" role="alert">
                            <AlertIcon />
                            {error}
                        </div>
                    )}

                    <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
                        {loading ? <><span className="spinner" aria-hidden="true"></span> Entrando…</> : <>Entrar <ArrowRightIcon /></>}
                    </button>
                </form>
            </main>
        </div>
    );
}

export default Login;
