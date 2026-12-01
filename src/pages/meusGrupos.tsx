import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { FaArrowLeft, FaCar, FaCheckDouble, FaEllipsisH, FaFileAlt, FaHouseUser, FaPaperclip, FaPaperPlane, FaPlay, FaSearch, FaSmile, FaUsers } from "react-icons/fa";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import BtnClose from "../components/btnClose";
import "../css/meusGrupos.css";

const API_URL = (import.meta.env.VITE_API_URL || "https://divideaquiclone-nuvv88e2e-t-este2.vercel.app").replace(/\/$/, "");
const MAX_ARQUIVO_BYTES = 3 * 1024 * 1024;

type UsuarioGrupo = { usu_id: number | string; usu_nome: string; usu_foto?: string | null };
type ParticipacaoGrupo = { usu_id: number | string; usuario?: UsuarioGrupo | null };
type GrupoApi = {
  gru_id: number;
  gru_nome?: string | null;
  gru_icone?: string | null;
  gru_cor?: string | null;
  categoria?: { cat_nome?: string | null } | null;
  criador?: UsuarioGrupo | null;
  gru_criador_id?: number | string | null;
  gru_criador_nome?: string | null;
  participacoes?: ParticipacaoGrupo[];
};
type Anexo = { nome: string; tipo: string | null; tamanho: number; url: string };
type MensagemApi = {
  id: number;
  grupoId: number;
  conteudo: string | null;
  criadoEm: string;
  autor: { id: string; nome: string; foto?: string | null };
  arquivo?: Anexo | null;
};
type ChatMessage = MensagemApi & { mine: boolean; time: string };
type ChatMember = { id: string; name: string; photo?: string | null };
type GroupChat = {
  id: string;
  name: string;
  category: string;
  categoryKey: "streaming" | "viagens" | "despesas" | "outros";
  color: string;
  members: ChatMember[];
  messages: ChatMessage[];
  latestMessage?: ChatMessage;
};

const escaparRegex = (valor: string) => valor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function renderizarMensagemComMencoes(conteudo: string, membros: ChatMember[]) {
  const membrosOrdenados = [...membros].sort((a, b) => b.name.length - a.name.length);
  if (!membrosOrdenados.length) return conteudo;

  const alternativas = membrosOrdenados.map(({ name }) => escaparRegex(name)).join("|");
  const regex = new RegExp(`(^|[\\s([{])@(${alternativas})(?=$|[\\s.,!?;:)\\]}])`, "gi");
  const partes: Array<string | ReactNode> = [];
  let inicio = 0;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(conteudo)) !== null) {
    const indice = match.index ?? 0;
    const textoAntes = conteudo.slice(inicio, indice);
    if (textoAntes) partes.push(textoAntes);
    if (match[1]) partes.push(match[1]);

    const membro = membrosOrdenados.find(({ name }) => name.toLowerCase() === match[2].toLowerCase());
    if (membro) {
      partes.push(
        <Link
          key={`mencao-${indice}-${membro.id}`}
          to={`/perfilparticipante/${membro.id}`}
          className="chat-mention-link"
          title={`Abrir perfil de ${membro.name}`}
        >
          @{match[2]}
        </Link>,
      );
    }
    inicio = regex.lastIndex;
  }

  const textoFinal = conteudo.slice(inicio);
  if (textoFinal) partes.push(textoFinal);
  return partes.length ? partes : conteudo;
}

const emojis = ["ðŸ˜€", "ðŸ˜‚", "ðŸ˜", "ðŸ¥°", "ðŸ˜Š", "ðŸ‘", "ðŸ‘", "ðŸŽ‰", "â¤ï¸", "ðŸ™Œ", "ðŸ˜…", "ðŸ¤”", "ðŸ™", "âœ¨", "ðŸ•", "ðŸ–ï¸"];

const initialsFor = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

const getCategory = (name?: string | null, icon?: string | null): GroupChat["categoryKey"] => {
  const value = `${name ?? ""} ${icon ?? ""}`.toLowerCase();
  if (value.includes("stream")) return "streaming";
  if (value.includes("viag")) return "viagens";
  if (value.includes("desp") || value.includes("domest") || value.includes("custo")) return "despesas";
  return "outros";
};

const categoryIcon = (category: GroupChat["categoryKey"]) => {
  if (category === "streaming") return <FaPlay />;
  if (category === "viagens") return <FaCar />;
  if (category === "despesas") return <FaHouseUser />;
  return <FaEllipsisH />;
};

const formatMessage = (message: MensagemApi, currentUserId: string): ChatMessage => {
  const date = new Date(message.criadoEm);
  const time = Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(date);
  return { ...message, mine: message.autor.id === currentUserId, time };
};

const authHeaders = (token: string, json = false) => ({
  Authorization: `Bearer ${token}`,
  ...(json ? { "Content-Type": "application/json" } : {}),
});

async function readJson<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.erro || `Erro ${response.status} ao acessar o chat.`);
  return body as T;
}

async function encodeFile(file: File) {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("NÃ£o foi possÃ­vel ler o arquivo."));
    reader.onerror = () => reject(new Error("NÃ£o foi possÃ­vel ler o arquivo."));
    reader.readAsDataURL(file);
  });
  return { nome: file.name, tipo: file.type || "application/octet-stream", dadosBase64: dataUrl.split(",")[1] ?? "" };
}

export function MeusGrupos() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedGroupId = searchParams.get("grupo") ?? "";
  const { user } = useAuth();
  const currentUserId = String(user?.dbId ?? user?.id ?? "");
  const token = user?.token ?? "";

  const [chats, setChats] = useState<GroupChat[]>([]);
  const [activeId, setActiveId] = useState("");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [showConversation, setShowConversation] = useState(false);
  const [loadingGroups, setLoadingGroups] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sendError, setSendError] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastMessageIds = useRef<Record<string, number>>({});

  const activeChat = chats.find((chat) => chat.id === activeId);
  const mentionMatch = draft.match(/(?:^|\s)@([^@\n]*)$/);
  const rawMentionQuery = mentionMatch?.[1] ?? "";
  const mentionQuery = mentionMatch && !/\s$/.test(rawMentionQuery) ? rawMentionQuery.trim() : null;
  const mentionSuggestions = mentionQuery === null || !activeChat
    ? []
    : activeChat.members
        .filter((member) => member.name.toLowerCase().includes(mentionQuery.toLowerCase()))
        .slice(0, 6);
  const visibleChats = useMemo(
    () => chats.filter((chat) => `${chat.name} ${chat.category} ${chat.members.map((member) => member.name).join(" ")}`.toLowerCase().includes(search.toLowerCase())),
    [chats, search],
  );

  useEffect(() => {
    let active = true;
    if (!token) {
      setError("Entre na sua conta para ver os grupos e conversar.");
      setLoadingGroups(false);
      return () => { active = false; };
    }

    async function loadGroups() {
      setLoadingGroups(true);
      setError("");
      try {
        const response = await fetch(`${API_URL}/grupos/minhas-divisoes`, { headers: authHeaders(token) });
        const groups = await readJson<GrupoApi[]>(response);
        if (!active) return;

        const mapped: GroupChat[] = groups.map((group) => {
          const category = getCategory(group.categoria?.cat_nome, group.gru_icone);
          const participants = Array.from(new Map((group.participacoes ?? []).map((participation) => {
            const member = participation.usuario;
            const mappedMember = { id: String(member?.usu_id ?? participation.usu_id), name: member?.usu_nome ?? `UsuÃ¡rio ${participation.usu_id}`, photo: member?.usu_foto };
            return [mappedMember.id, mappedMember] as const;
          })).values());
          const creatorId = group.criador?.usu_id ?? group.gru_criador_id;
          if (creatorId != null && !participants.some((member) => member.id === String(creatorId))) {
            participants.unshift({
              id: String(creatorId),
              name: group.criador?.usu_nome ?? group.gru_criador_nome ?? "Criador do grupo",
              photo: group.criador?.usu_foto,
            });
          }
          return {
            id: String(group.gru_id),
            name: group.gru_nome?.trim() || `Grupo ${group.gru_id}`,
            category: group.categoria?.cat_nome || "Outros",
            categoryKey: category,
            color: group.gru_cor || (category === "streaming" ? "#00A8E1" : "#79C734"),
            members: participants,
            messages: [],
          };
        });

        setChats(mapped);
        const requestedChat = mapped.find((chat) => chat.id === requestedGroupId);
        if (requestedChat) {
          setActiveId(requestedChat.id);
          setShowConversation(true);
        } else {
          setActiveId((current) => current && mapped.some((chat) => chat.id === current) ? current : mapped[0]?.id ?? "");
        }

        const withPreviews = await Promise.all(mapped.map(async (chat) => {
          try {
            const response = await fetch(`${API_URL}/grupos/${chat.id}/chat/mensagens?limite=1`, { headers: authHeaders(token) });
            const data = await readJson<MensagemApi[]>(response);
            const latest = data.length ? formatMessage(data[data.length - 1], currentUserId) : undefined;
            return { ...chat, latestMessage: latest };
          } catch {
            return chat;
          }
        }));
        if (active) {
          setChats((current) => withPreviews.map((chat) => {
            const existing = current.find((item) => item.id === chat.id);
            const latestMessage = existing?.latestMessage && (!chat.latestMessage || existing.latestMessage.id > chat.latestMessage.id)
              ? existing.latestMessage
              : chat.latestMessage;
            return { ...chat, messages: existing?.messages ?? [], latestMessage };
          }));
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "NÃ£o foi possÃ­vel carregar seus grupos.");
      } finally {
        if (active) setLoadingGroups(false);
      }
    }

    void loadGroups();
    return () => { active = false; };
  }, [token, currentUserId, requestedGroupId]);

  useEffect(() => {
    if (!activeChat || !token) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [activeId, activeChat?.messages.length, token]);

  useEffect(() => {
    if (!activeId || !token) return;
    let active = true;
    let interval: ReturnType<typeof setInterval> | undefined;
    setLoadingMessages(true);
    setSendError("");
    lastMessageIds.current[activeId] = 0;

    const fetchMessages = async (initial: boolean) => {
      const cursor = lastMessageIds.current[activeId] ?? 0;
      const query = initial ? "limite=80" : `depoisDe=${cursor}`;
      try {
        const response = await fetch(`${API_URL}/grupos/${activeId}/chat/mensagens?${query}`, { headers: authHeaders(token) });
        const data = await readJson<MensagemApi[]>(response);
        if (!active) return;
        const newMessages = data.map((message) => formatMessage(message, currentUserId));
        if (newMessages.length) {
          lastMessageIds.current[activeId] = Math.max(cursor, ...newMessages.map((message) => message.id));
          const latest = newMessages[newMessages.length - 1];
          setChats((current) => current.map((chat) => {
            if (chat.id !== activeId) return chat;
            const messages = initial
              ? newMessages
              : [...chat.messages, ...newMessages.filter((message) => !chat.messages.some((item) => item.id === message.id))];
            return { ...chat, messages, latestMessage: latest };
          }));
        } else if (initial) {
          setChats((current) => current.map((chat) => chat.id === activeId ? { ...chat, messages: [] } : chat));
        }
      } catch (fetchError) {
        if (active && initial) setSendError(fetchError instanceof Error ? fetchError.message : "NÃ£o foi possÃ­vel carregar as mensagens.");
      } finally {
        if (active && initial) setLoadingMessages(false);
      }
    };

    void fetchMessages(true).then(() => {
      if (active) interval = setInterval(() => { void fetchMessages(false); }, 3000);
    });
    return () => {
      active = false;
      if (interval) clearInterval(interval);
    };
  }, [activeId, token, currentUserId]);

  const selectChat = (chat: GroupChat) => {
    setActiveId(chat.id);
    setShowConversation(true);
    setMembersOpen(false);
  };

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = draft.trim();
    if ((!content && !selectedFile) || !activeChat || sending) return;
    setSending(true);
    setSendError("");

    try {
      const filePayload = selectedFile ? await encodeFile(selectedFile) : undefined;
      const response = await fetch(`${API_URL}/grupos/${activeChat.id}/chat/mensagens`, {
        method: "POST",
        headers: authHeaders(token, true),
        body: JSON.stringify({ conteudo: content, arquivo: filePayload }),
      });
      const result = await readJson<MensagemApi>(response);
      const message = formatMessage(result, currentUserId);
      lastMessageIds.current[activeChat.id] = Math.max(lastMessageIds.current[activeChat.id] ?? 0, message.id);
      setChats((current) => current.map((chat) => chat.id === activeChat.id
        ? { ...chat, messages: [...chat.messages.filter((item) => item.id !== message.id), message], latestMessage: message }
        : chat));
      setDraft("");
      setSelectedFile(null);
      setEmojiOpen(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (sendError) {
      setSendError(sendError instanceof Error ? sendError.message : "NÃ£o foi possÃ­vel enviar a mensagem.");
    } finally {
      setSending(false);
    }
  };

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (file && file.size > MAX_ARQUIVO_BYTES) {
      setSendError("O arquivo deve ter no mÃ¡ximo 3 MB.");
      setSelectedFile(null);
      event.target.value = "";
      return;
    }
    setSendError("");
    setSelectedFile(file);
  };

  const downloadAttachment = async (message: ChatMessage) => {
    if (!message.arquivo) return;
    try {
      const response = await fetch(`${API_URL}${message.arquivo.url}`, { headers: authHeaders(token) });
      if (!response.ok) throw new Error("NÃ£o foi possÃ­vel baixar o arquivo.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = message.arquivo.nome;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (downloadError) {
      setSendError(downloadError instanceof Error ? downloadError.message : "NÃ£o foi possÃ­vel baixar o arquivo.");
    }
  };

  const addEmoji = (emoji: string) => {
    setDraft((current) => `${current}${emoji}`);
    setEmojiOpen(false);
  };

  const insertMention = (member: ChatMember) => {
    const mentionIndex = draft.lastIndexOf("@");
    if (mentionIndex < 0) return;
    setDraft(`${draft.slice(0, mentionIndex)}@${member.name} `);
  };

  const activeDateLabel = activeChat?.messages.at(-1)?.criadoEm
    ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric" }).format(new Date(activeChat.messages.at(-1)!.criadoEm))
    : "Ainda sem mensagens";

  return (
    <main className="meusgrupos-page">
      <BtnClose onClick={() => navigate(-1)} cor={chats.length ? "branco" : "preto"} />
      <section className={`chat-shell ${showConversation ? "chat-shell--conversation" : ""}`} aria-label="Conversas dos grupos">
        <aside className="chat-sidebar">
          <div className="chat-sidebar-top">
            <div>
              <h2>Meus grupos</h2>
              <span>Conversas Â· {loadingGroups ? "â€¦" : `${chats.length} grupos`}</span>
            </div>
          </div>
          <label className="chat-search">
            <FaSearch aria-hidden="true" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar grupo..." aria-label="Buscar grupo" />
          </label>
          <div className="chat-list" role="list" aria-label="Lista de grupos" aria-busy={loadingGroups}>
            {loadingGroups && (
              <div className="chat-group-skeleton-list" role="status" aria-label="Carregando grupos">
                {[0, 1, 2].map((item) => (
                  <div className="chat-group-skeleton" key={item} aria-hidden="true">
                    <span className="chat-skeleton-block chat-skeleton-avatar" />
                    <span className="chat-skeleton-copy">
                      <span className="chat-skeleton-block chat-skeleton-title" />
                      <span className="chat-skeleton-block chat-skeleton-preview" />
                      <span className="chat-skeleton-block chat-skeleton-meta" />
                    </span>
                  </div>
                ))}
              </div>
            )}
            {!loadingGroups && error && <p className="chat-empty-search chat-error-text">{error}</p>}
            {!loadingGroups && !error && visibleChats.map((chat) => {
              const lastMessage = chat.latestMessage;
              return (
                <button key={chat.id} type="button" role="listitem" className={`chat-list-item ${activeId === chat.id ? "is-active" : ""}`} onClick={() => selectChat(chat)}>
                  <span className="chat-group-avatar" style={{ background: chat.color }}>{categoryIcon(chat.categoryKey)}</span>
                  <span className="chat-list-copy">
                    <span className="chat-list-title-row"><strong>{chat.name}</strong><time>{lastMessage?.time ?? ""}</time></span>
                    <span className="chat-list-preview">{lastMessage ? `${lastMessage.mine ? "VocÃª: " : `${lastMessage.autor.nome}: `}${lastMessage.conteudo || lastMessage.arquivo?.nome || "Arquivo"}` : "Nenhuma mensagem ainda"}</span>
                    <span className="chat-list-meta">{chat.category} Â· {chat.members.length} participantes</span>
                  </span>
                </button>
              );
            })}
            {!loadingGroups && !error && chats.length === 0 && <p className="chat-empty-search">VocÃª ainda nÃ£o participa de nenhum grupo.</p>}
            {!loadingGroups && !error && chats.length > 0 && visibleChats.length === 0 && <p className="chat-empty-search">Nenhum grupo encontrado.</p>}
          </div>
          <div className="chat-sidebar-foot"><span className="chat-live-dot" /> Mensagens atualizadas automaticamente</div>
        </aside>

        {activeChat ? (
          <section className="chat-window" aria-label={`Conversa: ${activeChat.name}`}>
            <header className="chat-conversation-header">
              <button className="chat-back-button" type="button" onClick={() => setShowConversation(false)} aria-label="Voltar para grupos"><FaArrowLeft /></button>
              <span className="chat-group-avatar chat-group-avatar--header" style={{ background: activeChat.color }}>{categoryIcon(activeChat.categoryKey)}</span>
              <div className="chat-conversation-title">
                <h2>{activeChat.name}</h2>
                <span>{activeChat.members.length} participantes Â· {activeChat.category}</span>
              </div>
              <div className="chat-header-actions">
                <button type="button" className={`chat-header-button ${membersOpen ? "is-selected" : ""}`} onClick={() => setMembersOpen((open) => !open)} aria-label="Ver participantes" aria-expanded={membersOpen}><FaUsers /><span>Participantes</span></button>
                <button type="button" className="chat-header-button chat-more-button" onClick={() => setMembersOpen((open) => !open)} aria-label="Ver opÃ§Ãµes do grupo"><FaEllipsisH /></button>
              </div>
              {membersOpen && (
                <div className="chat-members-popover">
                  <h3>Participantes <span>{activeChat.members.length}</span></h3>
                  {activeChat.members.map((member) => (
                    <div className="chat-member-row" key={member.id}>
                      <span className="chat-member-avatar" style={{ background: activeChat.color }}>
                        {member.photo ? <img src={member.photo} alt="" /> : initialsFor(member.name)}
                      </span>
                      <span>{member.id === currentUserId ? "VocÃª" : member.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </header>

            <div className="chat-message-area" role="log" aria-live="polite" aria-label="Mensagens da conversa">
              <div className="chat-date-divider"><span>{activeDateLabel}</span></div>
              {loadingMessages && <p className="chat-empty-messages">Carregando mensagensâ€¦</p>}
              {!loadingMessages && activeChat.messages.length === 0 && <p className="chat-empty-messages">Ainda nÃ£o hÃ¡ mensagens neste grupo. Comece a conversa!</p>}
              {activeChat.messages.map((message) => (
                <article key={message.id} className={`chat-message ${message.mine ? "chat-message--mine" : ""}`}>
                  {!message.mine && <span className="chat-message-avatar" style={{ background: activeChat.color }}>{message.autor.foto ? <img src={message.autor.foto} alt="" /> : initialsFor(message.autor.nome)}</span>}
                  <div className="chat-message-content">
                    {!message.mine && <span className="chat-message-author">{message.autor.nome}</span>}
                    <div className="chat-bubble">
                      {message.arquivo && <button type="button" className="chat-attachment-card" onClick={() => void downloadAttachment(message)} title={`Baixar ${message.arquivo.nome}`}>
                        <span><FaFileAlt /></span><div><strong>{message.arquivo.nome}</strong><small>{(message.arquivo.tamanho / 1024).toFixed(0)} KB Â· Baixar arquivo</small></div>
                      </button>}
                      {message.conteudo && <p>{renderizarMensagemComMencoes(message.conteudo, activeChat.members)}</p>}
                      <span className="chat-message-time">{message.time}{message.mine && <FaCheckDouble aria-label="Enviada" />}</span>
                    </div>
                  </div>
                </article>
              ))}
              <div ref={messagesEndRef} />
            </div>

            <div className="chat-composer-wrap">
              {sendError && <p className="chat-send-error" role="alert">{sendError}</p>}
              {selectedFile && (
                <div className="chat-pending-file"><FaFileAlt /><span>{selectedFile.name}</span><button type="button" onClick={() => { setSelectedFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }} aria-label="Remover arquivo">Ã—</button></div>
              )}
              {mentionQuery !== null && (
                <div className="chat-mention-suggestions" role="listbox" aria-label="Participantes para mencionar">
                  {mentionSuggestions.length ? mentionSuggestions.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      className="chat-mention-suggestion"
                      role="option"
                      aria-selected="false"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => insertMention(member)}
                    >
                      <span className="chat-mention-avatar" style={{ background: activeChat.color }}>
                        {member.photo ? <img src={member.photo} alt="" /> : initialsFor(member.name)}
                      </span>
                      <span>{member.name}</span>
                    </button>
                  )) : (
                    <p className="chat-mention-empty">Nenhum participante encontrado.</p>
                  )}
                </div>
              )}
              {emojiOpen && <div className="chat-emoji-picker" aria-label="Escolher emoji">{emojis.map((emoji) => <button type="button" key={emoji} onClick={() => addEmoji(emoji)} aria-label={`Inserir ${emoji}`}>{emoji}</button>)}</div>}
              <form className="chat-composer" onSubmit={sendMessage}>
                <input ref={fileInputRef} className="chat-file-input" type="file" onChange={handleFile} aria-label="Anexar arquivo" />
                <button type="button" className="chat-composer-action" onClick={() => fileInputRef.current?.click()} aria-label="Anexar arquivo" title="Anexar arquivo"><FaPaperclip /></button>
                <textarea value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder="Escreva uma mensagem..." rows={1} maxLength={2000} aria-label="Escreva uma mensagem" disabled={sending || loadingMessages} />
                <button type="button" className={`chat-composer-action ${emojiOpen ? "is-selected" : ""}`} onClick={() => setEmojiOpen((open) => !open)} aria-label="Escolher emoji" aria-expanded={emojiOpen} title="Emoji"><FaSmile /></button>
                <button type="submit" className="chat-send-button" disabled={sending || (!draft.trim() && !selectedFile)} aria-label="Enviar mensagem" title="Enviar mensagem">{sending ? "â€¦" : <FaPaperPlane />}</button>
              </form>
              <p className="chat-composer-hint">Enter para enviar <span>Â·</span> Shift + Enter para nova linha <span>Â·</span> Arquivos atÃ© 3 MB</p>
            </div>
          </section>
        ) : loadingGroups ? (
          <section className="chat-window chat-loading-panel" aria-label="Carregando conversa">
            <div className="chat-loading-header">
              <span className="chat-skeleton-block chat-loading-avatar" />
              <span className="chat-skeleton-copy">
                <span className="chat-skeleton-block chat-loading-title" />
                <span className="chat-skeleton-block chat-loading-subtitle" />
              </span>
            </div>
            <div className="chat-loading-messages" aria-hidden="true">
              <span className="chat-skeleton-block chat-loading-bubble chat-loading-bubble--left" />
              <span className="chat-skeleton-block chat-loading-bubble chat-loading-bubble--right" />
              <span className="chat-skeleton-block chat-loading-bubble chat-loading-bubble--left chat-loading-bubble--short" />
            </div>
            <span className="chat-skeleton-block chat-loading-composer" aria-hidden="true" />
          </section>
        ) : (
          <section className="chat-window chat-no-selection" aria-label="Nenhum grupo selecionado">
            <div><FaUsers /><h2>{loadingGroups ? "Carregando gruposâ€¦" : error || "Selecione um grupo para abrir a conversa"}</h2><p>As mensagens e os participantes aparecem aqui.</p></div>
          </section>
        )}
      </section>
    </main>
  );
}
