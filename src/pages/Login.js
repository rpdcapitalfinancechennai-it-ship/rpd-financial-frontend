import { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { API } from "../api";
import useAuthToken from "../hooks/useAuthToken";
export default function Login() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [msg, setMsg] = useState("");
  const navigate = useNavigate();
  const token = useAuthToken();

  useEffect(() => {
    if (token) navigate("/report"); //already validly logged in → workspace
  }, [token, navigate]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
  e.preventDefault();
  try {
    const res = await axios.post(`${API}/auth/login`, form);
    if (res.data.token) {
      localStorage.setItem("token", res.data.token);
      window.dispatchEvent(new Event("auth-changed"));
      setMsg("Login successful!");
      navigate("/report");
    } else {
      setMsg(res.data.message || "Login failed");
    }
  } catch (err) {
    setMsg(err.response?.data?.message || "Error");
  }
};


  return (
    <div className="container extra-form-container">
      <h2>Login</h2>
      <form onSubmit={handleSubmit}>
        <input name="email" type="email" placeholder="Email" onChange={handleChange} required />
        <input name="password" type="password" placeholder="Password" onChange={handleChange} required />
        <button type="submit">Login</button>
      </form>
      <p>{msg}</p>
    </div>
  );
}
