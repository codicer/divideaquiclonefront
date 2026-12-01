import { useState, type ChangeEvent, type FormEvent } from "react";
import { ShaderGradientCanvas, ShaderGradient } from "@shadergradient/react";
import { HiEye, HiMiniEyeSlash } from "react-icons/hi2";
import BtnClose from "../components/btnClose";
import { useGoogleLogin } from "@react-oauth/google";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Swal from "sweetalert2";

import { useAuth } from "../hooks/useAuth";
import "../css/Login.css";
import "../css/MinCss/LoginMin.css";
import "../css/sweetAlert/sweetAlert.css"
import Logo from "../assets/Icons/Ã­coneBranco.png";
import GoogleIcon from "../assets/Icons/google-icon.svg";


const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "https://divideaquiclone-nuvv88e2e-t-este2.vercel.app"
).replace(/\/$/, "");

export function Login() {
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [formData, setFormData] = useState({
    indentificador: "",
    passorwd: "",
  });

  const { loginWithGoogle, loginWithToken } = useAuth();
  const shaderProps = {
    animate: "on",
    brightness: 1.2,
    cAzimuthAngle: 180,
    cDistance: 3.6,
    cPolarAngle: 90,
    cameraZoom: 1,
    color1: "#03045e",
    color2: "#0000a3",
    color3: "#050cc8",
    embedMode: "off",
    envPreset: "city",
    format: "gif",
    fov: 45,
    frameRate: 10,
    gizmoHelper: "hide",
    grain: "off",
    lightType: "3d",
    pixelDensity: 1,
    positionX: -1.4,
    positionY: 0,
    positionZ: 0,
    range: "disabled",
    rangeEnd: 40,
    rangeStart: 0,
    reflection: 0.1,
    rotationX: 0,
    rotationY: 10,
    rotationZ: 50,
    shader: "defaults",
    type: "waterPlane",
    uAmplitude: 1,
    uDensity: 1.3,
    uFrequency: 5.5,
    uSpeed: 0.4,
    uStrength: 4,
    uTime: 0,
    wireframe: false,
  } as any;

  const navigate = useNavigate();

  // Se o usuÃ¡rio chegou ao site por um convite e precisou logar,
  // retoma o fluxo do convite em vez de ir para a home.
  const navegarPosLogin = () => {
    const convitePendente = sessionStorage.getItem("convite-pendente");
    sessionStorage.removeItem("convite-pendente");
    navigate(
      convitePendente ? `/convite/${convitePendente}` : "/home",
      { replace: true },
    );
  };

  const handleGoogleSuccess = async (credentialResponse: any) => {
    console.log("Login bem-sucedido:", credentialResponse);
    try {
      await loginWithGoogle(credentialResponse);
      navegarPosLogin();
    } catch (e) {
      console.error("Erro no login:", e);
    }
  };

  const handleGoogleError = () => {
    console.log("Ops! Algo deu errado no seu login com o Google.");
  };

  const login = useGoogleLogin({
    onSuccess: handleGoogleSuccess,
    onError: handleGoogleError,
    scope: "openid profile email",
  });

  const recuperarSenha = async () => {
    const resposta = await Swal.fire({
      title: "Recuperar senha",
      text: "Informe o email cadastrado para receber um link de redefiniÃ§Ã£o.",
      input: "email",
      inputLabel: "Seu email",
      inputPlaceholder: "voce@exemplo.com",
      showCloseButton: true,
      showCancelButton: false,
      confirmButtonText: "Enviar link",
      confirmButtonColor: "#053cc8",
      customClass: { closeButton: "recuperar-senha-fechar" },
      inputValidator: (value) => !value?.trim() ? "Digite seu email." : undefined,
    });

    if (!resposta.isConfirmed || !resposta.value) return;

    try {
      await axios.post(`${API_BASE_URL}/senha/recuperar`, { email: resposta.value.trim() });
      await Swal.fire({
        icon: "success",
        title: "Verifique seu email",
        text: "Se existir uma conta com esse endereÃ§o, enviaremos um link para redefinir sua senha.",
        confirmButtonText: "Entendi",
        confirmButtonColor: "#053cc8",
      });
    } catch {
      await Swal.fire({
        icon: "error",
        title: "NÃ£o foi possÃ­vel enviar o link",
        text: "Tente novamente em instantes.",
        confirmButtonText: "OK",
        confirmButtonColor: "#053cc8",
      });
    }
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const identificador = formData.indentificador.trim();
    const senha = formData.passorwd.trim();

    if (!identificador) {
      Swal.fire({
        icon: "warning",
        title: "Campo obrigatÃ³rio",
        text: "Digite seu e-mail ou CPF.",
        confirmButtonText: "OK",
      }
    );
      return;
    }

    if (!senha) {
      Swal.fire({
        icon: "warning",
        title: "Campo obrigatÃ³rio",
        text: "Digite sua senha.",
        confirmButtonText: "OK",
      });
      return;
    }

    const payload = identificador.includes("@")
      ? {
          email: identificador.toLowerCase(),
          password: senha,
        }
      : {
          cpf: identificador.replace(/\D/g, ""),
          password: senha,
        };

    try {
      const resposta = await axios.post(`${API_BASE_URL}/Login`, payload);
      const token =
        resposta?.data?.token ??
        resposta?.data?.accessToken ??
        resposta?.data?.data?.token ??
        resposta?.data?.access_token ??
        null;

      if (!token) {
        throw new Error("Resposta da API nÃ£o retornou token.");
      }

      localStorage.setItem("token", token);
      await loginWithToken(token);
      navegarPosLogin();
    } catch (error) {
      console.error("Erro ao realizar login:", error);

      const mensagem = axios.isAxiosError(error)
        ? (
            error.response?.data?.message ||
            error.response?.data?.error ||
            error.response?.data?.erro ||
            "Verifique seu e-mail/CPF e senha e tente novamente."
          )
        : "NÃ£o foi possÃ­vel fazer login no momento.";

      Swal.fire({
        icon: "error",
        title: "Ops!",
        text: mensagem,
        confirmButtonText: "Tentar novamente",
      });
    }
  };

    return (
    <main className="login-page">
      <section className="login-side login-side-left">
        <ShaderGradientCanvas
          className="login-shader"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
          }}
          pixelDensity={1}
          fov={45}
        >
          <ShaderGradient {...shaderProps} />
        </ShaderGradientCanvas>

        <div className="login-hero">
          <img src={Logo} alt="Logo DivideAqui" className="ImgLogoLogin" />
        </div>

        <div className="DivSideTexte">
          <h1>
            Bora Economizar sem <br />
            Perder o Streaming?
          </h1>
          <p className="SubtituloLogin">Seu bolso agradece!</p>
        </div>
      </section>

      <section className="login-side login-side-right">
        <form onSubmit={enviar}>
          <BtnClose onClick={() => navigate("/home")} cor="preto" />

          <div className="conteudo-login">
            <div className="login-card">
              <label htmlFor="identificador">Digite seu Email ou CPF: *</label>
              <input
                id="identificador"
                type="text"
                inputMode="email"
                autoComplete="username"
                className="InpLogin"
                placeholder="joaodasilva@gmail.com"
                name="indentificador"
                value={formData.indentificador}
                onChange={handleChange}
              />

              <div className="senha-container-login">
                <label htmlFor="senha">Digite sua senha: *</label>

                <div className="senha-input-wrapper-login">
                  <input
                    id="senha"
                    type={mostrarSenha ? "text" : "password"}
                    autoComplete="current-password"
                    className="InpLogin"
                    placeholder="Senha"
                    name="passorwd"
                    value={formData.passorwd}
                    onChange={handleChange}
                  />
                  <button
                    type="button"
                    className="eye-button-login"
                    aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                    onClick={() => setMostrarSenha(!mostrarSenha)}
                  >
                    {mostrarSenha ? <HiMiniEyeSlash /> : <HiEye />}
                  </button>
                </div>
              </div>
            </div>

            <button type="button" className="Asenha" onClick={() => void recuperarSenha()}>
              Esqueceu a senha?
            </button>

            <button className="Btn-Logar" type="submit">
              <span>Logar</span>
            </button>

            <div className="SpanLinha">
              <hr className="linha-login" />
              <span>Ou</span>
              <hr className="linha-login" />
            </div>

            <div className="google-login-button">
              <button
                className="Btn-Google"
                type="button"
                onClick={() => login()}
              >
                <img src={GoogleIcon} alt="" className="Btn-Google-Icon" />
                <span>Continuar com Google</span>
              </button>
            </div>
          </div>
        </form>
      </section>
    </main>
  );
}
