import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import "../css/DetalheDivisÃ£o.css";
import "../css/Global.css";
import { LoadingScreen } from "../components/LoadingScreen";
import BtnClose from "../components/btnClose";
import { gerarSenhaGrupo } from "../utils/senhaConvite";
import Swal from "sweetalert2";
import "../css/sweetAlert/sweetAlert.css";
import {
  FaPlay,
  FaCar,
  FaHouseUser,
  FaEllipsisH,
  FaEye,
  FaEyeSlash,
  FaLink,
  FaLock,
  FaCreditCard,
  FaComments,
  FaCheckCircle,
  FaPlus,
  FaUpload,
  FaTimes,
} from "react-icons/fa";
import QRCode from "react-qr-code";

const API_BASE_URL = (
  ((import.meta.env.VITE_API_URL || "https://divideaquiclone-nuvv88e2e-t-este2.vercel.app").replace(/\/+$/, ""))
).replace(/\/$/, "");

type Usuario = {
  usu_id: number | string;
  usu_nome: string;
  usu_foto?: string | null;
};

type DespesaGrupo = {
  ite_id: number;
  ite_nome: string;
  ite_valor: string | number;
  ite_nota_fiscal?: string | null;
  ite_criador_id?: number | string | null;
  registradoPor?: Usuario | null;
  rateios?: RateioDespesa[];
  item_rateio?: RateioDespesa[];
  item_usuario?: Array<{ usu_id: number | string }>;
};

type RateioDespesa = {
  usu_id: number | string;
  itr_valor: string | number;
  usuario?: Usuario | null;
};

type ModoRateio = "igual" | "valor" | "percentual";
type MembroRateio = { id: string; nome: string };

type PagamentoGrupo = {
  men_id: number;
  usu_id: number | string;
  men_status_pag: string;
  men_valor: string | number;
  men_valor_pago: string | number;
  men_valor_devido?: string | number;
};

type Grupo = {
  gru_id: number;
  gru_num_part?: number | null;
  gru_nome?: string | null;
  gru_descricao?: string | null;
  gru_icone?: string | null;
  gru_cor?: string | null;
  gru_visibilidade?: boolean | null;
  gru_criador_id?: number | null;
  gru_criador_nome?: string | null;
  criador?: Usuario | null;
  categoria?: { cat_nome: string } | null;
  mensalidade?: { men_valor?: string | number | null; men_divisao?: "Igualitaria" | "Personalizada" | null } | null;
  stream?: { str_valor?: string | number | null } | Array<{ str_valor?: string | number | null }> | null;
  cat_id?: number;
  item?: DespesaGrupo[];
  pagamentos?: PagamentoGrupo[];
  participacoes?: Array<{
    usu_id: number | string;
    usuario?: Usuario | null;
  }>;
};

type SolicitacaoParticipacao = {
  sol_id: number;
  status: string;
  usuario: {
    usu_id: string;
    usu_nome: string;
    usu_foto?: string | null;
  };
};

const formatarBRL = (valor: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor);

const repartirCentavosUI = (totalCentavos: number, membros: MembroRateio[]) => {
  const ordenados = [...membros].sort((a, b) => {
    const idA = BigInt(a.id);
    const idB = BigInt(b.id);
    return idA < idB ? -1 : idA > idB ? 1 : 0;
  });
  if (ordenados.length === 0) return {};
  const base = Math.floor(totalCentavos / ordenados.length);
  let restantes = totalCentavos % ordenados.length;
  return Object.fromEntries(ordenados.map(({ id }) => [id, base + (restantes-- > 0 ? 1 : 0)]));
};

const valoresRateioIniciais = (modo: ModoRateio, total: number, membros: MembroRateio[]) => {
  if (modo === "igual") return {};
  if (modo === "valor") {
    const valores = repartirCentavosUI(Math.round(total * 100), membros);
    return Object.fromEntries(Object.entries(valores).map(([id, centavos]) => [id, (centavos / 100).toFixed(2)]));
  }
  const percentuais = repartirCentavosUI(10000, membros);
  return Object.fromEntries(Object.entries(percentuais).map(([id, pontos]) => [id, (pontos / 100).toFixed(2)]));
};

const calcularRateiosUI = (
  total: number,
  membros: MembroRateio[],
  modo: ModoRateio,
  valores: Record<string, string>,
): Array<{ usu_id: string; valor: number }> | null => {
  const totalCentavos = Math.round(total * 100);
  if (totalCentavos <= 0 || membros.length === 0) return null;

  if (modo === "igual") {
    const rateios = repartirCentavosUI(totalCentavos, membros);
    return membros.map(({ id }) => ({ usu_id: id, valor: (rateios[id] ?? 0) / 100 }));
  }

  if (modo === "valor") {
    const rateios = membros.map(({ id }) => {
      const valor = valores[id]?.trim() ? Number(valores[id]) : Number.NaN;
      return { usu_id: id, centavos: Number.isFinite(valor) && valor >= 0 ? Math.round(valor * 100) : -1 };
    });
    if (rateios.some(({ centavos }) => centavos < 0) || rateios.reduce((soma, item) => soma + item.centavos, 0) !== totalCentavos) return null;
    return rateios.map(({ usu_id, centavos }) => ({ usu_id, valor: centavos / 100 }));
  }

  const rateiosPercentuais = membros.map(({ id }) => {
    const percentual = valores[id]?.trim() ? Number(valores[id]) : Number.NaN;
    return { usu_id: id, pontos: Number.isFinite(percentual) && percentual >= 0 ? Math.round(percentual * 100) : -1 };
  });
  if (rateiosPercentuais.some(({ pontos }) => pontos < 0) || rateiosPercentuais.reduce((soma, item) => soma + item.pontos, 0) !== 10000) return null;

  const calculados = rateiosPercentuais.map((item) => {
    const valorExato = totalCentavos * item.pontos / 10000;
    return { ...item, centavos: Math.floor(valorExato), resto: valorExato - Math.floor(valorExato) };
  });
  let restantes = totalCentavos - calculados.reduce((soma, item) => soma + item.centavos, 0);
  const ordemRestos = [...calculados].sort((a, b) => b.resto - a.resto || (BigInt(a.usu_id) < BigInt(b.usu_id) ? -1 : 1));
  for (let indice = 0; indice < restantes; indice += 1) ordemRestos[indice].centavos += 1;
  const porUsuario = new Map(calculados.map((item) => [item.usu_id, item.centavos]));
  return membros.map(({ id }) => ({ usu_id: id, valor: (porUsuario.get(id) ?? 0) / 100 }));
};

const converterRateioInputs = (
  proximoModo: ModoRateio,
  total: number,
  membros: MembroRateio[],
  modoAtual: ModoRateio,
  valoresAtuais: Record<string, string>,
) => {
  if (proximoModo === "igual") return {};
  const rateiosAtuais = calcularRateiosUI(total, membros, modoAtual, valoresAtuais);
  if (!rateiosAtuais) return valoresRateioIniciais(proximoModo, total, membros);
  if (proximoModo === "valor") {
    return Object.fromEntries(rateiosAtuais.map(({ usu_id, valor }) => [usu_id, valor.toFixed(2)]));
  }

  const totalCentavos = Math.round(total * 100);
  if (totalCentavos <= 0) return valoresRateioIniciais(proximoModo, total, membros);
  const pontosCalculados = rateiosAtuais.map((rateio) => {
    const exato = Math.round(rateio.valor * 100) * 10000 / totalCentavos;
    return { id: rateio.usu_id, pontos: Math.floor(exato), resto: exato - Math.floor(exato) };
  });
  let restantes = 10000 - pontosCalculados.reduce((soma, item) => soma + item.pontos, 0);
  const ordemRestos = [...pontosCalculados].sort((a, b) => b.resto - a.resto || (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
  for (let indice = 0; indice < restantes; indice += 1) ordemRestos[indice].pontos += 1;
  return Object.fromEntries(pontosCalculados.map(({ id, pontos }) => [id, (pontos / 100).toFixed(2)]));
};

function RateioDespesaEditor({
  membros,
  total,
  modo,
  setModo,
  valores,
  setValores,
  prefixo,
}: {
  membros: MembroRateio[];
  total: number;
  modo: ModoRateio;
  setModo: (modo: ModoRateio) => void;
  valores: Record<string, string>;
  setValores: (valores: Record<string, string>) => void;
  prefixo: string;
}) {
  const rateios = calcularRateiosUI(total, membros, modo, valores);
  const totalCentavos = Math.round(total * 100);
  const exibicao = rateios ?? (modo === "igual" ? membros.map(({ id }) => {
    const partes = repartirCentavosUI(totalCentavos, membros);
    return { usu_id: id, valor: (partes[id] ?? 0) / 100 };
  }) : []);
  const somaValores = modo === "valor"
    ? membros.reduce((soma, membro) => soma + (Number.isFinite(Number(valores[membro.id])) ? Math.round(Number(valores[membro.id]) * 100) : 0), 0)
    : null;
  const somaPercentual = modo === "percentual"
    ? membros.reduce((soma, membro) => soma + (Number.isFinite(Number(valores[membro.id])) ? Number(valores[membro.id]) : 0), 0)
    : null;

  return (
    <div className="rateio-editor">
      <label className="rateio-modo-label" htmlFor={`${prefixo}-modo`}>Dividir esta despesa</label>
      <select
        id={`${prefixo}-modo`}
        value={modo}
        onChange={(event) => {
          const proximo = event.target.value as ModoRateio;
          setModo(proximo);
          setValores(converterRateioInputs(proximo, total, membros, modo, valores));
        }}
      >
        <option value="igual">Igual para todos</option>
        <option value="valor">Definir valor por pessoa</option>
        <option value="percentual">Definir percentual por pessoa</option>
      </select>

      <div className="rateio-membros">
        {membros.map((membro) => {
          const rateio = exibicao.find((item) => item.usu_id === membro.id);
          const percentualCalculado = totalCentavos > 0 && rateio
            ? (rateio.valor * 100 / total).toFixed(2)
            : "0,00";
          return (
            <label className="rateio-membro" key={`${prefixo}-${membro.id}`}>
              <span>{membro.nome}</span>
              {modo === "valor" ? (
                <span className="rateio-campo">
                  <b>R$</b>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={valores[membro.id] ?? ""}
                    onChange={(event) => setValores({ ...valores, [membro.id]: event.target.value })}
                    aria-label={`Valor da despesa para ${membro.nome}`}
                    required
                  />
                </span>
              ) : modo === "percentual" ? (
                <span className="rateio-campo">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={valores[membro.id] ?? ""}
                    onChange={(event) => setValores({ ...valores, [membro.id]: event.target.value })}
                    aria-label={`Percentual da despesa para ${membro.nome}`}
                    required
                  />
                  <b>%</b>
                </span>
              ) : (
                <strong>{formatarBRL(rateio?.valor ?? 0)}</strong>
              )}
              {modo !== "igual" && rateio && (
                <small>{formatarBRL(rateio.valor)} ({percentualCalculado}%)</small>
              )}
            </label>
          );
        })}
      </div>
      <p className={`rateio-validacao ${rateios ? "valido" : "invalido"}`} aria-live="polite">
        {modo === "valor"
          ? `DistribuÃ­do: ${formatarBRL((somaValores ?? 0) / 100)} de ${formatarBRL(total)}${rateios ? "" : " â€” ajuste os valores para fechar a soma."}`
          : modo === "percentual"
            ? `Percentuais: ${(somaPercentual ?? 0).toFixed(2)}% de 100%${rateios ? "" : " â€” ajuste os percentuais para fechar 100%."}`
            : `Total distribuÃ­do: ${formatarBRL(total)}.`}
      </p>
    </div>
  );
}

const lerImagemComoDataUrl = (arquivo: File) => new Promise<string>((resolve, reject) => {
  const leitor = new FileReader();
  leitor.onload = () => typeof leitor.result === "string"
    ? resolve(leitor.result)
    : reject(new Error("NÃ£o foi possÃ­vel ler a imagem."));
  leitor.onerror = () => reject(new Error("NÃ£o foi possÃ­vel ler a imagem."));
  leitor.readAsDataURL(arquivo);
});

const obterIcone = (nomeCategoria?: string | null, icone?: string | null) => {
  const valor = `${icone ?? ""} ${nomeCategoria ?? ""}`.toLowerCase();

  if (valor.includes("stream")) return <FaPlay />;
  if (valor.includes("viag")) return <FaCar />;
  if (
    valor.includes("desp") ||
    valor.includes("domest") ||
    valor.includes("custo")
  ) {
    return <FaHouseUser />;
  }
  return <FaEllipsisH />;
};

export function DetalheDivisÃ£o() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [grupo, setGrupo] = useState<Grupo | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [copiado, setCopiado] = useState<
    "" | "pagamento" | "convite" | "senha"
  >("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoParticipacao[]>(
    [],
  );
  const [, setSolicitacoesCarregando] = useState(false);
  const [mostrarFormularioDespesa, setMostrarFormularioDespesa] = useState(false);
  const [nomeDespesa, setNomeDespesa] = useState("");
  const [valorDespesa, setValorDespesa] = useState("");
  const [comprovanteDespesa, setComprovanteDespesa] = useState<File | null>(null);
  const [previewComprovante, setPreviewComprovante] = useState("");
  const [erroDespesa, setErroDespesa] = useState("");
  const [enviandoDespesa, setEnviandoDespesa] = useState(false);
  const [imagemVisualizada, setImagemVisualizada] = useState("");
  const [modoRateioNovo, setModoRateioNovo] = useState<ModoRateio>("igual");
  const [valoresRateioNovo, setValoresRateioNovo] = useState<Record<string, string>>({});
  const [despesaEditando, setDespesaEditando] = useState<number | null>(null);
  const [modoRateioEdicao, setModoRateioEdicao] = useState<ModoRateio>("valor");
  const [valoresRateioEdicao, setValoresRateioEdicao] = useState<Record<string, string>>({});
  const [salvandoRateio, setSalvandoRateio] = useState(false);

  const buscarGrupo = useCallback(
    async (silencioso = false) => {
      if (!silencioso) {
        setCarregando(true);
        setErro("");
      }

      try {
        const resposta = await fetch(`${API_BASE_URL}/grupos/${id}`, {
          headers: user?.token
            ? { Authorization: `Bearer ${user.token}` }
            : undefined,
        });

        if (!resposta.ok) {
          throw new Error(`Erro ${resposta.status} ao buscar a divisÃ£o.`);
        }

        const dados: Grupo = await resposta.json();
        setGrupo(dados);
      } catch (error) {
        if (!silencioso) {
          setErro(error instanceof Error ? error.message : "Erro ao buscar.");
          setGrupo(null);
        }
      } finally {
        if (!silencioso) setCarregando(false);
      }
    },
    [id, user],
  );

  useEffect(() => {
    let ativo = true;

    async function carregarGrupo() {
      try {
        const resposta = await fetch(`${API_BASE_URL}/grupos/${id}`, {
          headers: user?.token
            ? { Authorization: `Bearer ${user.token}` }
            : undefined,
        });

        if (!resposta.ok) {
          throw new Error(`Erro ${resposta.status} ao buscar a divisÃ£o.`);
        }

        const dados: Grupo = await resposta.json();
        if (ativo) setGrupo(dados);
      } catch (error) {
        if (ativo) {
          setErro(error instanceof Error ? error.message : "Erro ao buscar.");
          setGrupo(null);
        }
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    void carregarGrupo();

    return () => {
      ativo = false;
    };
  }, [id, user]);

  const souLider =
    grupo != null &&
    String(grupo.criador?.usu_id ?? grupo.gru_criador_id ?? "") ===
      String(user?.dbId ?? user?.id ?? "");

  const podeVerSolicitacoes =
    !!grupo && !!id && souLider && grupo.gru_visibilidade === false;
  const solicitacoesVisiveis = podeVerSolicitacoes ? solicitacoes : [];

  useEffect(() => {
    if (!podeVerSolicitacoes || !id) return;

    let ativo = true;

    async function carregarSolicitacoes() {
      try {
        const resposta = await fetch(
          `${API_BASE_URL}/grupos/${id}/solicitacoes`,
          {
            headers: user?.token
              ? { Authorization: `Bearer ${user.token}` }
              : undefined,
          },
        );

        if (!resposta.ok) return;

        const dados = await resposta.json();
        if (ativo) setSolicitacoes(dados.solicitacoes ?? []);
      } catch (error) {
        console.error(error);
      } finally {
        if (ativo) setSolicitacoesCarregando(false);
      }
    }

    void carregarSolicitacoes();

    return () => {
      ativo = false;
    };
  }, [podeVerSolicitacoes, id, user?.token]);

  const responderSolicitacao = async (
    solId: number,
    acao: "aprovar" | "rejeitar",
  ) => {
    try {
      const resposta = await fetch(
        `${API_BASE_URL}/grupos/${id}/solicitacoes/${solId}/${acao}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(user?.token ? { Authorization: `Bearer ${user.token}` } : {}),
          },
        },
      );

      const data = await resposta.json().catch(() => ({}));

      if (!resposta.ok) {
        throw new Error(data.erro || "Erro ao responder a solicitaÃ§Ã£o.");
      }

      Swal.fire({
        title:
          acao === "aprovar"
            ? "Participante adicionado!"
            : "SolicitaÃ§Ã£o recusada",
        text: data.mensagem || "",
        icon: acao === "aprovar" ? "success" : "info",
        confirmButtonText: "OK",
        customClass: {
          icon: "meu-icone-verde",
          confirmButton: "meu-botao-verde",
        },
      });

      setSolicitacoes((lista) => lista.filter((s) => s.sol_id !== solId));
      void buscarGrupo(true);
    } catch (error) {
      Swal.fire({
        title: "Erro",
        text:
          error instanceof Error
            ? error.message
            : "NÃ£o foi possÃ­vel responder a solicitaÃ§Ã£o.",
        icon: "error",
        confirmButtonText: "Entendi",
        customClass: {
          icon: "meu-icone-verde",
          confirmButton: "meu-botao-verde",
        },
      });
    }
  };

  const copiar = async (
    texto: string,
    tipo: "pagamento" | "convite" | "senha",
  ) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(tipo);
      setTimeout(() => setCopiado(""), 2000);
    } catch (error) {
      console.error(error);
    }
  };

  const selecionarComprovanteDespesa = async (arquivo: File | null) => {
    setErroDespesa("");
    if (!arquivo) {
      setComprovanteDespesa(null);
      setPreviewComprovante("");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(arquivo.type)) {
      setErroDespesa("Escolha uma imagem JPG, PNG ou WebP.");
      return;
    }
    if (arquivo.size > 3 * 1024 * 1024) {
      setErroDespesa("A imagem deve ter no mÃ¡ximo 3 MB.");
      return;
    }
    try {
      setComprovanteDespesa(arquivo);
      setPreviewComprovante(await lerImagemComoDataUrl(arquivo));
    } catch (error) {
      setComprovanteDespesa(null);
      setPreviewComprovante("");
      setErroDespesa(error instanceof Error ? error.message : "NÃ£o foi possÃ­vel ler a imagem.");
    }
  };

  const enviarDespesa = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErroDespesa("");
    if (!user?.token) {
      setErroDespesa("Entre na sua conta para adicionar uma despesa.");
      return;
    }

    const valor = Number(valorDespesa.replace(",", "."));
    if (!nomeDespesa.trim() || !Number.isFinite(valor) || valor <= 0) {
      setErroDespesa("Informe o nome e um valor maior que zero.");
      return;
    }
    const rateios = rateioPersonalizado
      ? calcularRateiosUI(valor, membrosRateio, modoRateioNovo, valoresRateioNovo)
      : null;
    if (rateioPersonalizado && !rateios) {
      setErroDespesa(modoRateioNovo === "percentual"
        ? "Os percentuais precisam somar exatamente 100%."
        : "A soma das parcelas precisa ser igual ao valor da despesa.");
      return;
    }

    setEnviandoDespesa(true);
    try {
      const resposta = await fetch(`${API_BASE_URL}/grupos/${grupo?.gru_id}/despesas`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          ite_nome: nomeDespesa.trim(),
          ite_valor: valor,
          ite_nota_fiscal: comprovanteDespesa ? await lerImagemComoDataUrl(comprovanteDespesa) : null,
          ...(rateioPersonalizado ? { rateios } : {}),
        }),
      });
      const dados: {
        erro?: string;
        despesa?: DespesaGrupo;
        totalDivisao?: number;
        pagamentos?: PagamentoGrupo[];
      } = await resposta.json().catch(() => ({}));
      if (!resposta.ok || !dados.despesa) {
        throw new Error(dados.erro || "NÃ£o foi possÃ­vel adicionar a despesa.");
      }

      setGrupo((atual) => atual
        ? {
            ...atual,
            item: [...(atual.item ?? []), dados.despesa as DespesaGrupo],
            mensalidade: {
              ...(atual.mensalidade ?? {}),
              men_valor: dados.totalDivisao ?? atual.mensalidade?.men_valor,
            },
            pagamentos: dados.pagamentos ?? atual.pagamentos,
          }
        : atual);
      setNomeDespesa("");
      setValorDespesa("");
      setComprovanteDespesa(null);
      setPreviewComprovante("");
      setModoRateioNovo("igual");
      setValoresRateioNovo({});
      setMostrarFormularioDespesa(false);
      void buscarGrupo(true);
    } catch (error) {
      setErroDespesa(error instanceof Error ? error.message : "NÃ£o foi possÃ­vel adicionar a despesa.");
    } finally {
      setEnviandoDespesa(false);
    }
  };

  const iniciarEdicaoRateio = (despesa: DespesaGrupo) => {
    const atuais = despesa.rateios ?? despesa.item_rateio ?? [];
    const rateiosPorUsuario = new Map(atuais.map((rateio) => [String(rateio.usu_id), Number(rateio.itr_valor)]));
    let iniciais: Record<string, string>;

    if (atuais.length > 0) {
      iniciais = Object.fromEntries(membrosRateio.map(({ id }) => [id, (rateiosPorUsuario.get(id) ?? 0).toFixed(2)]));
    } else {
      const idsResponsaveis = despesa.item_usuario?.length
        ? new Set(despesa.item_usuario.map(({ usu_id }) => String(usu_id)))
        : new Set(membrosRateio.map(({ id }) => id));
      const responsaveis = membrosRateio.filter(({ id }) => idsResponsaveis.has(id));
      const valoresIguais = repartirCentavosUI(Math.round(Number(despesa.ite_valor) * 100), responsaveis);
      iniciais = Object.fromEntries(membrosRateio.map(({ id }) => [id, ((valoresIguais[id] ?? 0) / 100).toFixed(2)]));
    }

    setErroDespesa("");
    setModoRateioEdicao("valor");
    setValoresRateioEdicao(iniciais);
    setDespesaEditando(despesa.ite_id);
  };

  const salvarEdicaoRateio = async (event: FormEvent<HTMLFormElement>, despesa: DespesaGrupo) => {
    event.preventDefault();
    setErroDespesa("");
    if (!user?.token || !grupo) {
      setErroDespesa("Entre na sua conta para editar a divisÃ£o da despesa.");
      return;
    }

    const rateios = calcularRateiosUI(Number(despesa.ite_valor), membrosRateio, modoRateioEdicao, valoresRateioEdicao);
    if (!rateios) {
      setErroDespesa(modoRateioEdicao === "percentual"
        ? "Os percentuais precisam somar exatamente 100%."
        : "A soma das parcelas precisa ser igual ao valor da despesa.");
      return;
    }

    setSalvandoRateio(true);
    try {
      const resposta = await fetch(`${API_BASE_URL}/grupos/${grupo.gru_id}/despesas/${despesa.ite_id}/rateio`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${user.token}` },
        body: JSON.stringify({ rateios }),
      });
      const dados: { erro?: string; rateios?: RateioDespesa[] } = await resposta.json().catch(() => ({}));
      if (!resposta.ok || !dados.rateios) {
        throw new Error(dados.erro || "NÃ£o foi possÃ­vel atualizar a divisÃ£o da despesa.");
      }
      setGrupo((atual) => atual ? {
        ...atual,
        item: (atual.item ?? []).map((item) => item.ite_id === despesa.ite_id
          ? { ...item, rateios: dados.rateios, item_rateio: dados.rateios }
          : item),
      } : atual);
      setDespesaEditando(null);
      void buscarGrupo(true);
    } catch (error) {
      setErroDespesa(error instanceof Error ? error.message : "NÃ£o foi possÃ­vel atualizar a divisÃ£o.");
    } finally {
      setSalvandoRateio(false);
    }
  };

  const relatarProblema = async () => {
    const result = await Swal.fire({
      title: "Relatar problema",
      input: "textarea",
      inputLabel: "Descreva a irregularidade encontrada",
      inputPlaceholder: "Conte o que aconteceu...",
      showCancelButton: true,
      confirmButtonText: "Enviar",
      cancelButtonText: "Cancelar",
      customClass: {
        confirmButton: "btn-salvar",
        cancelButton: "btn-cancelar",
      },
      showLoaderOnConfirm: true,
      inputValidator: (valor) => {
        const v = valor?.trim() ?? "";
        if (!v) return "VocÃª precisa descrever o problema.";
        if (v.length < 10)
          return "Descreva o problema com pelo menos 10 caracteres.";
        return null;
      },
      preConfirm: async (valor) => {
        // Sem endpoint no backend por enquanto: apenas confirma o relato.
        console.log("Relato de problema:", valor.trim());
        return valor.trim();
      },
      allowOutsideClick: () => !Swal.isLoading(),
    });

    if (result.isConfirmed) {
      Swal.fire({
        icon: "success",
        title: "Problema relatado!",
        text: "Recebemos o seu relato e ele serÃ¡ analisado pela nossa equipe.",
        timer: 1800,
        showConfirmButton: false,
      });
    }
  };

  if (carregando) {
    return <LoadingScreen forcar />;
  }

  if (erro || !grupo) {
    return (
      <div className="detalheDivisao-bg">
        <p role="alert">{erro || "DivisÃ£o nÃ£o encontrada."}</p>
      </div>
    );
  }

  const participantes = (grupo.participacoes ?? []).map((p) => ({
    id: p.usuario?.usu_id ?? p.usu_id,
    nome: p.usuario?.usu_nome || `UsuÃ¡rio ${p.usu_id}`,
    foto: p.usuario?.usu_foto,
  }));
  const participaDoGrupo = souLider || participantes.some(
    (participante) => String(participante.id) === String(user?.dbId ?? user?.id ?? ""),
  );
  const membrosRateio: MembroRateio[] = participantes.map((participante) => ({
    id: String(participante.id),
    nome: participante.nome,
  }));
  const rateioPersonalizado = grupo.mensalidade?.men_divisao === "Personalizada";

  const valorItens = (grupo.item ?? []).reduce(
    (total, item) => total + Number(item.ite_valor || 0),
    0,
  );

  const dadosStreaming = Array.isArray(grupo.stream)
    ? grupo.stream[0]
    : grupo.stream;
  const valorTotal =
    dadosStreaming?.str_valor != null
      ? Number(dadosStreaming.str_valor)
      : grupo.mensalidade?.men_valor != null
        ? Number(grupo.mensalidade.men_valor)
        : valorItens;

  const quantidadeParticipantes = participantes.length || Math.max(1, grupo.gru_num_part ?? 1);
  const valorPorPessoa = valorTotal / quantidadeParticipantes;

  const nomeGrupo =
    grupo.gru_nome?.trim() ||
    `${grupo.categoria?.cat_nome || "DivisÃ£o"} ${grupo.gru_id}`;

  const idLider = grupo.criador?.usu_id ?? grupo.gru_criador_id;

  const nomeLider =
    grupo.criador?.usu_nome || grupo.gru_criador_nome || "Criador da divisÃ£o";

  const pagamentoAtual = grupo.pagamentos?.find(
    (pagamento) => String(pagamento.usu_id) === String(user?.dbId ?? user?.id ?? ""),
  );
  const pagamentoConcluido = pagamentoAtual?.men_status_pag?.toLowerCase() === "pago";

  const ehStreaming = (grupo.categoria?.cat_nome ?? "")
    .toLowerCase()
    .includes("stream");

  const SITE_URL = "https://divide-aqui.vercel.app";
  const linkPagamento = `${window.location.origin}/pagamento/${grupo.gru_id}`;
  const linkConvite = `${SITE_URL}/convite/${grupo.gru_id}`;

  const textoComoFunciona = ehStreaming
    ? "O lÃ­der assina o plano e paga o valor integral primeiro, anexando o comprovante. Depois, o valor Ã© dividido igualmente entre os participantes, que pagam sua parte pelo link da plataforma."
    : "Pagou uma despesa? Cadastre o gasto. Quem criou a despesa paga o valor integral primeiro e anexa o comprovante. Depois, o sistema divide o valor entre os participantes, que pagarÃ£o sua parte diretamente a quem arcou com o custo.";

  return (
    <>
      <div className="detalheDivisao-bg">
        <div className="card">
          <BtnClose onClick={() => navigate("/historico")} />
          <div className="header"></div>

          <div className="content">
            <div className="topoCard">
              <div
                className="iconApp"
                style={{ backgroundColor: grupo.gru_cor || undefined }}
              >
                {obterIcone(grupo.categoria?.cat_nome, grupo.gru_icone)}
              </div>

              <div className="tituloBloco">
                <h1 className="titulo">{nomeGrupo}</h1>
                <p className="subtitulo">
                  DivisÃ£o criada por{" "}
                  {idLider != null ? (
                    <Link
                      to={`/perfilparticipante/${idLider}`}
                      title={`${nomeLider} - Clique para ver o perfil`}
                    >
                      {nomeLider}
                    </Link>
                  ) : (
                    <span>{nomeLider}</span>
                  )}
                </p>
              </div>

              <div className="infoValor">
                <div className="rotuloValorTotal">Valor total da divisÃ£o</div>
                <div className="valor">{formatarBRL(valorTotal)}</div>
                <div className="vencimento">Vencimento nÃ£o informado</div>
              </div>
            </div>

            <div className="comoFunciona">
              <p>
                <strong>Como funciona:</strong> {textoComoFunciona}
              </p>
            </div>

            {participaDoGrupo && (
              <div className="detalhe-chat-action">
                <Link to={`/meusgrupos?grupo=${grupo.gru_id}`} className="detalhe-chat-button">
                  <FaComments aria-hidden="true" />
                  Conversar com o grupo
                </Link>
              </div>
            )}

            {/* pagamento */}
            <div className="pagamento">
              {pagamentoConcluido ? (
                <div className="pagamento-concluido" role="status">
                  <FaCheckCircle aria-hidden="true" />
                  <div>
                    <span>Pagamento registrado</span>
                    <h3>Tudo certo por aqui!</h3>
                    <p>Sua parte de {formatarBRL(Number(pagamentoAtual?.men_valor_pago ?? 0))} consta como paga nesta divisÃ£o.</p>
                  </div>
                </div>
              ) : (
                <>
              <div className="pagamento-left">
                <div className="pagamento-heard">
                  <div className="pagamento-titulo-box">
                    <h3 className="pagamento-titulo">Link do pagamento</h3>
                    <span className="pagamento-status">DisponÃ­vel</span>
                  </div>
                  <p className="pagamento-subtitulo">
                    Acesse o checkout para pagar sua parte da divisÃ£o.
                  </p>
                </div>
                <div className="pg-input-copiar">
                  <div className="pg-input-incon">
                    <FaLink className="pg-icon" aria-hidden="true" />
                    <input
                      type="text"
                      value={linkPagamento}
                      readOnly
                      className="input-link"
                    />
                  </div>
                  <button
                    type="button"
                    className="pg-btn-copiar"
                    onClick={() => copiar(linkPagamento, "pagamento")}
                  >
                    {copiado === "pagamento" ? "Copiado!" : "Copiar"}
                  </button>
                </div>
                <Link to={`/pagamento/${grupo.gru_id}`} className="pg-btn-pagar">
                  <FaCreditCard aria-hidden="true" /> Ir para pagamento
                </Link>
              </div>
              <div className="pagamento-right">
                <span className="texto-qr-code">Escaneie o QR Code</span>
                <div className="pg-qrcode">
                  <QRCode
                    value={linkPagamento}
                    style={{ width: "100%", height: "100%" }}
                  />
                </div>
              </div>
                </>
              )}
            </div>

            {/* link convidado */}
            <div className="lk-convidado">
              <div className="lkc-left">
                <div className="lkc-heard">
                  <div className="lkc-titulo-box">
                    <h3 className="lkc-titulo">Compartilhar grupo</h3>
                  </div>
                  <p className="lkc-subtitulo">
                    Convide pessoas para participar da divisÃ£o atravÃ©s do link.
                  </p>
                </div>
                <div className="lkc-input-copiar">
                  <div className="lkc-input-incon">
                    <FaLink className="lkc-icon" aria-hidden="true" />
                    <input
                      type="text"
                      value={linkConvite}
                      readOnly
                      className="input-link"
                    />
                  </div>
                  <button
                    type="button"
                    className="lkc-btn-copiar"
                    onClick={() => copiar(linkConvite, "convite")}
                  >
                    {copiado === "convite" ? "Copiado!" : "Copiar"}
                  </button>
                </div>
                {grupo.gru_visibilidade === false && (
                  <div className="lkc-senha">
                    <p className="lkc-senha-titulo">
                      <FaLock aria-hidden="true" /> Grupo privado â€” senha de convite
                    </p>
                    <div className="lkc-senha-linha">
                      <code className="lkc-senha-codigo">
                        {mostrarSenha
                          ? gerarSenhaGrupo(grupo.gru_id)
                          : "â€¢â€¢â€¢â€¢-â€¢â€¢â€¢â€¢"}
                      </code>
                      <div className="lkc-senha-acoes">
                        <button
                          type="button"
                          className="lkc-senha-olho"
                          title={
                            mostrarSenha ? "Esconder senha" : "Mostrar senha"
                          }
                          aria-label={
                            mostrarSenha
                              ? "Esconder senha de convite"
                              : "Mostrar senha de convite"
                          }
                          aria-pressed={mostrarSenha}
                          onClick={() => setMostrarSenha((mostra) => !mostra)}
                        >
                          {mostrarSenha ? <FaEyeSlash /> : <FaEye />}
                        </button>
                        <button
                          type="button"
                          className="lkc-btn-copiar lkc-btn-copiar-senha"
                          onClick={() =>
                            copiar(gerarSenhaGrupo(grupo.gru_id), "senha")
                          }
                        >
                          {copiado === "senha" ? "Copiado!" : "Copiar"}
                        </button>
                      </div>
                    </div>
                    <p className="lkc-senha-ajuda">
                      Quem abrir o link do convite precisa digitar esta senha
                      para entrar. Compartilhe apenas com quem vai participar.
                    </p>
                  </div>
                )}
              </div>
              <div className="lkc-right">
                <p className="lkc-text-rigth">
                  Percebeu alguma irregularidade? Relate o problema para a
                  anÃ¡lise.
                </p>
                <button
                  type="button"
                  className="lkc-rlt-problema"
                  onClick={relatarProblema}
                >
                  Relatar Problema
                </button>
              </div>
            </div>

            <div className="Participantes">
              <div className="Part-cabecalho">
                <h3>Participantes</h3>
                <h3>Pagamento</h3>
                <h3>Status</h3>
              </div>

              {participantes.map((p) => {
                const pagamento = grupo.pagamentos?.find((item) => String(item.usu_id) === String(p.id));
                const pago = pagamento?.men_status_pag.toLowerCase() === "pago";
                const valorPendente = pagamento?.men_valor_devido != null
                  ? Number(pagamento.men_valor_devido)
                  : valorPorPessoa;
                const semValorPendente = !pago && pagamento?.men_valor_devido != null && valorPendente <= 0;
                return (
                <div key={p.id} className="Part-linha">
                  <div className="Part-user">
                    <div className="Part-avatar">
                      {p.foto && (
                        <img
                          src={p.foto}
                          alt={p.nome}
                          style={{
                            width: "100%",
                            height: "100%",
                            borderRadius: "50%",
                            objectFit: "cover",
                          }}
                        />
                      )}
                    </div>
                    <div className="Part-user-info">
                      <strong>{p.nome}</strong>
                      <small>
                        {String(p.id) === String(grupo.criador?.usu_id ?? "")
                          ? "LÃ­der"
                          : "Participante"}
                      </small>
                    </div>
                  </div>

                  <span className="Part-valor">
                    {formatarBRL(pago && pagamento ? Number(pagamento.men_valor_pago) : valorPendente)}
                  </span>

                  <span className={`Part-status ${pago ? "pago" : semValorPendente ? "sem-valor" : "pendente"}`}>
                    {pago ? "Pago" : semValorPendente ? "Sem valor" : "Pendente"}
                  </span>
                </div>
                );
              })}
            </div>

            {!ehStreaming && (
              <section className="despesas-grupo" aria-labelledby="despesas-grupo-titulo">
                <div className="despesas-grupo-cabecalho">
                  <div>
                    <h2 id="despesas-grupo-titulo">Despesas da divisÃ£o</h2>
                    <p>Consulte valores e comprovantes ou registre uma nova despesa.</p>
                  </div>
                  <button
                    type="button"
                    className="despesa-adicionar-botao"
                    onClick={() => {
                      if (!mostrarFormularioDespesa) {
                        setModoRateioNovo("igual");
                        setValoresRateioNovo({});
                      }
                      setMostrarFormularioDespesa((visivel) => !visivel);
                      setErroDespesa("");
                    }}
                    aria-expanded={mostrarFormularioDespesa}
                  >
                    {mostrarFormularioDespesa ? <FaTimes aria-hidden="true" /> : <FaPlus aria-hidden="true" />}
                    {mostrarFormularioDespesa ? "Fechar" : "Adicionar despesa"}
                  </button>
                </div>

                {mostrarFormularioDespesa && (
                  <form className="despesa-formulario" onSubmit={enviarDespesa}>
                    <div className="despesa-formulario-titulo">
                      Despesa {String((grupo.item?.length ?? 0) + 1).padStart(2, "0")}
                    </div>
                    <label>
                      <span>Nome da despesa *</span>
                      <input
                        value={nomeDespesa}
                        onChange={(event) => setNomeDespesa(event.target.value)}
                        maxLength={100}
                        placeholder="Ex.: PedÃ¡gio, hospedagem, gÃ¡s..."
                        required
                      />
                    </label>
                    <label>
                      <span>Valor da despesa *</span>
                      <div className="despesa-valor-input">
                        <b aria-hidden="true">R$</b>
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={valorDespesa}
                          onChange={(event) => setValorDespesa(event.target.value)}
                          placeholder="0,00"
                          required
                        />
                      </div>
                    </label>
                    {rateioPersonalizado && (
                      <RateioDespesaEditor
                        membros={membrosRateio}
                        total={Number(valorDespesa.replace(",", ".")) || 0}
                        modo={modoRateioNovo}
                        setModo={setModoRateioNovo}
                        valores={valoresRateioNovo}
                        setValores={setValoresRateioNovo}
                        prefixo="nova-despesa"
                      />
                    )}
                    <div className="despesa-upload">
                      <span>Foto do comprovante <small>(opcional)</small></span>
                      <label className="despesa-upload-botao" htmlFor="detalhe-comprovante-despesa">
                        <FaUpload aria-hidden="true" />
                        {comprovanteDespesa ? "Trocar comprovante" : "Enviar comprovante"}
                      </label>
                      <input
                        id="detalhe-comprovante-despesa"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        capture="environment"
                        onChange={(event) => void selecionarComprovanteDespesa(event.target.files?.[0] ?? null)}
                      />
                      {comprovanteDespesa && previewComprovante ? (
                        <div className="despesa-arquivo-selecionado">
                          <img src={previewComprovante} alt="PrÃ©via do comprovante anexado" />
                          <span title={comprovanteDespesa.name}>{comprovanteDespesa.name}</span>
                          <button type="button" onClick={() => void selecionarComprovanteDespesa(null)}>Remover</button>
                        </div>
                      ) : (
                        <small className="despesa-ajuda-comprovante">Sem o comprovante, a validaÃ§Ã£o da conta Ã© feita pelos usuÃ¡rios.</small>
                      )}
                    </div>
                    {erroDespesa && <p className="despesa-erro" role="alert">{erroDespesa}</p>}
                    <button type="submit" className="despesa-salvar-botao" disabled={enviandoDespesa}>
                      {enviandoDespesa ? "Salvando despesa..." : "Salvar despesa"}
                    </button>
                  </form>
                )}

                {(grupo.item ?? []).length === 0 ? (
                  <p className="despesas-vazio">Nenhuma despesa adicionada ainda.</p>
                ) : (
                  <div className="despesas-lista">
                    {grupo.item!.map((despesa, indice) => {
                      const rateiosDaDespesa = despesa.rateios ?? despesa.item_rateio ?? [];
                      const rateiosExibidos = rateiosDaDespesa.length > 0
                        ? rateiosDaDespesa.map((rateio) => ({
                            id: String(rateio.usu_id),
                            nome: rateio.usuario?.usu_nome || membrosRateio.find((membro) => membro.id === String(rateio.usu_id))?.nome || `Participante ${rateio.usu_id}`,
                            valor: Number(rateio.itr_valor),
                          }))
                        : [];
                      return (
                        <div className="despesa-item-wrapper" key={despesa.ite_id}>
                          <article className="despesa-card">
                            <div className="despesa-card-info">
                              <strong>{despesa.ite_nome || `Despesa ${String(indice + 1).padStart(2, "0")}`}</strong>
                              <span>Valor registrado por {despesa.registradoPor?.usu_nome || nomeLider}</span>
                            </div>
                            <strong className="despesa-card-valor">{formatarBRL(Number(despesa.ite_valor))}</strong>
                            {despesa.ite_nota_fiscal ? (
                              <button
                                type="button"
                                className="despesa-comprovante-miniatura"
                                onClick={() => setImagemVisualizada(despesa.ite_nota_fiscal || "")}
                                aria-label={`Ver comprovante da despesa ${despesa.ite_nome}`}
                              >
                                <img src={despesa.ite_nota_fiscal} alt={`Comprovante: ${despesa.ite_nome}`} />
                                <span>Ver comprovante</span>
                              </button>
                            ) : (
                              <span className="despesa-sem-comprovante">Sem comprovante</span>
                            )}
                            {rateioPersonalizado && rateiosExibidos.length > 0 && (
                              <div className="despesa-rateio-resumo">
                                <strong>DivisÃ£o:</strong>
                                {rateiosExibidos.map((rateio) => (
                                  <span key={`${despesa.ite_id}-${rateio.id}`}>
                                    {rateio.nome}: {formatarBRL(rateio.valor)} ({(rateio.valor * 100 / Number(despesa.ite_valor)).toFixed(2)}%)
                                  </span>
                                ))}
                              </div>
                            )}
                            {rateioPersonalizado && souLider && (
                              <button
                                type="button"
                                className="despesa-rateio-editar"
                                onClick={() => despesaEditando === despesa.ite_id
                                  ? setDespesaEditando(null)
                                  : iniciarEdicaoRateio(despesa)}
                              >
                                {despesaEditando === despesa.ite_id ? "Fechar divisÃ£o" : "Ajustar divisÃ£o"}
                              </button>
                            )}
                          </article>
                          {despesaEditando === despesa.ite_id && (
                            <form className="despesa-rateio-form" onSubmit={(event) => void salvarEdicaoRateio(event, despesa)}>
                              <h3>DivisÃ£o de {despesa.ite_nome}</h3>
                              <RateioDespesaEditor
                                membros={membrosRateio}
                                total={Number(despesa.ite_valor)}
                                modo={modoRateioEdicao}
                                setModo={setModoRateioEdicao}
                                valores={valoresRateioEdicao}
                                setValores={setValoresRateioEdicao}
                                prefixo={`editar-despesa-${despesa.ite_id}`}
                              />
                              {erroDespesa && <p className="despesa-erro" role="alert">{erroDespesa}</p>}
                              <button type="submit" className="despesa-salvar-botao" disabled={salvandoRateio}>
                                {salvandoRateio ? "Salvando divisÃ£o..." : "Salvar divisÃ£o"}
                              </button>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {imagemVisualizada && (
              <div className="despesa-imagem-overlay" role="dialog" aria-modal="true" aria-label="Comprovante da despesa" onClick={() => setImagemVisualizada("")}>
                <button type="button" className="despesa-imagem-fechar" aria-label="Fechar imagem" onClick={() => setImagemVisualizada("")}>
                  <FaTimes aria-hidden="true" />
                </button>
                <img src={imagemVisualizada} alt="Comprovante ampliado" onClick={(event) => event.stopPropagation()} />
              </div>
            )}

            {souLider &&
              grupo.gru_visibilidade === false &&
              solicitacoesVisiveis.length > 0 && (
                <div className="Participantes Part-solicitacoes">
                  <div className="Part-cabecalho">
                    <h3>
                      SolicitaÃ§Ãµes de participaÃ§Ã£o ({solicitacoesVisiveis.length})
                    </h3>
                  </div>

                  {solicitacoesVisiveis.map((s) => (
                    <div key={s.sol_id} className="Part-linha Part-solicitacao">
                      <div className="Part-user">
                        <div className="Part-avatar">
                          {s.usuario.usu_foto && (
                            <img
                              src={s.usuario.usu_foto}
                              alt={s.usuario.usu_nome}
                              style={{
                                width: "100%",
                                height: "100%",
                                borderRadius: "50%",
                                objectFit: "cover",
                              }}
                            />
                          )}
                        </div>
                        <div className="Part-user-info">
                          <strong>{s.usuario.usu_nome}</strong>
                          <small>Quer participar da divisÃ£o</small>
                        </div>
                      </div>

                      <div className="Part-solicitacao-acoes">
                        <button
                          type="button"
                          className="Part-btn-aceitar"
                          onClick={() =>
                            responderSolicitacao(s.sol_id, "aprovar")
                          }
                        >
                          Aceitar
                        </button>
                        <button
                          type="button"
                          className="Part-btn-recusar"
                          onClick={() =>
                            responderSolicitacao(s.sol_id, "rejeitar")
                          }
                        >
                          Recusar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

            <article className="Historico"></article>
          </div>
        </div>

        <footer className="footer"></footer>
      </div>
    </>
  );
}
