import React, { useState, useMemo, useEffect, useContext, createContext } from "react";
import { supabase } from "./supabaseClient";
import {
  athleteToDb, dbToAthlete, scheduleToDb, dbToSchedule,
  paymentToDb, dbToPayment, attendanceToDb, dbToAttendance,
} from "./mappers";
import {
  LayoutDashboard, Users, CalendarCheck2, Clock, Wallet, Search,
  Plus, Pencil, Trash2, X, Sun, Moon, LogOut, ShieldCheck,
  AlertTriangle, TrendingUp, TrendingDown, Cake, Settings,
  CheckCircle2, XCircle, FileWarning, Filter, Menu
} from "lucide-react";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from "recharts";

/* ---------------------------------------------------------
   DESIGN TOKENS
   bg-black:   #0B0B0D   surface: #16161A   surface2: #1E1E23
   border:     #2A2A30
   red:        #C81E3A   red-deep: #8F0F26
   gold:       #C9A227   gold-soft: #E4C96B
   paper:      #F5F4F0   ink: #17161A
--------------------------------------------------------- */

// Valores iniciales. Se usan solo la primera vez que se abre la app (se
// guardan en la tabla "app_config" de Supabase) y como respaldo mientras
// esa tabla todavía no cargó. Desde la pestaña "Configuración" de la app
// se pueden agregar, renombrar o eliminar cinturones, categorías,
// instructores, niveles, tipos de clase y conceptos de pago.
const DEFAULT_CONFIG = {
  belts: [
    { name: "Blanco", color: "#F5F4F0", text: "#17161A" },
    { name: "Amarillo", color: "#E7C63C", text: "#17161A" },
    { name: "Naranja", color: "#E08A34", text: "#17161A" },
    { name: "Verde", color: "#3E9450", text: "#F5F4F0" },
    { name: "Azul", color: "#2E6DB4", text: "#F5F4F0" },
    { name: "Morado", color: "#6B3FA0", text: "#F5F4F0" },
    { name: "Marrón", color: "#6B4226", text: "#F5F4F0" },
    { name: "Negro 1er Dan", color: "#17161A", text: "#E4C96B" },
    { name: "Negro 2do Dan", color: "#17161A", text: "#E4C96B" },
  ],
  categories: ["Infantil", "Juvenil", "Adultos", "Competencia"],
  instructors: ["Team Ramirez"],
  levels: ["Principiante", "Intermedio", "Avanzado"],
  classTypes: ["Karate Infantil", "Karate Juvenil", "Karate Adultos", "Entrenamiento Competencia"],
  paymentConcepts: ["Mensualidad", "Inscripción", "Examen de grado", "Uniforme", "Protecciones", "Accesorios", "Otro"],
};

const CONFIG_LISTS = [
  { key: "categories", label: "Categorías" },
  { key: "instructors", label: "Instructores" },
  { key: "levels", label: "Niveles" },
  { key: "classTypes", label: "Tipos de clase" },
  { key: "paymentConcepts", label: "Conceptos de pago" },
];

const ConfigContext = createContext(DEFAULT_CONFIG);

const STATUS_COLORS = { Presente: "#3E9450", Ausente: "#C81E3A", Tardanza: "#E7C63C", Justificado: "#2E6DB4" };

const todayISO = () => new Date().toISOString().slice(0, 10);
function calcAge(dob) {
  if (!dob) return "-";
  const d = new Date(dob), n = new Date();
  let age = n.getFullYear() - d.getFullYear();
  const m = n.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && n.getDate() < d.getDate())) age--;
  return age;
}
function fmtDate(iso) {
  if (!iso) return "-";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" });
}
function daysUntil(iso) {
  const d = new Date(iso + "T00:00:00");
  const n = new Date(); n.setHours(0,0,0,0);
  return Math.round((d - n) / 86400000);
}

/* ---------------------------------------------------------
   ROOT APP
--------------------------------------------------------- */
export default function KarateAcademyApp() {
  const [dark, setDark] = useState(true);
  const [session, setSession] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [athletes, setAthletes] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [payments, setPayments] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [tab, setTab] = useState("dashboard");
  const [navOpen, setNavOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [athleteSearch, setAthleteSearch] = useState("");

  // Autenticación real con Supabase Auth: revisa si ya hay sesión guardada
  // (para no pedir login otra vez al recargar) y queda escuchando cambios.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthChecked(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function loadAll() {
    setLoading(true);
    setLoadError("");
    try {
      const [a, s, p, at, cfg] = await Promise.all([
        supabase.from("athletes").select("*").order("created_at", { ascending: false }),
        supabase.from("schedules").select("*").order("created_at", { ascending: false }),
        supabase.from("payments").select("*").order("created_at", { ascending: false }),
        supabase.from("attendance").select("*").order("date", { ascending: false }).limit(500),
        supabase.from("app_config").select("*"),
      ]);
      if (a.error) throw a.error;
      if (s.error) throw s.error;
      if (p.error) throw p.error;
      if (at.error) throw at.error;
      if (cfg.error) throw cfg.error;
      setAthletes(a.data.map(dbToAthlete));
      setSchedules(s.data.map(dbToSchedule));
      setPayments(p.data.map(dbToPayment));
      setAttendance(at.data.map(dbToAttendance));
      const nextConfig = { ...DEFAULT_CONFIG };
      (cfg.data || []).forEach(row => { nextConfig[row.key] = row.value; });
      setConfig(nextConfig);
    } catch (err) {
      setLoadError(err.message || "No se pudo conectar con Supabase.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (session) loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // Guarda una lista de configuración (cinturones, categorías, etc.) con
  // actualización optimista: si Supabase rechaza el cambio, se revierte.
  async function saveConfigList(key, value) {
    let prev;
    setConfig(c => { prev = c; return { ...c, [key]: value }; });
    const { error } = await supabase.from("app_config").upsert({ key, value });
    if (error) {
      alert("No se pudo guardar la configuración: " + error.message);
      setConfig(prev);
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    setAthletes([]); setSchedules([]); setPayments([]); setAttendance([]);
    setConfig(DEFAULT_CONFIG);
    setTab("dashboard");
  }

  const theme = dark
    ? { bg: "#0B0B0D", surface: "#16161A", surface2: "#1E1E23", border: "#2A2A30", text: "#F5F4F0", sub: "#9C9BA3", ink: "#F5F4F0" }
    : { bg: "#F5F4F0", surface: "#FFFFFF", surface2: "#F0EFEA", border: "#E1DFD6", text: "#17161A", sub: "#6B6A70", ink: "#17161A" };

  const RED = "#C81E3A", GOLD = "#C9A227", GOLDSOFT = "#E4C96B";

  const fontImport = `
    @import url('https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap');
  `;

  if (!authChecked) {
    return (
      <div style={{ minHeight: "100vh", background: "#0B0B0D", display: "flex", alignItems: "center", justifyContent: "center", color: "#9C9BA3", fontFamily: "'Inter', sans-serif", fontSize: 13 }}>
        Cargando…
      </div>
    );
  }

  if (!session) {
    return (
      <LoginScreen theme={theme} RED={RED} GOLD={GOLD} GOLDSOFT={GOLDSOFT} fontImport={fontImport} />
    );
  }

  const NAV = [
    { key: "dashboard", label: "Panel", icon: LayoutDashboard },
    { key: "athletes", label: "Atletas", icon: Users },
    { key: "attendance", label: "Asistencia", icon: CalendarCheck2 },
    { key: "schedules", label: "Horarios", icon: Clock },
    { key: "payments", label: "Pagos", icon: Wallet },
    { key: "config", label: "Configuración", icon: Settings },
  ];

  return (
    <ConfigContext.Provider value={config}>
      <div style={{ fontFamily: "'Inter', sans-serif", background: theme.bg, color: theme.text, minHeight: "100vh", display: "flex" }}>
        <style>{fontImport}{`
          * { box-sizing: border-box; }
          ::-webkit-scrollbar { width: 8px; height: 8px; }
          ::-webkit-scrollbar-thumb { background: ${theme.border}; border-radius: 4px; }
          .belt-stripe { position: relative; }
          .belt-stripe::before {
            content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px;
            background: ${GOLD}; border-radius: 2px 0 0 2px;
          }
          input, select, textarea { font-family: 'Inter', sans-serif; }
          button { font-family: 'Inter', sans-serif; cursor: pointer; }
          table { border-collapse: collapse; width: 100%; }
        `}</style>

        {/* Sidebar */}
        <aside style={{
          width: navOpen ? 240 : 0, overflow: "hidden", transition: "width .2s ease",
          background: "#0B0B0D", borderRight: `1px solid #232228`, position: "sticky", top: 0, height: "100vh",
          display: "flex", flexDirection: "column", flexShrink: 0, zIndex: 20,
        }}>
          <div style={{ padding: "22px 20px", borderBottom: "1px solid #232228" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 36, height: 36, borderRadius: 8, overflow: "hidden", flexShrink: 0, background: "#000" }}>
                <img src="/logo.jpg" alt="Dojo Team Ramirez" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </div>
              <div>
                <div style={{ fontFamily: "'Oswald', sans-serif", fontWeight: 600, fontSize: 15, color: "#F5F4F0", letterSpacing: 0.5 }}>DOJO TEAM RAMIREZ</div>
                <div style={{ fontSize: 10.5, color: "#8B8A92", letterSpacing: 1.5, textTransform: "uppercase" }}>Academia de Karate</div>
              </div>
            </div>
          </div>

          <nav style={{ flex: 1, padding: "14px 10px", display: "flex", flexDirection: "column", gap: 3 }}>
            {NAV.map(n => {
              const active = tab === n.key;
              const Icon = n.icon;
              return (
                <button key={n.key} onClick={() => setTab(n.key)}
                  className={active ? "belt-stripe" : ""}
                  style={{
                    display: "flex", alignItems: "center", gap: 11, padding: "10px 14px", borderRadius: 8,
                    background: active ? "#1E1E23" : "transparent", border: "none",
                    color: active ? GOLDSOFT : "#B8B7BE", fontSize: 13.5, fontWeight: 500, textAlign: "left",
                    transition: "background .15s",
                  }}>
                  <Icon size={17} strokeWidth={2} />
                  {n.label}
                </button>
              );
            })}
          </nav>

          <div style={{ padding: 14, borderTop: "1px solid #232228" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 6px" }}>
              <div style={{ width: 32, height: 32, borderRadius: "50%", background: RED, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, color: "#fff", flexShrink: 0 }}>
                {(session.user.email || "?").slice(0,2).toUpperCase()}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: "#F5F4F0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{session.user.email}</div>
                <div style={{ fontSize: 10.5, color: GOLD }}>Instructor / Administrador</div>
              </div>
            </div>
            <button onClick={logout} style={{
              marginTop: 8, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
              padding: "8px", borderRadius: 8, background: "transparent", border: "1px solid #2A2A30", color: "#B8B7BE", fontSize: 12.5,
            }}>
              <LogOut size={14} /> Cerrar sesión
            </button>
          </div>
        </aside>

        {/* Main */}
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
          {/* Topbar */}
          <header style={{
            position: "sticky", top: 0, zIndex: 10, background: theme.surface, borderBottom: `1px solid ${theme.border}`,
            padding: "14px 24px", display: "flex", alignItems: "center", gap: 16,
          }}>
            <button onClick={() => setNavOpen(v => !v)} style={{ background: "transparent", border: "none", color: theme.text, padding: 4 }}>
              <Menu size={20} />
            </button>
            <div style={{ position: "relative", flex: 1, maxWidth: 420 }}>
              <Search size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: theme.sub }} />
              <input
                value={athleteSearch}
                onChange={e => {
                  setAthleteSearch(e.target.value);
                  if (e.target.value && tab !== "athletes") setTab("athletes");
                }}
                placeholder="Buscar atletas por nombre o documento..."
                style={{
                  width: "100%", padding: "9px 12px 9px 34px", borderRadius: 8, border: `1px solid ${theme.border}`,
                  background: theme.surface2, color: theme.text, fontSize: 13, outline: "none",
                }} />
            </div>
            <div style={{ flex: 1 }} />
            <button onClick={() => setDark(d => !d)} style={{
              width: 34, height: 34, borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.surface2,
              color: theme.text, display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </header>

          <main style={{ padding: 24, flex: 1 }}>
            {loadError && (
              <div style={{ marginBottom: 16, padding: "12px 16px", borderRadius: 10, background: "#C81E3A22", border: "1px solid #C81E3A55", color: "#C81E3A", fontSize: 12.5 }}>
                No se pudo conectar con la base de datos: {loadError}. Revisa tu archivo .env con las llaves de Supabase.
              </div>
            )}
            {loading && (
              <div style={{ marginBottom: 16, fontSize: 12.5, color: theme.sub }}>Cargando datos…</div>
            )}
            {tab === "dashboard" && <Dashboard theme={theme} RED={RED} GOLD={GOLD} athletes={athletes} attendance={attendance} payments={payments} />}
            {tab === "athletes" && <AthletesModule theme={theme} RED={RED} GOLD={GOLD} athletes={athletes} setAthletes={setAthletes} query={athleteSearch} setQuery={setAthleteSearch} />}
            {tab === "attendance" && <AttendanceModule theme={theme} RED={RED} GOLD={GOLD} athletes={athletes} attendance={attendance} setAttendance={setAttendance} />}
            {tab === "schedules" && <SchedulesModule theme={theme} RED={RED} GOLD={GOLD} schedules={schedules} setSchedules={setSchedules} />}
            {tab === "payments" && <PaymentsModule theme={theme} RED={RED} GOLD={GOLD} athletes={athletes} payments={payments} setPayments={setPayments} />}
            {tab === "config" && <ConfigModule theme={theme} RED={RED} GOLD={GOLD} onSaveList={saveConfigList} />}
          </main>
        </div>
      </div>
    </ConfigContext.Provider>
  );
}

/* ---------------------------------------------------------
   LOGIN (Supabase Auth real)
--------------------------------------------------------- */
function LoginScreen({ theme, RED, GOLD, GOLDSOFT, fontImport }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetMsg, setResetMsg] = useState("");

  async function handleLogin(e) {
    e.preventDefault();
    if (!email || !password) return;
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) setError("Usuario o contraseña incorrectos.");
  }

  async function handleReset() {
    if (!email) { setError("Escribe tu correo arriba y luego presiona 'Recupérala aquí'."); return; }
    setResetMsg("");
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    setResetMsg(error ? "No se pudo enviar el correo de recuperación." : "Te enviamos un correo para restablecer tu contraseña.");
  }

  return (
    <div style={{
      minHeight: "100vh", background: "#0B0B0D", display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "'Inter', sans-serif", padding: 20, position: "relative", overflow: "hidden",
    }}>
      <style>{fontImport}{`
        .login-card { animation: rise .5s ease both; }
        @keyframes rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        input { font-family: 'Inter', sans-serif; }
      `}</style>
      <div style={{
        position: "absolute", inset: 0,
        background: "radial-gradient(circle at 20% 20%, rgba(200,30,58,0.12), transparent 40%), radial-gradient(circle at 80% 80%, rgba(201,162,39,0.10), transparent 40%)",
      }} />
      <form onSubmit={handleLogin} className="login-card" style={{
        width: "100%", maxWidth: 380, background: "#16161A", border: "1px solid #232228", borderRadius: 16,
        padding: "36px 32px", position: "relative", zIndex: 1, boxShadow: "0 30px 60px rgba(0,0,0,0.5)",
      }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: 26 }}>
          <div style={{
            width: 84, height: 84, borderRadius: "50%", overflow: "hidden", marginBottom: 14,
            boxShadow: `0 0 0 3px #16161A, 0 0 0 4px ${GOLD}55`, background: "#000",
          }}>
            <img src="/logo.jpg" alt="Dojo Team Ramirez" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
          <div style={{ fontFamily: "'Oswald', sans-serif", fontWeight: 700, fontSize: 22, color: "#F5F4F0", letterSpacing: 1 }}>DOJO TEAM RAMIREZ</div>
          <div style={{ fontSize: 11, color: GOLD, letterSpacing: 2, textTransform: "uppercase", marginTop: 3 }}>Disciplina · Respeto · Fuerza</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 14 }}>
          <input value={email} onChange={e=>setEmail(e.target.value)} type="email" autoComplete="username" placeholder="Correo" style={{
            padding: "11px 14px", borderRadius: 9, border: "1px solid #2A2A30", background: "#1E1E23", color: "#F5F4F0", fontSize: 13.5, outline: "none",
          }} />
          <input value={password} onChange={e=>setPassword(e.target.value)} type="password" autoComplete="current-password" placeholder="Contraseña" style={{
            padding: "11px 14px", borderRadius: 9, border: "1px solid #2A2A30", background: "#1E1E23", color: "#F5F4F0", fontSize: 13.5, outline: "none",
          }} />
        </div>

        {error && <div style={{ marginBottom: 14, fontSize: 12, color: RED }}>{error}</div>}
        {resetMsg && <div style={{ marginBottom: 14, fontSize: 12, color: GOLD }}>{resetMsg}</div>}

        <button type="submit" disabled={loading} style={{
          width: "100%", padding: "12px", borderRadius: 9, border: "none",
          background: `linear-gradient(135deg, ${RED}, #8F0F26)`, color: "#fff", fontWeight: 600, fontSize: 13.5,
          display: "flex", alignItems: "center", justifyContent: "center", gap: 8, boxShadow: "0 8px 20px rgba(200,30,58,0.3)",
          opacity: loading ? 0.7 : 1,
        }}>
          <ShieldCheck size={16} /> {loading ? "Ingresando…" : "Ingresar"}
        </button>

        <div style={{ textAlign: "center", marginTop: 16, fontSize: 11.5, color: "#6B6A70" }}>
          ¿Olvidaste tu contraseña? <span onClick={handleReset} style={{ color: GOLD, cursor: "pointer" }}>Recupérala aquí</span>
        </div>
      </form>
    </div>
  );
}

/* ---------------------------------------------------------
   SHARED UI BITS
--------------------------------------------------------- */
function Card({ theme, children, style }) {
  return <div style={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 14, padding: 18, ...style }}>{children}</div>;
}
function SectionTitle({ theme, GOLD, children, right }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
      <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 20, fontWeight: 600, letterSpacing: 0.3, margin: 0, color: theme.text }}>
        {children}
      </h2>
      {right}
    </div>
  );
}
function BeltChip({ belt }) {
  const { belts } = useContext(ConfigContext);
  const b = belts.find(x => x.name === belt) || belts[0] || { color: "#F5F4F0", text: "#17161A" };
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 9px", borderRadius: 20,
      background: b.color, color: b.text, fontSize: 11, fontWeight: 600, border: b.name==="Blanco" ? "1px solid #ddd" : "none",
    }}>
      {belt}
    </span>
  );
}
function StatusPill({ status }) {
  const good = status === "Activo" || status === "Pagado" || status === "Presente";
  const warn = status === "Pendiente" || status === "Tardanza";
  const bad = status === "Inactivo" || status === "Atrasado" || status === "Ausente";
  const color = good ? "#3E9450" : warn ? "#E7C63C" : bad ? "#C81E3A" : "#2E6DB4";
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 9px", borderRadius: 20,
      background: `${color}22`, color, fontSize: 11.5, fontWeight: 600,
    }}>
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: color }} /> {status}
    </span>
  );
}

/* ---------------------------------------------------------
   DASHBOARD
--------------------------------------------------------- */
function Dashboard({ theme, RED, GOLD, athletes, attendance, payments }) {
  const { belts } = useContext(ConfigContext);
  const active = athletes.filter(a => a.status === "Activo").length;
  const inactive = athletes.length - active;
  const today = todayISO();
  const attToday = attendance.filter(a => a.date === today).length;

  const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
  const attWeek = attendance.filter(a => new Date(a.date) >= weekAgo).length;
  const monthAgo = new Date(); monthAgo.setDate(monthAgo.getDate() - 30);
  const attMonth = attendance.filter(a => new Date(a.date) >= monthAgo).length;

  const pendingPayments = payments.filter(p => p.status !== "Pagado").length;
  const monthIncome = payments.filter(p => p.status === "Pagado").reduce((s, p) => s + p.amount, 0);

  const birthdays = athletes
    .filter(a => a.birthDate)
    .map(a => {
      const d = new Date(a.birthDate);
      const next = new Date(); next.setMonth(d.getMonth()); next.setDate(d.getDate());
      if (next < new Date()) next.setFullYear(next.getFullYear() + 1);
      return { ...a, daysTo: Math.ceil((next - new Date()) / 86400000) };
    })
    .sort((a,b) => a.daysTo - b.daysTo)
    .slice(0, 5);

  const attByDay = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0,10);
      const count = attendance.filter(a => a.date === iso && a.status === "Presente").length;
      days.push({ day: d.toLocaleDateString("es-ES", { weekday: "short" }), value: count });
    }
    return days;
  }, [attendance]);

  const incomeByMonth = useMemo(() => {
    return [
      { m: "Ene", v: 0 }, { m: "Feb", v: 0 }, { m: "Mar", v: 0 },
      { m: "Abr", v: 0 }, { m: "May", v: 0 }, { m: "Jun", v: monthIncome },
    ];
  }, [monthIncome]);

  const beltDist = useMemo(() => {
    const counts = {};
    athletes.forEach(a => { counts[a.belt] = (counts[a.belt] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name, value, color: (belts.find(b=>b.name===name)||{}).color || "#8888" }));
  }, [athletes, belts]);

  const stats = [
    { label: "Atletas registrados", value: athletes.length, icon: Users, color: "#2E6DB4" },
    { label: "Atletas activos", value: active, icon: CheckCircle2, color: "#3E9450" },
    { label: "Atletas inactivos", value: inactive, icon: XCircle, color: "#C81E3A" },
    { label: "Asistencias hoy", value: attToday, icon: CalendarCheck2, color: GOLD },
    { label: "Asistencias semana", value: attWeek, icon: TrendingUp, color: "#2E6DB4" },
    { label: "Asistencias mes", value: attMonth, icon: TrendingUp, color: "#3E9450" },
    { label: "Pagos pendientes", value: pendingPayments, icon: FileWarning, color: "#C81E3A" },
    { label: "Ingresos del mes", value: `$${monthIncome.toLocaleString()}`, icon: Wallet, color: GOLD },
  ];

  return (
    <div>
      <SectionTitle theme={theme} GOLD={GOLD}>Panel general</SectionTitle>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12, marginBottom: 20 }}>
        {stats.map((s, i) => (
          <Card theme={theme} key={i} style={{ padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <div style={{ width: 34, height: 34, borderRadius: 9, background: `${s.color}22`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <s.icon size={16} color={s.color} />
              </div>
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, fontFamily: "'Oswald', sans-serif", color: theme.text }}>{s.value}</div>
            <div style={{ fontSize: 11.5, color: theme.sub, marginTop: 2 }}>{s.label}</div>
          </Card>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 14, marginBottom: 14 }}>
        <Card theme={theme}>
          <SectionTitle theme={theme} GOLD={GOLD}><span style={{fontSize:15}}>Asistencia — últimos 7 días</span></SectionTitle>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={attByDay}>
              <CartesianGrid strokeDasharray="3 3" stroke={theme.border} vertical={false} />
              <XAxis dataKey="day" stroke={theme.sub} fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke={theme.sub} fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: theme.surface2, border: `1px solid ${theme.border}`, borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="value" fill={RED} radius={[5,5,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card theme={theme}>
          <SectionTitle theme={theme} GOLD={GOLD}><span style={{fontSize:15}}>Cumpleaños próximos</span></SectionTitle>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {birthdays.map(b => (
              <div key={b.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 30, height: 30, borderRadius: "50%", background: b.photoColor, flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: theme.text, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{b.name}</div>
                  <div style={{ fontSize: 11, color: theme.sub }}>en {b.daysTo} día{b.daysTo===1?"":"s"}</div>
                </div>
                <Cake size={15} color={GOLD} />
              </div>
            ))}
            {birthdays.length === 0 && <div style={{ fontSize: 12, color: theme.sub }}>Sin fechas de nacimiento registradas.</div>}
          </div>
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 14 }}>
        <Card theme={theme}>
          <SectionTitle theme={theme} GOLD={GOLD}><span style={{fontSize:15}}>Ingresos mensuales</span></SectionTitle>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={incomeByMonth}>
              <CartesianGrid strokeDasharray="3 3" stroke={theme.border} vertical={false} />
              <XAxis dataKey="m" stroke={theme.sub} fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke={theme.sub} fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: theme.surface2, border: `1px solid ${theme.border}`, borderRadius: 8, fontSize: 12 }} />
              <Line type="monotone" dataKey="v" stroke={GOLD} strokeWidth={2.5} dot={{ r: 3, fill: GOLD }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card theme={theme}>
          <SectionTitle theme={theme} GOLD={GOLD}><span style={{fontSize:15}}>Distribución de cinturones</span></SectionTitle>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={beltDist} dataKey="value" nameKey="name" innerRadius={45} outerRadius={72} paddingAngle={2}>
                {beltDist.map((e, i) => <Cell key={i} fill={e.color} stroke={theme.surface} strokeWidth={2} />)}
              </Pie>
              <Tooltip contentStyle={{ background: theme.surface2, border: `1px solid ${theme.border}`, borderRadius: 8, fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   ATHLETES MODULE
--------------------------------------------------------- */
function makeEmptyAthlete(config) {
  return {
    name: "", docId: "", birthDate: "", sex: "Masculino", weight: "", height: "",
    belt: config.belts[0]?.name || "", category: config.categories[0] || "", joinDate: todayISO(),
    instructor: config.instructors[0] || "",
    phone: "", email: "", address: "", parentName: "", parentPhone: "",
    medicalNotes: "", allergies: "", status: "Activo", photoColor: "#C81E3A",
  };
}

function AthletesModule({ theme, RED, GOLD, athletes, setAthletes, query, setQuery }) {
  const config = useContext(ConfigContext);
  const [beltFilter, setBeltFilter] = useState("Todos");
  const [catFilter, setCatFilter] = useState("Todos");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [modal, setModal] = useState(null); // { mode: 'new'|'edit', data }
  const [confirmDelete, setConfirmDelete] = useState(null);

  const filtered = athletes.filter(a => {
    if (query && !a.name.toLowerCase().includes(query.toLowerCase()) && !a.docId.toLowerCase().includes(query.toLowerCase())) return false;
    if (beltFilter !== "Todos" && a.belt !== beltFilter) return false;
    if (catFilter !== "Todos" && a.category !== catFilter) return false;
    if (statusFilter !== "Todos" && a.status !== statusFilter) return false;
    return true;
  });

  async function saveAthlete(data) {
    if (data.id) {
      let prev;
      setAthletes(cur => { prev = cur; return cur.map(a => a.id === data.id ? data : a); });
      setModal(null);
      const { error } = await supabase.from("athletes").update(athleteToDb(data)).eq("id", data.id);
      if (error) { alert("No se pudo guardar el atleta: " + error.message); setAthletes(prev); }
    } else {
      const { id, ...rest } = data;
      const { data: inserted, error } = await supabase.from("athletes").insert(athleteToDb(rest)).select().single();
      setModal(null);
      if (error) { alert("No se pudo crear el atleta: " + error.message); return; }
      setAthletes(prev => [dbToAthlete(inserted), ...prev]);
    }
  }
  async function deleteAthlete(id) {
    let prev;
    setAthletes(cur => { prev = cur; return cur.filter(a => a.id !== id); });
    setConfirmDelete(null);
    const { error } = await supabase.from("athletes").delete().eq("id", id);
    if (error) { alert("No se pudo eliminar el atleta: " + error.message); setAthletes(prev); }
  }

  return (
    <div>
      <SectionTitle theme={theme} GOLD={GOLD}
        right={
          <button onClick={() => setModal({ mode: "new", data: makeEmptyAthlete(config) })} style={{
            display: "flex", alignItems: "center", gap: 7, padding: "9px 16px", borderRadius: 9, border: "none",
            background: `linear-gradient(135deg, ${RED}, #8F0F26)`, color: "#fff", fontWeight: 600, fontSize: 13,
          }}><Plus size={15} /> Nuevo atleta</button>
        }>
        Atletas <span style={{ color: theme.sub, fontWeight: 400, fontSize: 14 }}>({filtered.length})</span>
      </SectionTitle>

      <Card theme={theme} style={{ marginBottom: 16, padding: 14 }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <div style={{ position: "relative", flex: "1 1 220px" }}>
            <Search size={14} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: theme.sub }} />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar por nombre o ID..." style={{
              width: "100%", padding: "8px 10px 8px 30px", borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.surface2, color: theme.text, fontSize: 12.5, outline: "none",
            }} />
          </div>
          <select value={beltFilter} onChange={e => setBeltFilter(e.target.value)} style={selStyle(theme)}>
            <option>Todos</option>{config.belts.map(b => <option key={b.name}>{b.name}</option>)}
          </select>
          <select value={catFilter} onChange={e => setCatFilter(e.target.value)} style={selStyle(theme)}>
            <option>Todos</option>{config.categories.map(c => <option key={c}>{c}</option>)}
          </select>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={selStyle(theme)}>
            <option>Todos</option><option>Activo</option><option>Inactivo</option>
          </select>
        </div>
      </Card>

      <Card theme={theme} style={{ padding: 0, overflow: "auto" }}>
        <table>
          <thead>
            <tr style={{ borderBottom: `1px solid ${theme.border}` }}>
              {["Atleta","Edad","Cinturón","Categoría","Instructor","Estado",""].map(h => (
                <th key={h} style={{ textAlign: "left", padding: "12px 14px", fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5, color: theme.sub }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(a => (
              <tr key={a.id} style={{ borderBottom: `1px solid ${theme.border}` }}>
                <td style={{ padding: "10px 14px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ width: 32, height: 32, borderRadius: "50%", background: a.photoColor, flexShrink: 0, display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:11, fontWeight:700 }}>
                      {a.name.split(" ").map(w=>w[0]).slice(0,2).join("")}
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: theme.text }}>{a.name}</div>
                      <div style={{ fontSize: 11, color: theme.sub }}>{a.docId}</div>
                    </div>
                  </div>
                </td>
                <td style={{ padding: "10px 14px", fontSize: 12.5, color: theme.text }}>{calcAge(a.birthDate)}</td>
                <td style={{ padding: "10px 14px" }}><BeltChip belt={a.belt} /></td>
                <td style={{ padding: "10px 14px", fontSize: 12.5, color: theme.text }}>{a.category}</td>
                <td style={{ padding: "10px 14px", fontSize: 12.5, color: theme.sub }}>{a.instructor}</td>
                <td style={{ padding: "10px 14px" }}><StatusPill status={a.status} /></td>
                <td style={{ padding: "10px 14px" }}>
                  <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                    <button onClick={() => setModal({ mode: "edit", data: { ...a } })} style={iconBtn(theme)}><Pencil size={14} /></button>
                    <button onClick={() => setConfirmDelete(a)} style={iconBtn(theme, RED)}><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={7} style={{ padding: 30, textAlign: "center", color: theme.sub, fontSize: 13 }}>No se encontraron atletas con esos filtros.</td></tr>
            )}
          </tbody>
        </table>
      </Card>

      {modal && (
        <AthleteModal theme={theme} RED={RED} GOLD={GOLD} mode={modal.mode} data={modal.data}
          onClose={() => setModal(null)} onSave={saveAthlete} />
      )}
      {confirmDelete && (
        <ConfirmModal theme={theme} RED={RED}
          title="Eliminar atleta"
          message={`¿Seguro que deseas eliminar a ${confirmDelete.name}? Esta acción no se puede deshacer.`}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => deleteAthlete(confirmDelete.id)} />
      )}
    </div>
  );
}

function selStyle(theme) {
  return { padding: "8px 10px", borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.surface2, color: theme.text, fontSize: 12.5, outline: "none" };
}
function iconBtn(theme, color) {
  return { width: 30, height: 30, borderRadius: 7, border: `1px solid ${theme.border}`, background: theme.surface2, color: color || theme.text, display: "flex", alignItems: "center", justifyContent: "center" };
}

function AthleteModal({ theme, RED, GOLD, mode, data, onClose, onSave }) {
  const config = useContext(ConfigContext);
  const [form, setForm] = useState(data);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const field = (label, key, type="text", opts) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <label style={{ fontSize: 11, color: theme.sub, fontWeight: 600 }}>{label}</label>
      {opts ? (
        <select value={form[key]} onChange={e => set(key, e.target.value)} style={selStyle(theme)}>
          {opts.map(o => <option key={o}>{o}</option>)}
        </select>
      ) : (
        <input type={type} value={form[key]} onChange={e => set(key, e.target.value)} style={selStyle(theme)} />
      )}
    </div>
  );

  return (
    <ModalShell theme={theme} onClose={onClose} title={mode === "new" ? "Registrar atleta" : "Editar atleta"} wide>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12 }}>
        {field("Nombre completo", "name")}
        {field("Número de identificación", "docId")}
        {field("Fecha de nacimiento", "birthDate", "date")}
        {field("Sexo", "sex", null, ["Masculino","Femenino"])}
        {field("Peso (kg)", "weight", "number")}
        {field("Estatura (cm)", "height", "number")}
        {field("Cinturón", "belt", null, config.belts.map(b=>b.name))}
        {field("Categoría", "category", null, config.categories)}
        {field("Fecha de ingreso", "joinDate", "date")}
        {field("Instructor asignado", "instructor", null, config.instructors)}
        {field("Teléfono", "phone")}
        {field("Correo", "email", "email")}
        {field("Dirección", "address")}
        {field("Estado", "status", null, ["Activo","Inactivo"])}
        {field("Nombre del acudiente", "parentName")}
        {field("Teléfono del acudiente", "parentPhone")}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
        {field("Observaciones médicas", "medicalNotes")}
        {field("Alergias", "allergies")}
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 22 }}>
        <button onClick={onClose} style={{ padding: "9px 16px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "transparent", color: theme.text, fontSize: 13 }}>Cancelar</button>
        <button onClick={() => onSave(form)} style={{ padding: "9px 18px", borderRadius: 8, border: "none", background: `linear-gradient(135deg, ${RED}, #8F0F26)`, color: "#fff", fontWeight: 600, fontSize: 13 }}>
          Guardar atleta
        </button>
      </div>
    </ModalShell>
  );
}

function ModalShell({ theme, onClose, title, children, wide }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 50 }}>
      <div style={{ width: "100%", maxWidth: wide ? 640 : 420, maxHeight: "88vh", overflow: "auto", background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 14, padding: 24 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
          <h3 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 18, fontWeight: 600, margin: 0, color: theme.text }}>{title}</h3>
          <button onClick={onClose} style={{ background: "transparent", border: "none", color: theme.sub }}><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ConfirmModal({ theme, RED, title, message, onCancel, onConfirm }) {
  return (
    <ModalShell theme={theme} onClose={onCancel} title={title}>
      <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
        <AlertTriangle size={20} color={RED} style={{ flexShrink: 0 }} />
        <p style={{ fontSize: 13, color: theme.sub, margin: 0, lineHeight: 1.5 }}>{message}</p>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
        <button onClick={onCancel} style={{ padding: "9px 16px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "transparent", color: theme.text, fontSize: 13 }}>Cancelar</button>
        <button onClick={onConfirm} style={{ padding: "9px 18px", borderRadius: 8, border: "none", background: RED, color: "#fff", fontWeight: 600, fontSize: 13 }}>Eliminar</button>
      </div>
    </ModalShell>
  );
}

/* ---------------------------------------------------------
   ATTENDANCE MODULE
--------------------------------------------------------- */
function AttendanceModule({ theme, RED, GOLD, athletes, attendance, setAttendance }) {
  const { classTypes } = useContext(ConfigContext);
  const [mode, setMode] = useState("mark"); // mark | history
  const [date, setDate] = useState(todayISO());
  const [cls, setCls] = useState(classTypes[0] || "");
  const [marks, setMarks] = useState({});
  const [filterAthlete, setFilterAthlete] = useState("Todos");

  function toggleMark(athleteId, status) {
    setMarks(m => ({ ...m, [athleteId]: status }));
  }
  async function saveAll() {
    const prevMarks = marks;
    const entries = Object.entries(marks).map(([athleteId, status]) => ({
      date, time: new Date().toTimeString().slice(0,5),
      athleteId, instructor: athletes.find(a=>a.id===athleteId)?.instructor || "-",
      class: cls, status,
    }));
    setMarks({});
    const { data: inserted, error } = await supabase.from("attendance").insert(entries.map(attendanceToDb)).select();
    if (error) { alert("No se pudo guardar la asistencia: " + error.message); setMarks(prevMarks); return; }
    setAttendance(prev => [...inserted.map(dbToAttendance), ...prev]);
  }

  const history = attendance
    .filter(r => filterAthlete === "Todos" || r.athleteId === filterAthlete)
    .slice(0, 100);

  return (
    <div>
      <SectionTitle theme={theme} GOLD={GOLD}
        right={
          <div style={{ display: "flex", gap: 6, background: theme.surface2, padding: 4, borderRadius: 9 }}>
            {["mark","history"].map(m => (
              <button key={m} onClick={() => setMode(m)} style={{
                padding: "7px 14px", borderRadius: 6, border: "none", fontSize: 12.5, fontWeight: 600,
                background: mode === m ? RED : "transparent", color: mode === m ? "#fff" : theme.sub,
              }}>{m === "mark" ? "Marcar asistencia" : "Historial"}</button>
            ))}
          </div>
        }>
        Asistencia
      </SectionTitle>

      {mode === "mark" ? (
        <>
          <Card theme={theme} style={{ marginBottom: 14, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
            <div>
              <label style={{ fontSize: 11, color: theme.sub, fontWeight: 600, display:"block", marginBottom:5 }}>Fecha</label>
              <input type="date" value={date} onChange={e=>setDate(e.target.value)} style={selStyle(theme)} />
            </div>
            <div>
              <label style={{ fontSize: 11, color: theme.sub, fontWeight: 600, display:"block", marginBottom:5 }}>Clase</label>
              <select value={cls} onChange={e=>setCls(e.target.value)} style={selStyle(theme)}>
                {classTypes.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div style={{ flex: 1 }} />
            <button onClick={saveAll} disabled={Object.keys(marks).length === 0} style={{
              padding: "10px 18px", borderRadius: 9, border: "none",
              background: Object.keys(marks).length ? `linear-gradient(135deg, ${RED}, #8F0F26)` : theme.surface2,
              color: Object.keys(marks).length ? "#fff" : theme.sub, fontWeight: 600, fontSize: 13,
            }}>Guardar asistencia ({Object.keys(marks).length})</button>
          </Card>

          <Card theme={theme} style={{ padding: 0, overflow: "auto" }}>
            <table>
              <thead>
                <tr style={{ borderBottom: `1px solid ${theme.border}` }}>
                  <th style={{ textAlign: "left", padding: "12px 14px", fontSize: 11, textTransform: "uppercase", color: theme.sub }}>Atleta</th>
                  <th style={{ textAlign: "left", padding: "12px 14px", fontSize: 11, textTransform: "uppercase", color: theme.sub }}>Cinturón</th>
                  <th style={{ textAlign: "left", padding: "12px 14px", fontSize: 11, textTransform: "uppercase", color: theme.sub }}>Marcar</th>
                </tr>
              </thead>
              <tbody>
                {athletes.filter(a=>a.status==="Activo").map(a => (
                  <tr key={a.id} style={{ borderBottom: `1px solid ${theme.border}` }}>
                    <td style={{ padding: "9px 14px", fontSize: 12.5, color: theme.text, fontWeight: 600 }}>{a.name}</td>
                    <td style={{ padding: "9px 14px" }}><BeltChip belt={a.belt} /></td>
                    <td style={{ padding: "9px 14px" }}>
                      <div style={{ display: "flex", gap: 5 }}>
                        {["Presente","Ausente","Tardanza","Justificado"].map(s => (
                          <button key={s} onClick={() => toggleMark(a.id, s)} style={{
                            padding: "5px 10px", borderRadius: 6, border: `1px solid ${marks[a.id]===s ? STATUS_COLORS[s] : theme.border}`,
                            background: marks[a.id]===s ? `${STATUS_COLORS[s]}22` : "transparent",
                            color: marks[a.id]===s ? STATUS_COLORS[s] : theme.sub, fontSize: 11, fontWeight: 600,
                          }}>{s}</button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      ) : (
        <>
          <Card theme={theme} style={{ marginBottom: 14 }}>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <Filter size={14} color={theme.sub} />
              <select value={filterAthlete} onChange={e=>setFilterAthlete(e.target.value)} style={selStyle(theme)}>
                <option value="Todos">Todos los atletas</option>
                {athletes.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
              <div style={{ flex: 1 }} />
              <span style={{ fontSize: 12, color: theme.sub }}>{history.length} registros</span>
            </div>
          </Card>
          <Card theme={theme} style={{ padding: 0, overflow: "auto" }}>
            <table>
              <thead>
                <tr style={{ borderBottom: `1px solid ${theme.border}` }}>
                  {["Fecha","Hora","Atleta","Clase","Instructor","Estado"].map(h=>(
                    <th key={h} style={{ textAlign: "left", padding: "12px 14px", fontSize: 11, textTransform: "uppercase", color: theme.sub }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map(r => (
                  <tr key={r.id} style={{ borderBottom: `1px solid ${theme.border}` }}>
                    <td style={{ padding: "9px 14px", fontSize: 12.5, color: theme.text }}>{fmtDate(r.date)}</td>
                    <td style={{ padding: "9px 14px", fontSize: 12.5, color: theme.sub }}>{r.time}</td>
                    <td style={{ padding: "9px 14px", fontSize: 12.5, color: theme.text, fontWeight: 600 }}>{athletes.find(a=>a.id===r.athleteId)?.name || "-"}</td>
                    <td style={{ padding: "9px 14px", fontSize: 12.5, color: theme.sub }}>{r.class}</td>
                    <td style={{ padding: "9px 14px", fontSize: 12.5, color: theme.sub }}>{r.instructor}</td>
                    <td style={{ padding: "9px 14px" }}><StatusPill status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}

/* ---------------------------------------------------------
   SCHEDULES MODULE
--------------------------------------------------------- */
function makeEmptySchedule(config) {
  return {
    groupName: "", instructor: config.instructors[0] || "", day: "Lunes", startTime: "17:00", endTime: "18:00",
    category: config.categories[0] || "", level: config.levels[0] || "", maxCapacity: 15, room: "Tatami 1",
  };
}

function SchedulesModule({ theme, RED, GOLD, schedules, setSchedules }) {
  const config = useContext(ConfigContext);
  const [modal, setModal] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  async function save(data) {
    if (data.id) {
      let prev;
      setSchedules(cur => { prev = cur; return cur.map(s => s.id === data.id ? data : s); });
      setModal(null);
      const { error } = await supabase.from("schedules").update(scheduleToDb(data)).eq("id", data.id);
      if (error) { alert("No se pudo guardar el horario: " + error.message); setSchedules(prev); }
    } else {
      const { id, ...rest } = data;
      const { data: inserted, error } = await supabase.from("schedules").insert(scheduleToDb(rest)).select().single();
      setModal(null);
      if (error) { alert("No se pudo crear el horario: " + error.message); return; }
      setSchedules(prev => [dbToSchedule(inserted), ...prev]);
    }
  }
  async function remove(id) {
    let prev;
    setSchedules(cur => { prev = cur; return cur.filter(s => s.id !== id); });
    setConfirmDelete(null);
    const { error } = await supabase.from("schedules").delete().eq("id", id);
    if (error) { alert("No se pudo eliminar el horario: " + error.message); setSchedules(prev); }
  }

  const days = ["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado"];

  return (
    <div>
      <SectionTitle theme={theme} GOLD={GOLD}
        right={
          <button onClick={() => setModal({ data: makeEmptySchedule(config) })} style={{
            display: "flex", alignItems: "center", gap: 7, padding: "9px 16px", borderRadius: 9, border: "none",
            background: `linear-gradient(135deg, ${RED}, #8F0F26)`, color: "#fff", fontWeight: 600, fontSize: 13,
          }}><Plus size={15} /> Nuevo horario</button>
        }>
        Horarios
      </SectionTitle>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 14 }}>
        {days.map(day => {
          const items = schedules.filter(s => s.day === day);
          if (!items.length) return null;
          return (
            <Card theme={theme} key={day}>
              <div style={{ fontFamily: "'Oswald', sans-serif", fontWeight: 600, fontSize: 14, color: GOLD, marginBottom: 12, letterSpacing: 0.5, textTransform: "uppercase" }}>{day}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {items.map(s => (
                  <div key={s.id} className="belt-stripe" style={{ background: theme.surface2, borderRadius: 8, padding: "10px 12px 10px 15px", position: "relative" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: theme.text }}>{s.groupName}</div>
                        <div style={{ fontSize: 11, color: theme.sub, marginTop: 2 }}>{s.instructor}</div>
                      </div>
                      <div style={{ display: "flex", gap: 4 }}>
                        <button onClick={() => setModal({ data: { ...s } })} style={iconBtn(theme)}><Pencil size={12} /></button>
                        <button onClick={() => setConfirmDelete(s)} style={iconBtn(theme, RED)}><Trash2 size={12} /></button>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                      <MiniTag theme={theme}>{s.startTime}–{s.endTime}</MiniTag>
                      <MiniTag theme={theme}>{s.category}</MiniTag>
                      <MiniTag theme={theme}>{s.level}</MiniTag>
                      <MiniTag theme={theme}>{s.room}</MiniTag>
                      <MiniTag theme={theme}>{s.maxCapacity} cupos</MiniTag>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
        {schedules.length === 0 && (
          <Card theme={theme} style={{ gridColumn: "1 / -1", textAlign: "center", color: theme.sub, fontSize: 13 }}>
            Aún no hay horarios registrados.
          </Card>
        )}
      </div>

      {modal && (
        <ModalShell theme={theme} onClose={() => setModal(null)} title={modal.data.id ? "Editar horario" : "Nuevo horario"}>
          <ScheduleForm theme={theme} RED={RED} data={modal.data} onSave={save} onClose={() => setModal(null)} />
        </ModalShell>
      )}
      {confirmDelete && (
        <ConfirmModal theme={theme} RED={RED} title="Eliminar horario"
          message={`¿Eliminar el horario de ${confirmDelete.groupName}?`}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => remove(confirmDelete.id)} />
      )}
    </div>
  );
}

function MiniTag({ theme, children }) {
  return <span style={{ fontSize: 10.5, padding: "3px 8px", borderRadius: 12, background: theme.bg, color: theme.sub, border: `1px solid ${theme.border}` }}>{children}</span>;
}

function ScheduleForm({ theme, RED, data, onSave, onClose }) {
  const config = useContext(ConfigContext);
  const [form, setForm] = useState(data);
  const set = (k,v) => setForm(f => ({ ...f, [k]: v }));
  const days = ["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado"];
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <LField theme={theme} label="Nombre del grupo"><input value={form.groupName} onChange={e=>set("groupName", e.target.value)} style={selStyle(theme)} /></LField>
        <LField theme={theme} label="Instructor"><select value={form.instructor} onChange={e=>set("instructor", e.target.value)} style={selStyle(theme)}>{config.instructors.map(i=><option key={i}>{i}</option>)}</select></LField>
        <LField theme={theme} label="Día"><select value={form.day} onChange={e=>set("day", e.target.value)} style={selStyle(theme)}>{days.map(d=><option key={d}>{d}</option>)}</select></LField>
        <LField theme={theme} label="Categoría"><select value={form.category} onChange={e=>set("category", e.target.value)} style={selStyle(theme)}>{config.categories.map(c=><option key={c}>{c}</option>)}</select></LField>
        <LField theme={theme} label="Hora inicio"><input type="time" value={form.startTime} onChange={e=>set("startTime", e.target.value)} style={selStyle(theme)} /></LField>
        <LField theme={theme} label="Hora final"><input type="time" value={form.endTime} onChange={e=>set("endTime", e.target.value)} style={selStyle(theme)} /></LField>
        <LField theme={theme} label="Nivel"><select value={form.level} onChange={e=>set("level", e.target.value)} style={selStyle(theme)}>{config.levels.map(l=><option key={l}>{l}</option>)}</select></LField>
        <LField theme={theme} label="Cupos máximos"><input type="number" value={form.maxCapacity} onChange={e=>set("maxCapacity", e.target.value)} style={selStyle(theme)} /></LField>
        <LField theme={theme} label="Salón"><input value={form.room} onChange={e=>set("room", e.target.value)} style={selStyle(theme)} /></LField>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
        <button onClick={onClose} style={{ padding: "9px 16px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "transparent", color: theme.text, fontSize: 13 }}>Cancelar</button>
        <button onClick={() => onSave(form)} style={{ padding: "9px 18px", borderRadius: 8, border: "none", background: `linear-gradient(135deg, ${RED}, #8F0F26)`, color: "#fff", fontWeight: 600, fontSize: 13 }}>Guardar</button>
      </div>
    </div>
  );
}
function LField({ theme, label, children }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 5 }}><label style={{ fontSize: 11, color: theme.sub, fontWeight: 600 }}>{label}</label>{children}</div>;
}

/* ---------------------------------------------------------
   PAYMENTS MODULE
--------------------------------------------------------- */
function PaymentsModule({ theme, RED, GOLD, athletes, payments, setPayments }) {
  const config = useContext(ConfigContext);
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [modal, setModal] = useState(null);

  const withAthlete = payments.map(p => ({ ...p, athlete: athletes.find(a=>a.id===p.athleteId) })).filter(p=>p.athlete);
  const filtered = withAthlete.filter(p => statusFilter === "Todos" || p.status === statusFilter);

  const totalPaid = withAthlete.filter(p=>p.status==="Pagado").reduce((s,p)=>s+p.amount,0);
  const totalPending = withAthlete.filter(p=>p.status!=="Pagado").reduce((s,p)=>s+p.amount,0);
  const dueSoon = withAthlete.filter(p => p.status !== "Pagado" && daysUntil(p.dueDate) <= 5 && daysUntil(p.dueDate) >= 0);

  function markPaid(id) {
    let prev;
    setPayments(cur => { prev = cur; return cur.map(p => p.id === id ? { ...p, status: "Pagado", paymentDate: todayISO() } : p); });
    supabase.from("payments").update({ status: "Pagado", payment_date: todayISO() }).eq("id", id)
      .then(({ error }) => { if (error) { alert("No se pudo actualizar el pago: " + error.message); setPayments(prev); } });
  }

  async function createPayment(data) {
    const { data: inserted, error } = await supabase.from("payments").insert(paymentToDb(data)).select().single();
    setModal(null);
    if (error) { alert("No se pudo crear el pago: " + error.message); return; }
    setPayments(prev => [dbToPayment(inserted), ...prev]);
  }

  return (
    <div>
      <SectionTitle theme={theme} GOLD={GOLD}
        right={
          <button onClick={() => setModal({ athleteId: athletes[0]?.id || "", concept: config.paymentConcepts[0] || "", amount: "", dueDate: todayISO(), status: "Pendiente" })} style={{
            display: "flex", alignItems: "center", gap: 7, padding: "9px 16px", borderRadius: 9, border: "none",
            background: `linear-gradient(135deg, ${RED}, #8F0F26)`, color: "#fff", fontWeight: 600, fontSize: 13,
          }}><Plus size={15} /> Nuevo pago</button>
        }>
        Pagos y mensualidades
      </SectionTitle>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px,1fr))", gap: 12, marginBottom: 16 }}>
        <Card theme={theme}>
          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6 }}><TrendingUp size={15} color="#3E9450"/><span style={{ fontSize:11, color: theme.sub }}>Cobrado</span></div>
          <div style={{ fontFamily:"'Oswald', sans-serif", fontSize:20, fontWeight:700, color: theme.text }}>${totalPaid.toLocaleString()}</div>
        </Card>
        <Card theme={theme}>
          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6 }}><TrendingDown size={15} color={RED}/><span style={{ fontSize:11, color: theme.sub }}>Pendiente</span></div>
          <div style={{ fontFamily:"'Oswald', sans-serif", fontSize:20, fontWeight:700, color: theme.text }}>${totalPending.toLocaleString()}</div>
        </Card>
        <Card theme={theme}>
          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6 }}><AlertTriangle size={15} color={GOLD}/><span style={{ fontSize:11, color: theme.sub }}>Por vencer (5 días)</span></div>
          <div style={{ fontFamily:"'Oswald', sans-serif", fontSize:20, fontWeight:700, color: theme.text }}>{dueSoon.length}</div>
        </Card>
      </div>

      {dueSoon.length > 0 && (
        <Card theme={theme} style={{ marginBottom: 16, border: `1px solid ${GOLD}55`, background: `${GOLD}0D` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: GOLD, fontWeight: 600 }}>
            <AlertTriangle size={15} /> {dueSoon.length} mensualidad{dueSoon.length===1?"":"es"} vence{dueSoon.length===1?"":"n"} pronto: {dueSoon.slice(0,3).map(d=>d.athlete.name).join(", ")}{dueSoon.length>3?"...":""}
          </div>
        </Card>
      )}

      <Card theme={theme} style={{ marginBottom: 14, display: "flex", gap: 10, alignItems: "center" }}>
        <Filter size={14} color={theme.sub} />
        <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} style={selStyle(theme)}>
          <option>Todos</option><option>Pagado</option><option>Pendiente</option><option>Atrasado</option>
        </select>
      </Card>

      <Card theme={theme} style={{ padding: 0, overflow: "auto" }}>
        <table>
          <thead>
            <tr style={{ borderBottom: `1px solid ${theme.border}` }}>
              {["Atleta","Concepto","Monto","Fecha de pago","Vencimiento","Estado",""].map(h=>(
                <th key={h} style={{ textAlign: "left", padding: "12px 14px", fontSize: 11, textTransform: "uppercase", color: theme.sub }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(p => (
              <tr key={p.id} style={{ borderBottom: `1px solid ${theme.border}` }}>
                <td style={{ padding: "9px 14px", fontSize: 12.5, fontWeight: 600, color: theme.text }}>{p.athlete.name}</td>
                <td style={{ padding: "9px 14px", fontSize: 12.5, color: theme.sub }}>{p.concept}</td>
                <td style={{ padding: "9px 14px", fontSize: 12.5, color: theme.text }}>${p.amount}</td>
                <td style={{ padding: "9px 14px", fontSize: 12.5, color: theme.sub }}>{p.paymentDate ? fmtDate(p.paymentDate) : "—"}</td>
                <td style={{ padding: "9px 14px", fontSize: 12.5, color: theme.sub }}>{fmtDate(p.dueDate)}</td>
                <td style={{ padding: "9px 14px" }}><StatusPill status={p.status} /></td>
                <td style={{ padding: "9px 14px", textAlign: "right" }}>
                  {p.status !== "Pagado" && (
                    <button onClick={() => markPaid(p.id)} style={{ padding: "5px 10px", borderRadius: 6, border: "none", background: "#3E945022", color: "#3E9450", fontSize: 11, fontWeight: 600 }}>Marcar pagado</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {modal && (
        <ModalShell theme={theme} onClose={() => setModal(null)} title="Nuevo pago">
          <PaymentForm theme={theme} RED={RED} athletes={athletes} data={modal} onSave={createPayment} onClose={() => setModal(null)} />
        </ModalShell>
      )}
    </div>
  );
}

function PaymentForm({ theme, RED, athletes, data, onSave, onClose }) {
  const { paymentConcepts } = useContext(ConfigContext);
  const [form, setForm] = useState(data);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <LField theme={theme} label="Atleta">
          <select value={form.athleteId} onChange={e=>set("athleteId", e.target.value)} style={selStyle(theme)}>
            {athletes.length === 0 && <option value="">Registra un atleta primero</option>}
            {athletes.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </LField>
        <LField theme={theme} label="Concepto">
          <select value={form.concept} onChange={e=>set("concept", e.target.value)} style={selStyle(theme)}>
            {paymentConcepts.map(c => <option key={c}>{c}</option>)}
          </select>
        </LField>
        <LField theme={theme} label="Monto"><input type="number" value={form.amount} onChange={e=>set("amount", e.target.value)} style={selStyle(theme)} /></LField>
        <LField theme={theme} label="Fecha de vencimiento"><input type="date" value={form.dueDate} onChange={e=>set("dueDate", e.target.value)} style={selStyle(theme)} /></LField>
        <LField theme={theme} label="Estado">
          <select value={form.status} onChange={e=>set("status", e.target.value)} style={selStyle(theme)}>
            <option>Pendiente</option><option>Pagado</option><option>Atrasado</option>
          </select>
        </LField>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
        <button onClick={onClose} style={{ padding: "9px 16px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "transparent", color: theme.text, fontSize: 13 }}>Cancelar</button>
        <button onClick={() => onSave({ ...form, paymentDate: form.status === "Pagado" ? todayISO() : "" })} disabled={!form.athleteId} style={{ padding: "9px 18px", borderRadius: 8, border: "none", background: `linear-gradient(135deg, ${RED}, #8F0F26)`, color: "#fff", fontWeight: 600, fontSize: 13, opacity: form.athleteId ? 1 : 0.5 }}>
          Guardar pago
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   CONFIGURACIÓN (cinturones, categorías, instructores, niveles,
   tipos de clase, conceptos de pago — todo editable, sin valores
   fijos en el código).
--------------------------------------------------------- */
function ConfigModule({ theme, RED, GOLD, onSaveList }) {
  const config = useContext(ConfigContext);

  return (
    <div>
      <SectionTitle theme={theme} GOLD={GOLD}>Configuración</SectionTitle>
      <p style={{ fontSize: 12.5, color: theme.sub, marginTop: -8, marginBottom: 20, maxWidth: 640 }}>
        Personaliza las listas que usa la app. Los cambios se guardan de inmediato
        y se reflejan en los formularios de atletas, horarios, asistencia y pagos.
      </p>

      <Card theme={theme} style={{ marginBottom: 16 }}>
        <SectionTitle theme={theme} GOLD={GOLD}><span style={{ fontSize: 15 }}>Cinturones</span></SectionTitle>
        <BeltsEditor theme={theme} RED={RED} GOLD={GOLD} belts={config.belts}
          onChange={(next) => onSaveList("belts", next)} />
      </Card>

      {CONFIG_LISTS.map(({ key, label }) => (
        <Card theme={theme} key={key} style={{ marginBottom: 16 }}>
          <SectionTitle theme={theme} GOLD={GOLD}><span style={{ fontSize: 15 }}>{label}</span></SectionTitle>
          <StringListEditor theme={theme} RED={RED} GOLD={GOLD} items={config[key]}
            onChange={(next) => onSaveList(key, next)} />
        </Card>
      ))}
    </div>
  );
}

function StringListEditor({ theme, RED, GOLD, items, onChange }) {
  const [newItem, setNewItem] = useState("");
  const [editingIdx, setEditingIdx] = useState(null);
  const [editingVal, setEditingVal] = useState("");

  function addItem() {
    const v = newItem.trim();
    if (!v || items.includes(v)) return;
    onChange([...items, v]);
    setNewItem("");
  }
  function removeItem(idx) {
    onChange(items.filter((_, i) => i !== idx));
  }
  function commitEdit(idx) {
    const v = editingVal.trim();
    if (v) onChange(items.map((it, i) => i === idx ? v : it));
    setEditingIdx(null);
  }

  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
        {items.map((it, idx) => (
          editingIdx === idx ? (
            <input key={idx} autoFocus value={editingVal}
              onChange={e => setEditingVal(e.target.value)}
              onBlur={() => commitEdit(idx)}
              onKeyDown={e => e.key === "Enter" && commitEdit(idx)}
              style={{ ...selStyle(theme), width: 140 }} />
          ) : (
            <span key={idx} style={{
              display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 6px 6px 12px",
              borderRadius: 20, background: theme.surface2, border: `1px solid ${theme.border}`, fontSize: 12.5, color: theme.text,
            }}>
              <span onClick={() => { setEditingIdx(idx); setEditingVal(it); }} style={{ cursor: "pointer" }} title="Clic para editar">{it}</span>
              <button onClick={() => removeItem(idx)} style={{ background: "transparent", border: "none", color: theme.sub, display: "flex", padding: 2 }}>
                <X size={13} />
              </button>
            </span>
          )
        ))}
        {items.length === 0 && <span style={{ fontSize: 12, color: theme.sub }}>Sin elementos todavía.</span>}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <input value={newItem} onChange={e => setNewItem(e.target.value)}
          onKeyDown={e => e.key === "Enter" && addItem()}
          placeholder="Agregar nuevo..." style={{ ...selStyle(theme), flex: "0 1 220px" }} />
        <button onClick={addItem} style={{
          display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 8, border: "none",
          background: `linear-gradient(135deg, ${RED}, #8F0F26)`, color: "#fff", fontWeight: 600, fontSize: 12.5,
        }}><Plus size={14} /> Agregar</button>
      </div>
    </div>
  );
}

function BeltsEditor({ theme, RED, GOLD, belts, onChange }) {
  function updateBelt(idx, patch) {
    onChange(belts.map((b, i) => i === idx ? { ...b, ...patch } : b));
  }
  function removeBelt(idx) {
    onChange(belts.filter((_, i) => i !== idx));
  }
  function addBelt() {
    onChange([...belts, { name: "Nuevo cinturón", color: "#888888", text: "#FFFFFF" }]);
  }
  function move(idx, dir) {
    const next = [...belts];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    onChange(next);
  }

  return (
    <div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
        {belts.map((b, idx) => (
          <div key={idx} style={{ display: "flex", alignItems: "center", gap: 10, background: theme.surface2, border: `1px solid ${theme.border}`, borderRadius: 10, padding: "8px 10px" }}>
            <span style={{ padding: "3px 10px", borderRadius: 20, background: b.color, color: b.text, fontSize: 11, fontWeight: 600, border: "1px solid rgba(0,0,0,0.15)", minWidth: 90, textAlign: "center" }}>
              {b.name || "—"}
            </span>
            <input value={b.name} onChange={e => updateBelt(idx, { name: e.target.value })}
              placeholder="Nombre" style={{ ...selStyle(theme), flex: 1, minWidth: 100 }} />
            <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10.5, color: theme.sub }}>
              Color
              <input type="color" value={b.color} onChange={e => updateBelt(idx, { color: e.target.value })}
                style={{ width: 30, height: 26, border: `1px solid ${theme.border}`, borderRadius: 6, background: "none", padding: 0 }} />
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10.5, color: theme.sub }}>
              Texto
              <input type="color" value={b.text} onChange={e => updateBelt(idx, { text: e.target.value })}
                style={{ width: 30, height: 26, border: `1px solid ${theme.border}`, borderRadius: 6, background: "none", padding: 0 }} />
            </label>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <button onClick={() => move(idx, -1)} disabled={idx===0} style={{ ...iconBtn(theme), width: 22, height: 16, borderRadius: "6px 6px 0 0", opacity: idx===0?0.3:1 }}>▲</button>
              <button onClick={() => move(idx, 1)} disabled={idx===belts.length-1} style={{ ...iconBtn(theme), width: 22, height: 16, borderRadius: "0 0 6px 6px", opacity: idx===belts.length-1?0.3:1 }}>▼</button>
            </div>
            <button onClick={() => removeBelt(idx)} style={iconBtn(theme, RED)}><Trash2 size={13} /></button>
          </div>
        ))}
        {belts.length === 0 && <span style={{ fontSize: 12, color: theme.sub }}>Sin cinturones todavía.</span>}
      </div>
      <button onClick={addBelt} style={{
        display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 8, border: "none",
        background: `linear-gradient(135deg, ${RED}, #8F0F26)`, color: "#fff", fontWeight: 600, fontSize: 12.5,
      }}><Plus size={14} /> Agregar cinturón</button>
    </div>
  );
}
