import { useState, type FormEvent } from "react";
import { ShaderGradientCanvas, ShaderGradient } from "@shadergradient/react";
import { HiEye, HiMiniEyeSlash } from "react-icons/hi2";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import BtnClose from "../components/btnClose";
import Logo from "../assets/Icons/Ã­coneBranco.png";
import "../css/Login.css";
import "../css/MinCss/LoginMin.css";
import "../css/RedefinirSenha.css";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "https://divideaquiclone-nuvv88e2e-t-este2.vercel.app"
).replace(/\/$/, "");
const SENHA_SEGURA = /^(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&_])[A-Za-z\d@$!%*?&_]{8,72}$/;

export function RedefinirSenha() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [concluido, setConcluido] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmacao, setMostrarConfirmacao] = useState(false);
  const navigate = useNavigate();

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

  const salvarSenha = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErro("");
    if (!SENHA_SEGURA.test(senha)) {
      setErro("Use pelo menos 8 caracteres, uma letra maiÃºscula, um nÃºmero e um sÃ­mbolo (@$!%*?&_).");
      return;
    }
    if (senha !== confirmacao) {
      setErro("As senhas nÃ£o coincidem.");
      return;
    }

    setEnviando(true);
    try {
      await axios.post(`${API_BASE_URL}/senha/redefinir`, { token, password: senha });
      setConcluido(true);
    } catch (requestError) {
      const mensagem = axios.isAxiosError(requestError)
        ? requestError.response?.data?.erro
        : undefined;
      setErro(mensagem || "NÃ£o foi possÃ­vel redefinir a senha. Solicite um novo link.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main className="login-page redefinir-login-page">
      <section className="login-side login-side-left">
        <ShaderGradientCanvas
          className="login-shader"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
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
            Sua conta de volta <br />
            sem complicaÃ§Ã£o.
          </h1>
          <p className="SubtituloLogin">Crie uma nova senha e continue dividindo.</p>
        </div>
      </section>

      <section className="login-side login-side-right redefinir-side-right">
        <BtnClose onClick={() => navigate("/login")} cor="preto" />

        {concluido ? (
          <div className="redefinir-form-shell">
            <div className="conteudo-login">
              <div className="login-card redefinir-card">
                <div className="redefinir-intro">
                  <span>RECUPERAÃ‡ÃƒO DE SENHA</span>
                  <h1>Senha atualizada!</h1>
                  <p>Agora vocÃª jÃ¡ pode entrar com sua nova senha.</p>
                </div>
                <Link className="Btn-Logar redefinir-link-btn" to="/login"><span>Ir para o login</span></Link>
              </div>
            </div>
          </div>
        ) : !token ? (
          <div className="redefinir-form-shell">
            <div className="conteudo-login">
              <div className="login-card redefinir-card">
                <div className="redefinir-intro">
                  <span>RECUPERAÃ‡ÃƒO DE SENHA</span>
                  <h1>Link invÃ¡lido</h1>
                  <p>Este link nÃ£o contÃ©m um cÃ³digo vÃ¡lido. Solicite uma nova redefiniÃ§Ã£o de senha.</p>
                </div>
                <Link className="Btn-Logar redefinir-link-btn" to="/login"><span>Voltar para o login</span></Link>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={salvarSenha}>
            <div className="conteudo-login">
              <div className="login-card redefinir-card">
                <div className="redefinir-intro">
                  <span>RECUPERAÃ‡ÃƒO DE SENHA</span>
                  <h1>Crie uma nova senha</h1>
                  <p>Escolha uma senha segura para acessar sua conta.</p>
                </div>

                <label htmlFor="nova-senha">Nova senha: *</label>
                <div className="senha-container-login">
                  <div className="senha-input-wrapper-login">
                    <input
                      id="nova-senha"
                      type={mostrarSenha ? "text" : "password"}
                      autoComplete="new-password"
                      className="InpLogin"
                      placeholder="Digite sua nova senha"
                      value={senha}
                      onChange={(event) => setSenha(event.target.value)}
                      maxLength={72}
                      required
                    />
                    <button
                      type="button"
                      className="eye-button-login"
                      aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                      onClick={() => setMostrarSenha((visivel) => !visivel)}
                    >
                      {mostrarSenha ? <HiMiniEyeSlash /> : <HiEye />}
                    </button>
                  </div>
                </div>

                <label htmlFor="confirmar-senha">Confirme sua senha: *</label>
                <div className="senha-container-login">
                  <div className="senha-input-wrapper-login">
                    <input
                      id="confirmar-senha"
                      type={mostrarConfirmacao ? "text" : "password"}
                      autoComplete="new-password"
                      className="InpLogin"
                      placeholder="Digite novamente sua senha"
                      value={confirmacao}
                      onChange={(event) => setConfirmacao(event.target.value)}
                      maxLength={72}
                      required
                    />
                    <button
                      type="button"
                      className="eye-button-login"
                      aria-label={mostrarConfirmacao ? "Ocultar confirmaÃ§Ã£o" : "Mostrar confirmaÃ§Ã£o"}
                      onClick={() => setMostrarConfirmacao((visivel) => !visivel)}
                    >
                      {mostrarConfirmacao ? <HiMiniEyeSlash /> : <HiEye />}
                    </button>
                  </div>
                </div>

                <p className="redefinir-requisitos">8 caracteres ou mais, uma letra maiÃºscula, um nÃºmero e um sÃ­mbolo.</p>
                {erro && <p className="redefinir-erro" role="alert">{erro}</p>}
                <button className="Btn-Logar redefinir-submit" type="submit" disabled={enviando}>
                  <span>{enviando ? "Salvando..." : "Salvar nova senha"}</span>
                </button>
              </div>

              <div className="redefinir-voltar">
                Lembrou sua senha? <Link to="/login">Voltar para entrar</Link>
              </div>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}