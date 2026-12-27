import { NavLink, Outlet } from "react-router";

const links = [
  {
    to: "/",
    name: "Inicio",
    icon: "M4 12L13 4l9 8v9.5H4Z",
    filled: true,
  },
  {
    to: "/calendar",
    name: "Calendario",
    icon: "M4 6h18v16H4ZM4 11h18M9 3v5M17 3v5",
    filled: false,
  },
  {
    to: "/statistics",
    name: "Estadísticas",
    icon: "M5 22v-7M13 22V4M21 22V11",
    filled: false,
  },
  {
    to: "/profile",
    name: "Perfil",
    icon: "M13 12.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM4.5 22.5c1-4 4.2-6 8.5-6s7.5 2 8.5 6Z",
    filled: true,
  },
];

function Layout() {
  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col">
      <main className="flex-1 overflow-y-auto [scrollbar-width:none]">
        <Outlet />
      </main>

      <nav className="grid grid-cols-4 border-t border-linea py-3">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === "/"}
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 text-sm ${
                isActive ? "font-bold text-acento" : "text-suave"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 26 26"
                  fill={isActive && link.filled ? "currentColor" : "none"}
                  stroke="currentColor"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d={link.icon} />
                </svg>
                {link.name}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default Layout;
