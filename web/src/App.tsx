import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { send, type User } from "./api";
import "./theme";
import Layout from "./components/layout";
import Home from "./sections/home";
import Calendar from "./sections/calendar";
import Statistics from "./sections/statistics";
import Profile from "./sections/profile";
import Login from "./sections/login";
import Register from "./sections/register";
import Forgot from "./sections/forgot";
import Reset from "./sections/reset";

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadUser() {
      try {
        const response = await send("/me");
        setUser(await response.json());
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    loadUser();
  }, []);

  if (loading) return null;

  return (
    <BrowserRouter>
      {user ? (
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home user={user} />} />
            <Route path="/calendar" element={<Calendar user={user} />} />
            <Route path="/statistics" element={<Statistics />} />
            <Route
              path="/profile"
              element={
                <Profile
                  user={user}
                  onUserChange={setUser}
                  onLogout={() => setUser(null)}
                />
              }
            />
          </Route>
          <Route
            path="/reset"
            element={<Reset onReset={() => setUser(null)} />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      ) : (
        <Routes>
          <Route path="/login" element={<Login onLogin={setUser} />} />
          <Route path="/register" element={<Register onLogin={setUser} />} />
          <Route path="/forgot" element={<Forgot />} />
          <Route
            path="/reset"
            element={<Reset onReset={() => setUser(null)} />}
          />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      )}
    </BrowserRouter>
  );
}

export default App;
