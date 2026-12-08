import { Navigate, Route, Routes, Link, useNavigate } from 'react-router-dom';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Readings from './pages/Readings';

function isLoggedIn() {
  return !!localStorage.getItem('token');
}

function PrivateRoute({ children }) {
  if (!isLoggedIn()) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function Layout({ children }) {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || 'null');

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  }

  return (
    <div className="app">
      <header className="top">
        <div className="brand">Sweety</div>
        <nav>
          <Link to="/">Readings</Link>
          <Link to="/reports">Reports</Link>
        </nav>
        <div className="user-area">
          <span>{user ? user.name : ''}</span>
          <button type="button" className="secondary" onClick={logout}>
            Logout
          </button>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route
        path="/"
        element={
          <PrivateRoute>
            <Layout>
              <Readings />
            </Layout>
          </PrivateRoute>
        }
      />
      <Route
        path="/reports"
        element={
          <PrivateRoute>
            <Layout>
              <div className="page">
                <h2>Reports</h2>
                <p className="sub">Coming in next step</p>
              </div>
            </Layout>
          </PrivateRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
