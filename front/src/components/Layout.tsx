import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router";
import { useAuth } from "../hooks/useAuth";
import {
  GlobeIcon,
  LogoutIcon,
  MinusCircleIcon,
  PlusCircleIcon,
  ShieldIcon,
  UsersIcon,
} from "./Icons";

const navClass = ({ isActive }: { isActive: boolean }) => `nav-link${isActive ? " active" : ""}`;

/** Estrutura das páginas autenticadas: barra lateral + área de conteúdo. */
function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark"><ShieldIcon size={22} /></span>
          <div>
            <span className="brand-name">Block DNS</span>
            <span className="brand-sub">Gestão da zona RPZ</span>
          </div>
        </div>

        <nav className="nav" aria-label="Principal">
          <span className="nav-label">Domínios</span>
          <NavLink to="/view-domains" className={navClass}><GlobeIcon /> Bloqueados</NavLink>
          <NavLink to="/add-domains" className={navClass}><PlusCircleIcon /> Adicionar</NavLink>
          <NavLink to="/remove-domains" className={navClass}><MinusCircleIcon /> Remover</NavLink>
          <span className="nav-label">Administração</span>
          <NavLink to="/users" className={navClass}><UsersIcon /> Usuários</NavLink>
        </nav>

        <div className="sidebar-user">
          <span className="avatar" aria-hidden="true">{user?.username?.charAt(0) ?? "?"}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <span className="sidebar-user-name">{user?.username ?? "—"}</span>
            <span className="sidebar-user-mail">{user?.email ?? ""}</span>
          </div>
          <button type="button" className="sidebar-logout" onClick={handleLogout} aria-label="Sair" title="Sair">
            <LogoutIcon />
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="container">{children}</div>
      </main>
    </div>
  );
}

export default Layout;
