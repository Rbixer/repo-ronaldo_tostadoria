import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { api, getStoredUser, getToken, setSession } from './lib/api';
import { Ajustes } from './pages/Ajustes';
import { Analisis } from './pages/Analisis';
import { Calidad } from './pages/Calidad';
import { ClientePerfil } from './pages/ClientePerfil';
import { Clientes } from './pages/Clientes';
import { Costos } from './pages/Costos';
import { Dashboard } from './pages/Dashboard';
import { Empaque } from './pages/Empaque';
import { Formulas } from './pages/Formulas';
import { Ingreso } from './pages/Ingreso';
import { Inventario } from './pages/Inventario';
import { Login } from './pages/Login';
import { Maquila } from './pages/Maquila';
import { Planillas } from './pages/Planillas';
import { Reportes } from './pages/Reportes';
import { TrabajadorPerfil } from './pages/TrabajadorPerfil';
import { Tostado } from './pages/Tostado';
import { Usuarios } from './pages/Usuarios';
import { Ventas } from './pages/Ventas';

export default function App() {
  const [user, setUser] = useState(getStoredUser());
  const [toast, setToast] = useState('');
  const navigate = useNavigate();

  function notify(message) {
    setToast(message);
    window.setTimeout(() => setToast(''), 3200);
  }

  function logout() {
    setSession(null, null);
    setUser(null);
  }

  useEffect(() => {
    const onLogout = () => logout();
    window.addEventListener('creativa:logout', onLogout);
    if (getToken()) {
      api.get('/api/auth/me').then((data) => {
        setUser(data.user);
        setSession(getToken(), data.user);
      }).catch(() => logout());
    }
    return () => window.removeEventListener('creativa:logout', onLogout);
  }, []);

  function login(data) {
    setSession(data.token, data.user);
    setUser(data.user);
    navigate('/');
  }

  if (!user) return <Login user={null} onLogin={login} />;

  return (
    <Layout user={user} onLogout={logout}>
      {toast && <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-card">{toast}</div>}
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/ingreso" element={<Guard user={user} module="ingreso"><Ingreso notify={notify} /></Guard>} />
        <Route path="/formulas" element={<Guard user={user} module="formulas"><Formulas notify={notify} /></Guard>} />
        <Route path="/tostado" element={<Guard user={user} module="tostado"><Tostado notify={notify} /></Guard>} />
        <Route path="/inventario" element={<Guard user={user} module="inventario"><Inventario notify={notify} /></Guard>} />
        <Route path="/maquila" element={<Guard user={user} module="maquila"><Maquila notify={notify} user={user} /></Guard>} />
        <Route path="/calidad" element={<Guard user={user} module="calidad"><Calidad notify={notify} /></Guard>} />
        <Route path="/clientes" element={<Guard user={user} module="clientes"><Clientes notify={notify} /></Guard>} />
        <Route path="/clientes/:id" element={<Guard user={user} module="clientes"><ClientePerfil /></Guard>} />
        <Route path="/empaque" element={<Guard user={user} module="empaque"><Empaque notify={notify} /></Guard>} />
        <Route path="/ventas" element={<Guard user={user} module="ventas"><Ventas notify={notify} /></Guard>} />
        <Route path="/reportes" element={<Guard user={user} module="reportes"><Reportes /></Guard>} />
        <Route path="/analisis" element={<Guard user={user} module="analisis"><Analisis /></Guard>} />
        <Route path="/costos" element={<Guard user={user} module="costos"><Costos notify={notify} /></Guard>} />
        <Route path="/planillas" element={<Guard user={user} module="planillas"><Planillas notify={notify} /></Guard>} />
        <Route path="/planillas/:id" element={<Guard user={user} module="planillas"><TrabajadorPerfil /></Guard>} />
        <Route path="/usuarios" element={<Guard user={user} module="usuarios"><Usuarios notify={notify} /></Guard>} />
        <Route path="/ajustes" element={<Guard user={user} module="ajustes"><Ajustes notify={notify} /></Guard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

function Guard({ user, module, children }) {
  if (!user.modules?.includes(module)) return <Navigate to="/" replace />;
  return children;
}
