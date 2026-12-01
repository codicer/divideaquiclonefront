import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { FaComments, FaTimes, FaPaperPlane, FaUser, FaUsers, FaRobot } from "react-icons/fa";
import { useAuth } from "../hooks/useAuth";
import "../css/DivideAI.css";
import DivIconBranco from "../assets/Icons/iconeBranco.png";

interface Mensagem {
  id: string;
  role: "user" | "model";
  content: string;
}

interface NavigateAction {
  path: string;
  label: string;
}

interface RespostaIA {
  reply: string;
  navigate?: NavigateAction | null;
  erro?: string;
}

const SUGESTOES_INICIAIS = [
  "Onde eu crio uma divisão?",
  "Quantas divisões tenho ativas agora?",
  "Como funciona o DivideAqui?",
];

const RESPOSTA_BANCA_AVALIADORA = `Olá, pessoal! 👋 Eu sou a Divide A.I, a inteligência artificial do DivideAqui!

Quero mandar um salve especial para a nossa orientadora, professora Luciane Carvalho Jasmin de Deus, para o nosso coorientador, professor Henrique Barbosa de Souza Júnior, e para o professor Anderson Evandro Simeão da Silva, integrante da banca avaliadora!

É um prazer participar desta apresentação de TCC da FAETEC e demonstrar como a tecnologia pode tornar a divisão de despesas mais simples, acessível e justa.

Agradeço pela presença de todos e espero que gostem do nosso projeto. Estou à disposição para responder às perguntas da banca!

E lembrem-se: aqui a gente divide as despesas, mas multiplica as possibilidades! 💙💚`;

const RESPOSTAS_PRONTAS: Record<string, string> = {
  "onde eu crio uma divisao":
    "Para criar uma divisão, clique em “Criar Divisão” no topo da tela. Escolha o tipo de divisão, preencha as informações do grupo e avance pelas etapas até concluir.",
  "quantas divisoes tenho ativas agora":
    "Não consigo consultar a quantidade atual sem acessar seus dados. Para conferir suas divisões, abra “Histórico” e veja a seção “Suas Divisões”.",
  "como funciona o divideaqui":
    "O DivideAqui ajuda você a criar ou encontrar grupos para dividir despesas, como assinaturas de streaming, viagens e custos domésticos. No grupo, os participantes compartilham os custos, registram despesas e acompanham os valores e o histórico. Para começar, crie uma divisão ou procure uma em “Divisões”.",
};

const API_URL = import.meta.env.VITE_API_URL || "https://divideaquiclone-nuvv88e2e-t-este2.vercel.app";

const normalizarPergunta = (texto: string) =>
  texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[?!.,]/g, "")
    .trim();

export function DivideAI() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    const saved = localStorage.getItem("divideai_messages");
    if (saved) {
      try {
        setMensagens(JSON.parse(saved));
      } catch {
        localStorage.removeItem("divideai_messages");
      }
    }
  }, []);

  useEffect(() => {
    if (mensagens.length > 0) {
      localStorage.setItem("divideai_messages", JSON.stringify(mensagens));
    }
  }, [mensagens]);

  useEffect(() => {
    if (isOpen && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen, mensagens]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const salvarMensagem = (role: "user" | "model", content: string) => {
    setMensagens((prev) => [...prev, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, role, content }]);
    setTimeout(scrollToBottom, 100);
  };

  const enviarMensagem = async (texto: string) => {
    if (!texto.trim() || isLoading) return;

    const perguntaNormalizada = normalizarPergunta(texto);
    const respostaPronta = perguntaNormalizada.includes("banca avaliadora")
      ? RESPOSTA_BANCA_AVALIADORA
      : Object.entries(RESPOSTAS_PRONTAS).find(([pergunta]) =>
          perguntaNormalizada.includes(pergunta),
        )?.[1];
    const token = localStorage.getItem("token");
    if (!respostaPronta && !token) {
      setError("Faça login para usar o Divide A.i");
      return;
    }

    setIsLoading(true);
    setError(null);

    salvarMensagem("user", texto);
    setInputValue("");

    try {
      if (respostaPronta) {
        await new Promise((resolve) => setTimeout(resolve, 900));
        salvarMensagem("model", respostaPronta);
        return;
      }

      const historico = mensagens.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const response = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mensagem: texto, historico }),
      });

      if (!response.ok) {
        let errorMsg = "Erro ao enviar mensagem";
        try {
          const data = await response.json();
          errorMsg = data.erro || errorMsg;
        } catch {
          // Response não é JSON, tenta pegar texto do erro
          try {
            const text = await response.text();
            if (text.includes("<!DOCTYPE") || text.includes("<html")) {
              errorMsg = "Servidor indisponível. Tente novamente mais tarde.";
            } else {
              errorMsg = text.substring(0, 200) || errorMsg;
            }
          } catch {
            // Mantém a mensagem padrão
          }
        }
        throw new Error(errorMsg);
      }

      const data: RespostaIA = await response.json();

      salvarMensagem("model", data.reply);

      if (data.navigate) {
        setTimeout(() => {
          const navMensagemId = `nav-${Date.now()}`;
          setMensagens((prev) => [
            ...prev,
            {
              id: navMensagemId,
              role: "model",
              content: `__NAVIGATE__${JSON.stringify(data.navigate)}`,
            },
          ]);
        }, 300);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Erro ao conectar com o servidor";
      setError(errorMessage);
      salvarMensagem("model", `âš ï¸ ${errorMessage}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    enviarMensagem(inputValue);
  };

  const handleSugestaoClick = (sugestao: string) => {
    enviarMensagem(sugestao);
  };

  const novaConversa = () => {
    setMensagens([]);
    localStorage.removeItem("divideai_messages");
    setError(null);
  };

  const handleNavigate = (path: string) => {
    navigate(path);
    setIsOpen(false);
    setIsMenuOpen(false);
  };

  const toggleLauncher = () => {
    if (isOpen) {
      setIsOpen(false);
      setIsMenuOpen(false);
      return;
    }
    setIsMenuOpen((open) => !open);
  };

  const openAssistant = () => {
    setIsMenuOpen(false);
    setIsOpen(true);
  };

  const openGroupChats = () => {
    setIsMenuOpen(false);
    navigate("/meusgrupos");
  };

  const formatarMensagem = (texto: string) => {
    if (texto.startsWith("__NAVIGATE__")) {
      try {
        const nav = JSON.parse(texto.replace("__NAVIGATE__", ""));
        return (
          <button
            type="button"
            className="divideai-navigate-btn"
            onClick={() => handleNavigate(nav.path)}
          >
            â†’ {nav.label}
          </button>
        );
      } catch {
        return texto;
      }
    }

    const partes = texto.split(/(\{[^}]*"navigate"[^}]*\})/g);
    return partes.map((parte, index) => {
      if (parte.match(/^\{[^}]*"navigate"/)) {
        try {
          const nav = JSON.parse(parte);
          if (nav.navigate) {
            return (
              <button
                key={index}
                type="button"
                className="divideai-navigate-btn"
                onClick={() => handleNavigate(nav.navigate.path)}
              >
                â†’ {nav.navigate.label}
              </button>
            );
          }
        } catch {
          return parte;
        }
      }
      return parte;
    });
  };

  if (!user) return null;

  return (
    <>
      {isMenuOpen && !isOpen && (
        <div className="divideai-launcher-options" role="group" aria-label="Opções de conversa">
          <button type="button" className="divideai-launcher-option" onClick={openGroupChats}>
            <span className="divideai-launcher-option-icon"><FaUsers aria-hidden="true" /></span>
            <span>Chats dos grupos</span>
          </button>
          <button type="button" className="divideai-launcher-option" onClick={openAssistant}>
            <span className="divideai-launcher-option-icon"><FaRobot aria-hidden="true" /></span>
            <span>Divide A.I.</span>
          </button>
        </div>
      )}
      <button
        type="button"
        className="divideai-fab"
        onClick={toggleLauncher}
        aria-label={isOpen ? "Fechar conversas" : isMenuOpen ? "Fechar opções de conversa" : "Abrir opções de conversa"}
        aria-expanded={isOpen || isMenuOpen}
      >
        {isOpen ? <FaTimes /> : <FaComments />}
      </button>

      {isOpen && (
        <div className="divideai-window">
          <div className="divideai-header">
            <div className="divideai-header-info">
              <img src={DivIconBranco} alt="Divide A.i" className="divideai-header-icon" />
              <span className="divideai-header-title">Divide A.i</span>
            </div>
            <div className="divideai-header-actions">
              <button
                type="button"
                className="divideai-new-chat"
                onClick={novaConversa}
                title="Nova conversa"
              >
                Novo
              </button>
              <button
                type="button"
                className="divideai-close"
                onClick={() => setIsOpen(false)}
                aria-label="Fechar"
              >
                <FaTimes />
              </button>
            </div>
          </div>

          <div className="divideai-messages">
            {mensagens.length === 0 && (
              <div className="divideai-empty">
                <p className="divideai-empty-title">
                  Olá! Sou o Divide A.i 
                </p>
                <p className="divideai-empty-subtitle">Como posso ajudar você hoje?</p>
                <div className="divideai-suggestions">
                  {SUGESTOES_INICIAIS.map((sugestao, index) => (
                    <button
                      key={index}
                      type="button"
                      className="divideai-suggestion-btn"
                      onClick={() => handleSugestaoClick(sugestao)}
                    >
                      {sugestao}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mensagens.map((msg) => (
              <div
                key={msg.id}
                className={`divideai-message divideai-message-${msg.role}`}
              >
                <div className="divideai-message-icon">
                  {msg.role === "model" ? (
                    <img src={DivIconBranco} alt="Divide A.i" className="divideai-message-icon-img" />
                  ) : (
                    <FaUser />
                  )}
                </div>
                <div className="divideai-message-content">
                  {msg.role === "model" ? (
                    formatarMensagem(msg.content)
                  ) : (
                    msg.content
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="divideai-message divideai-message-model divideai-loading">
                <div className="divideai-message-icon">
                  <img src={DivIconBranco} alt="Divide A.i" className="divideai-message-icon-img" />
                </div>
                <div className="divideai-message-content">
                  <span className="divideai-typing-dot"></span>
                  <span className="divideai-typing-dot"></span>
                  <span className="divideai-typing-dot"></span>
                </div>
              </div>
            )}

            {error && mensagens.length === 0 && (
              <div className="divideai-error">{error}</div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <form className="divideai-input-form" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              type="text"
              className="divideai-input"
              placeholder="Digite sua mensagem..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={isLoading}
            />
            <button
              type="submit"
              className="divideai-send"
              disabled={isLoading || !inputValue.trim()}
              aria-label="Enviar"
            >
              <FaPaperPlane />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
