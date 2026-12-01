import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import QRCode from "react-qr-code";
import {
  FaArrowLeft,
  FaCheckCircle,
  FaCreditCard,
  FaLock,
  FaMapMarkerAlt,
  FaQrcode,
  FaShieldAlt,
  FaUser,
} from "react-icons/fa";
import { formatCPF, validarCPF } from "../utils/cpf";
import { useAuth } from "../hooks/useAuth";
import "../css/PagamentoSimulado.css";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "https://divideaquiclone-nuvv88e2e-t-este2.vercel.app"
).replace(/\/$/, "");

type GrupoPagamento = {
  gru_id: number;
  gru_nome?: string | null;
  gru_num_part?: number | null;
  stream?: { str_valor?: string | number | null } | Array<{ str_valor?: string | number | null }> | null;
  mensalidade?: { men_valor?: string | number | null } | null;
  item?: Array<{ ite_valor: string | number }>;
  participacoes?: Array<{ usu_id: number | string }>;
  pagamentos?: Array<{
    usu_id: number | string;
    men_status_pag: string;
    men_valor_devido?: string | number;
  }>;
};

type FormaPagamento = "pix" | "cartao";
const TAXA_SERVICO = 0.99;

const formatarBRL = (valor: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor);

const formatarCep = (valor: string) => {
  const numeros = valor.replace(/\D/g, "").slice(0, 8);
  return numeros.length > 5 ? `${numeros.slice(0, 5)}-${numeros.slice(5)}` : numeros;
};

const formatarNumeroCartao = (valor: string) =>
  valor.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ").trim();

const formatarValidade = (valor: string) => {
  const numeros = valor.replace(/\D/g, "").slice(0, 4);
  return numeros.length > 2 ? `${numeros.slice(0, 2)}/${numeros.slice(2)}` : numeros;
};

export function PagamentoSimulado() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [grupo, setGrupo] = useState<GrupoPagamento | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>("pix");
  const [concluido, setConcluido] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [cep, setCep] = useState("");
  const [endereco, setEndereco] = useState("");
  const [numero, setNumero] = useState("");
  const [complemento, setComplemento] = useState("");
  const [bairro, setBairro] = useState("");
  const [cidade, setCidade] = useState("");
  const [estado, setEstado] = useState("");
  const [numeroCartao, setNumeroCartao] = useState("");
  const [validade, setValidade] = useState("");
  const [cvv, setCvv] = useState("");
  const [titularCartao, setTitularCartao] = useState("");

  useEffect(() => {
    let ativo = true;
    const buscarGrupo = async () => {
      if (!id) {
        setErro("Link de pagamento invÃ¡lido.");
        setCarregando(false);
        return;
      }

      try {
        const resposta = await fetch(`${API_BASE_URL}/grupos/${id}`);
        if (!resposta.ok) throw new Error("NÃ£o foi possÃ­vel carregar os dados da divisÃ£o.");
        const dados: GrupoPagamento = await resposta.json();
        if (ativo) setGrupo(dados);
      } catch (erroBusca) {
        if (ativo) setErro(erroBusca instanceof Error ? erroBusca.message : "Erro ao carregar o pagamento.");
      } finally {
        if (ativo) setCarregando(false);
      }
    };

    void buscarGrupo();
    return () => { ativo = false; };
  }, [id]);

  const totalDivisao = useMemo(() => {
    if (!grupo) return 0;
    const stream = Array.isArray(grupo.stream) ? grupo.stream[0] : grupo.stream;
    const totalStreaming = stream?.str_valor;
    if (totalStreaming != null) return Number(totalStreaming) || 0;
    const totalMensalidade = grupo.mensalidade?.men_valor;
    if (totalMensalidade != null) return Number(totalMensalidade) || 0;
    return (grupo.item ?? []).reduce((total, item) => total + Number(item.ite_valor || 0), 0);
  }, [grupo]);

  const quantidadeParticipantes = grupo
    ? grupo.participacoes?.length || Math.max(1, grupo.gru_num_part ?? 1)
    : 1;
  const pagamentoUsuario = grupo?.pagamentos?.find(
    (pagamento) => String(pagamento.usu_id) === String(user?.dbId ?? user?.id ?? ""),
  );
  const parcelaPadrao = totalDivisao / quantidadeParticipantes;
  const valorDaParte = pagamentoUsuario?.men_valor_devido != null
    ? Number(pagamentoUsuario.men_valor_devido)
    : parcelaPadrao;
  const semValorAPagar = valorDaParte <= 0;
  const nomeGrupo = grupo?.gru_nome?.trim() || `DivisÃ£o ${grupo?.gru_id ?? ""}`;
  const valorFinal = semValorAPagar ? 0 : valorDaParte + TAXA_SERVICO;
  const codigoPagamento = `DIVIDEAQUI|GRUPO:${grupo?.gru_id ?? id}|VALOR:${valorFinal.toFixed(2)}`;

  const copiarCodigoPagamento = async () => {
    try {
      await navigator.clipboard.writeText(codigoPagamento);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1800);
    } catch {
      setErro("NÃ£o foi possÃ­vel copiar o cÃ³digo neste navegador.");
    }
  };

  const finalizarPagamento = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErro("");

    if (semValorAPagar) return setErro("Este rateio nÃ£o tem valor pendente para vocÃª pagar.");

    if (!nome.trim()) return setErro("Informe seu nome completo.");
    if (!validarCPF(cpf)) return setErro("Informe um CPF vÃ¡lido.");
    if (!cep || !endereco.trim() || !numero.trim() || !bairro.trim() || !cidade.trim() || !estado.trim()) {
      return setErro("Preencha os campos obrigatÃ³rios do endereÃ§o.");
    }

    if (formaPagamento === "cartao") {
      if (numeroCartao.replace(/\D/g, "").length !== 16) return setErro("Preencha os 16 dÃ­gitos do cartÃ£o.");
      if (!/^\d{2}\/\d{2}$/.test(validade)) return setErro("Informe a validade no formato MM/AA.");
      if (!/^\d{3,4}$/.test(cvv)) return setErro("Informe um CVV vÃ¡lido.");
      if (!titularCartao.trim()) return setErro("Informe o nome impresso no cartÃ£o.");
    }

    if (!id || !user?.token) return setErro("Entre na sua conta para registrar o pagamento.");

    setSalvando(true);
    try {
      const resposta = await fetch(`${API_BASE_URL}/grupos/${id}/pagamento`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${user.token}` },
        body: JSON.stringify({ formaPagamento }),
      });
      const dados: { erro?: string } = await resposta.json().catch(() => ({}));
      if (!resposta.ok) throw new Error(dados.erro || "NÃ£o foi possÃ­vel registrar o pagamento.");
      setConcluido(true);
    } catch (erroPagamento) {
      setErro(erroPagamento instanceof Error ? erroPagamento.message : "Erro ao registrar pagamento.");
    } finally {
      setSalvando(false);
    }
  };

  if (carregando) {
    return <main className="checkout-page"><div className="checkout-loading">Carregando pagamento...</div></main>;
  }

  if (erro && !grupo) {
    return (
      <main className="checkout-page">
        <div className="checkout-card checkout-erro">
          <p role="alert">{erro}</p>
          <button type="button" onClick={() => navigate(-1)}>Voltar</button>
        </div>
      </main>
    );
  }

  return (
    <main className="checkout-page">
      <header className="checkout-topbar">
        <Link to={`/detalhedivisao/${grupo?.gru_id ?? id}`} className="checkout-voltar">
          <FaArrowLeft aria-hidden="true" /> Voltar Ã  divisÃ£o
        </Link>
        <span className="checkout-marca">DivideAqui</span>
        <span className="checkout-seguro"><FaLock aria-hidden="true" /> Checkout</span>
      </header>

      <div className="checkout-layout">
        <div className="checkout-card checkout-form-card">
          {semValorAPagar ? (
            <div className="checkout-sem-valor" role="status">
              <FaCheckCircle aria-hidden="true" />
              <p className="checkout-etapa">RATEIO PERSONALIZADO</p>
              <h1>VocÃª nÃ£o tem valor a pagar</h1>
              <p>Sua parcela desta divisÃ£o estÃ¡ zerada no rateio atual. O lÃ­der pode ajustar a divisÃ£o antes dos pagamentos.</p>
              <Link to={`/detalhedivisao/${grupo?.gru_id ?? id}`} className="checkout-botao checkout-botao-principal">
                Voltar para a divisÃ£o
              </Link>
            </div>
          ) : concluido ? (
            <div className="checkout-sucesso" role="status">
              <FaCheckCircle aria-hidden="true" />
              <p className="checkout-etapa">PAGAMENTO</p>
              <h1>Pagamento confirmado na divisÃ£o</h1>
              <p>O status foi atualizado na divisÃ£o. A confirmaÃ§Ã£o da transferÃªncia depende da instituiÃ§Ã£o financeira.</p>
              <button type="button" className="checkout-botao checkout-botao-principal" onClick={() => navigate(`/detalhedivisao/${grupo?.gru_id ?? id}`)}>
                Voltar para a divisÃ£o
              </button>
            </div>
          ) : salvando ? (
            <div className="checkout-processando" role="status" aria-live="polite">
              <span className="checkout-spinner" aria-hidden="true" />
              <p className="checkout-etapa">PAGAMENTO</p>
              <h1>Processando pagamento...</h1>
              <p>Estamos atualizando o status da sua participaÃ§Ã£o.</p>
            </div>
          ) : (
            <>
              <div className="checkout-cabecalho">
                <p className="checkout-etapa">PAGAMENTO</p>
                <h1>Finalize seu pagamento</h1>
                <p>Informe os dados de cobranÃ§a e escolha uma forma de pagamento.</p>
              </div>

              <div className="checkout-aviso" role="note">
                <FaShieldAlt aria-hidden="true" />
                <span>O status da sua participaÃ§Ã£o serÃ¡ atualizado apÃ³s a confirmaÃ§Ã£o.</span>
              </div>

              <form onSubmit={finalizarPagamento}>
                <div className="checkout-secao">
                  <h2><FaUser aria-hidden="true" /> IdentificaÃ§Ã£o</h2>
                  <label className="checkout-campo">
                    <span>Nome completo</span>
                    <input autoComplete="name" value={nome} onChange={(event) => setNome(event.target.value)} placeholder="Como aparece no documento" required />
                  </label>
                  <label className="checkout-campo">
                    <span>CPF</span>
                    <input inputMode="numeric" autoComplete="off" value={cpf} onChange={(event) => setCpf(formatCPF(event.target.value))} placeholder="000.000.000-00" maxLength={14} required />
                  </label>
                </div>

                <div className="checkout-secao">
                  <h2><FaMapMarkerAlt aria-hidden="true" /> EndereÃ§o de cobranÃ§a</h2>
                  <div className="checkout-grade checkout-grade-cep">
                    <label className="checkout-campo">
                      <span>CEP</span>
                      <input inputMode="numeric" autoComplete="postal-code" value={cep} onChange={(event) => setCep(formatarCep(event.target.value))} placeholder="00000-000" maxLength={9} required />
                    </label>
                    <label className="checkout-campo checkout-campo-endereco">
                      <span>EndereÃ§o</span>
                      <input autoComplete="street-address" value={endereco} onChange={(event) => setEndereco(event.target.value)} placeholder="Rua ou avenida" required />
                    </label>
                  </div>
                  <div className="checkout-grade checkout-grade-numero">
                    <label className="checkout-campo">
                      <span>NÃºmero</span>
                      <input value={numero} onChange={(event) => setNumero(event.target.value)} placeholder="NÂº" required />
                    </label>
                    <label className="checkout-campo">
                      <span>Complemento <small>(opcional)</small></span>
                      <input value={complemento} onChange={(event) => setComplemento(event.target.value)} placeholder="Apto., bloco..." />
                    </label>
                    <label className="checkout-campo">
                      <span>Bairro</span>
                      <input autoComplete="address-level3" value={bairro} onChange={(event) => setBairro(event.target.value)} required />
                    </label>
                  </div>
                  <div className="checkout-grade checkout-grade-cidade">
                    <label className="checkout-campo">
                      <span>Cidade</span>
                      <input autoComplete="address-level2" value={cidade} onChange={(event) => setCidade(event.target.value)} required />
                    </label>
                    <label className="checkout-campo checkout-campo-estado">
                      <span>Estado</span>
                      <input autoComplete="address-level1" value={estado} onChange={(event) => setEstado(event.target.value.toUpperCase().slice(0, 2))} placeholder="UF" maxLength={2} required />
                    </label>
                  </div>
                </div>

                <div className="checkout-secao checkout-forma-secao">
                  <h2>Forma de pagamento</h2>
                  <div className="checkout-formas" role="radiogroup" aria-label="Forma de pagamento">
                    <button type="button" className={`checkout-forma ${formaPagamento === "pix" ? "selecionada" : ""}`} onClick={() => setFormaPagamento("pix")} aria-pressed={formaPagamento === "pix"}>
                      <FaQrcode aria-hidden="true" /> Pix <small>Pagamento instantÃ¢neo</small>
                    </button>
                    <button type="button" className={`checkout-forma ${formaPagamento === "cartao" ? "selecionada" : ""}`} onClick={() => setFormaPagamento("cartao")} aria-pressed={formaPagamento === "cartao"}>
                      <FaCreditCard aria-hidden="true" /> CartÃ£o <small>CrÃ©dito</small>
                    </button>
                  </div>

                  {formaPagamento === "pix" ? (
                    <div className="checkout-pix">
                      <div className="checkout-qr">
                        <QRCode value={codigoPagamento} size={176} />
                        <span>QR Code</span>
                      </div>
                      <p>A confirmaÃ§Ã£o da transferÃªncia depende da instituiÃ§Ã£o financeira.</p>
                      <button type="button" className="checkout-copiar-pix" onClick={() => void copiarCodigoPagamento()}>{copiado ? "CÃ³digo copiado" : "Copiar cÃ³digo"}</button>
                    </div>
                  ) : (
                    <div className="checkout-cartao">
                      <label className="checkout-campo">
                        <span>NÃºmero do cartÃ£o</span>
                        <input inputMode="numeric" autoComplete="off" value={numeroCartao} onChange={(event) => setNumeroCartao(formatarNumeroCartao(event.target.value))} placeholder="0000 0000 0000 0000" maxLength={19} />
                      </label>
                      <label className="checkout-campo">
                        <span>Nome impresso no cartÃ£o</span>
                        <input autoComplete="off" value={titularCartao} onChange={(event) => setTitularCartao(event.target.value)} placeholder="NOME DO TITULAR" />
                      </label>
                      <div className="checkout-grade checkout-grade-cartao">
                        <label className="checkout-campo">
                          <span>Validade</span>
                          <input inputMode="numeric" autoComplete="off" value={validade} onChange={(event) => setValidade(formatarValidade(event.target.value))} placeholder="MM/AA" maxLength={5} />
                        </label>
                        <label className="checkout-campo">
                          <span>CVV</span>
                          <input inputMode="numeric" autoComplete="off" value={cvv} onChange={(event) => setCvv(event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="000" maxLength={4} />
                        </label>
                      </div>
                      <p className="checkout-nota-cartao">A confirmaÃ§Ã£o do pagamento depende da instituiÃ§Ã£o financeira.</p>
                    </div>
                  )}
                </div>

                {erro && <p className="checkout-erro-inline" role="alert">{erro}</p>}
                <button type="submit" className="checkout-botao checkout-botao-principal" disabled={salvando}>
                  <FaLock aria-hidden="true" /> Registrar pagamento â€” {formatarBRL(valorFinal)}
                </button>
                <p className="checkout-rodape-seguro"><FaShieldAlt aria-hidden="true" /> CPF, endereÃ§o e dados do cartÃ£o nÃ£o sÃ£o enviados ao servidor.</p>
              </form>
            </>
          )}
        </div>

        <aside className="checkout-card checkout-resumo">
          <p className="checkout-resumo-label">RESUMO DO PEDIDO</p>
          <h2>{nomeGrupo}</h2>
          <div className="checkout-resumo-linha"><span>Valor total da divisÃ£o</span><strong>{formatarBRL(totalDivisao)}</strong></div>
          <div className="checkout-resumo-linha"><span>Participantes</span><strong>{quantidadeParticipantes}</strong></div>
          <div className="checkout-resumo-linha"><span>Sua parte</span><strong>{formatarBRL(valorDaParte)}</strong></div>
          <div className="checkout-resumo-linha"><span>Taxa de serviÃ§o</span><strong>{formatarBRL(semValorAPagar ? 0 : TAXA_SERVICO)}</strong></div>
          <div className="checkout-resumo-total"><span>Total a pagar</span><strong>{formatarBRL(valorFinal)}</strong></div>
          <p className="checkout-resumo-nota">A confirmaÃ§Ã£o do recebimento depende da instituiÃ§Ã£o financeira.</p>
        </aside>
      </div>
    </main>
  );
}
