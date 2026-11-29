
import { useNavigate } from "react-router-dom";
import AuthForm from "../components/AuthForm";

function LoginPage({ onLogin }) {
  const navigate = useNavigate();

  const handleLogin = () => {
    onLogin();
    navigate("/generator");
  };

  return (
    <main className="main">
      <AuthForm onLogin={handleLogin} />
    </main>
  );
}

export default LoginPage;
