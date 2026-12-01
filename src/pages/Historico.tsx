import { Nav } from "../components/Nav";
import { Footer } from "../components/Footer";
import {
  FiDivideCircle,
  FiAlertTriangle,
  FiUpload,
  FiMoreHorizontal,
  FiLock,
  FiArrowDown,
  FiArrowUp,
} from "react-icons/fi";
import BolinhasBr from "../assets/Imgs/bolinhasBrancas.png";
import "../css/historico.css";
import { useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { FaPlay, FaHouseUser, FaEllipsisH, FaCar } from "react-icons/fa";
import { LoadingScreen } from "../components/LoadingScreen";

type CategoryKey = "streaming" | "viagens" | "despesas" | "outros";

const categoryButtons: Array<{ key: CategoryKey | "all"; label: string; icon: ReactNode }> = [
  { key: "all", label: "Todos", icon: <FaEllipsisH /> },
  { key: "viagens", label: "Viagens", icon: <FaCar /> },
  { key: "streaming", label: "Streamer", icon: <FaPlay /> },
  { key: "despesas", label: "Custos DomÃ©sticos", icon: <FaHouseUser /> },
  { key: "outros", label: "Outros", icon: <FaEllipsisH /> },
];

type DadosStreaming = {
  str_valor?: string | number | null;
  str_plano?: string | null;
  str_telas?: number | null;
};

type BackendGroup = {
  gru_id: number;
  gru_nome?: string | null;
  gru_descricao?: string | null;
  gru_num_part?: number | null;
  gru_num_vagas?: number | null;
  gru_icone?: string | null;
  gru_cor?: string | null;
  gru_visibilidade?: boolean | null;
  gru_criador_id?: number | null;
  gru_criador_nome?: string | null;

  criador?: {
    usu_id: number;
    usu_nome: string;
    usu_foto?: string | null;
  } | null;

  categoria?: {
    cat_id?: number;
    cat_nome: string;
  } | null;

  mensalidade?: {
    men_valor?: string | number | null;
  } | null;

  // Prisma devolve stream[] (mesmo com gru_id Ãºnico).
  stream?: DadosStreaming[] | DadosStreaming | null;

  viagem?: {
    via_partida?: string | null;
    via_destino?: string | null;
  } | null;

  item?: Array<{
    ite_valor: string | number;
  }>;

  participacoes?: Array<{
    par_id?: number;
    usu_id: number | string;
    usuario?: {
      usu_id: number | string;
      usu_nome: string;
      usu_foto?: string | null;
    } | null;
  }>;

  _count?: {
    participacoes: number;
  };
};

type RegistroHistorico = {
  grupo: string;
  pagamento: string;
  dataPagamento: string;
  vencimento: string;
  status: "Pago" | "Atrasado" | "Pendente" | string;
};

type ResumoFinanceiro = {
  totalSozinho: number;
  totalCompartilhado: number;
  economia: number;
  gruposConsiderados: number;
  gruposSemValor: number;
  gruposComDivisaoEstimada: number;
};

type RespostaHistorico = {
  mensagem: string;
  historico: RegistroHistorico[];
  resumoFinanceiro?: ResumoFinanceiro;
};

const obterStreaming = (grupo: BackendGroup): DadosStreaming | null =>
  Array.isArray(grupo.stream) ? grupo.stream[0] ?? null : grupo.stream ?? null;

const getCategoryKey = (nome?: string | null, icone?: string | null): CategoryKey => {
  const valor = `${icone ?? ""} ${nome ?? ""}`.toLowerCase();

  if (valor.includes("stream")) return "streaming";
  if (valor.includes("viag")) return "viagens";
  if (valor.includes("desp") || valor.includes("domest") || valor.includes("custo")) {
    return "despesas";
  }

  return "outros";
};

const formatarBRL = (valor: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor);

// MantÃ©m os rÃ³tulos compactos como no grÃ¡fico original (ex.: 20.000 / 10.000).
const formatarValorBarra = (valor: number) =>
  new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 2,
  }).format(valor);

const resumoValido = (resumo?: ResumoFinanceiro): resumo is ResumoFinanceiro =>
  Boolean(
    resumo &&
    [resumo.totalSozinho, resumo.totalCompartilhado, resumo.economia].every(
      (valor) => typeof valor === "number" && Number.isFinite(valor) && valor >= 0
    )
  );

/**
 * Exporta um PNG do quadro de economia, com os valores que estÃ£o visÃ­veis.
 * NÃ£o depende de bibliotecas externas nem de chamadas adicionais Ã  API.
 * O PNG tem resoluÃ§Ã£o 2400 Ã— 920 e nÃ£o inclui o botÃ£o de exportar.
 */
async function exportarGraficoComoPng(resumo: ResumoFinanceiro | null): Promise<void> {
  // Garante que o texto use a mesma famÃ­lia de fonte da pÃ¡gina, quando carregada.
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const largura = 1200;
  const altura = 460;
  const escala = 2;
  const canvas = document.createElement("canvas");
  canvas.width = largura * escala;
  canvas.height = altura * escala;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Seu navegador nÃ£o conseguiu preparar a imagem.");
  }
  ctx.scale(escala, escala);

  const fonte = 'Montserrat, Arial, sans-serif';
  const retanguloArredondado = (
    x: number, y: number, w: number, h: number, raio: number
  ) => {
    const r = Math.min(raio, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  const textoAjustado = (
    texto: string, x: number, y: number, larguraMaxima: number,
    tamanhoInicial: number, tamanhoMinimo: number, peso: number, cor: string
  ) => {
    let tamanho = tamanhoInicial;
    do {
      ctx.font = `${peso} ${tamanho}px ${fonte}`;
      if (ctx.measureText(texto).width <= larguraMaxima || tamanho <= tamanhoMinimo) break;
      tamanho -= 1;
    } while (tamanho > tamanhoMinimo);
    ctx.fillStyle = cor;
    ctx.fillText(texto, x, y);
  };

  // Fundo, formas geomÃ©tricas e brilho: reproduzem o estilo do painel da pÃ¡gina.
  retanguloArredondado(0, 0, largura, altura, 49);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#07095d";
  ctx.fillRect(0, 0, largura, altura);

  ctx.fillStyle = "rgba(56, 72, 164, 0.18)";
  ctx.beginPath();
  ctx.moveTo(0, 110);
  ctx.lineTo(230, 0);
  ctx.lineTo(390, 0);
  ctx.lineTo(0, 210);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(460, altura);
  ctx.lineTo(1200, 112);
  ctx.lineTo(1200, 226);
  ctx.lineTo(745, altura);
  ctx.closePath();
  ctx.fill();

  const brilho = ctx.createLinearGradient(0, 330, 0, altura);
  brilho.addColorStop(0, "rgba(80, 188, 70, 0)");
  brilho.addColorStop(0.5, "rgba(61, 148, 63, 0.16)");
  brilho.addColorStop(1, "rgba(120, 220, 51, 0.48)");
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 325, largura, altura - 325);

  ctx.fillStyle = "rgba(213, 219, 255, 0.3)";
  for (let linha = 0; linha < 5; linha += 1) {
    for (let coluna = 0; coluna < 4; coluna += 1) {
      ctx.beginPath();
      ctx.arc(15 + coluna * 19, 300 + linha * 19, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(1121 + coluna * 19, 30 + linha * 19, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Coluna Ã  esquerda: economia total informada pela prÃ³pria API do HistÃ³rico.
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  textoAjustado("VocÃª economizou", 105, 163, 480, 37, 26, 700, "#ffffff");
  const economia = resumo
    ? Math.max(0, resumo.totalSozinho - resumo.totalCompartilhado)
    : null;
  textoAjustado(
    economia !== null ? formatarBRL(economia) : "IndisponÃ­vel",
    105, 238, 490, 59, 30, 800, "#b8ff36"
  );
  textoAjustado("Comparando com o valor", 105, 302, 480, 23, 19, 400, "#ffffff");
  textoAjustado("que vocÃª pagaria", 105, 335, 330, 23, 19, 400, "#ffffff");
  ctx.font = `italic 23px ${fonte}`;
  ctx.fillStyle = "#ffffff";
  const textoAnterior = "que vocÃª pagaria ";
  ctx.font = `400 23px ${fonte}`;
  const larguraAnterior = ctx.measureText(textoAnterior).width;
  ctx.font = `italic 23px ${fonte}`;
  ctx.fillText("sozinho.", 105 + larguraAnterior, 335);

  // GrÃ¡fico: valores agregados de todos os grupos; a altura Ã© proporcional.
  const valorSozinho = resumo?.totalSozinho ?? null;
  const valorCompartilhado = resumo?.totalCompartilhado ?? null;
  const maiorValor = Math.max(valorSozinho ?? 0, valorCompartilhado ?? 0);
  const linhaBase = 379;
  const alturaMaxima = 240;
  const larguraBarra = 150;
  const barras = [
    { centro: 805, valor: valorSozinho, cor: "#1647ce", legenda: "Pagando sozinho" },
    { centro: 1020, valor: valorCompartilhado, cor: "#adff35", legenda: "Com o DivideAqui" },
  ];

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(680, linhaBase + 0.5);
  ctx.lineTo(1148, linhaBase + 0.5);
  ctx.stroke();

  for (const barra of barras) {
    const alturaBarra = maiorValor > 0 && barra.valor !== null
      ? (barra.valor / maiorValor) * alturaMaxima
      : 0;
    if (alturaBarra > 0) {
      ctx.fillStyle = barra.cor;
      ctx.fillRect(barra.centro - larguraBarra / 2, linhaBase - alturaBarra, larguraBarra, alturaBarra);
    }
    ctx.textAlign = "center";
    const rotulo = barra.valor !== null ? formatarValorBarra(barra.valor) : "â€”";
    let tamanho = 24;
    do {
      ctx.font = `400 ${tamanho}px ${fonte}`;
      if (ctx.measureText(rotulo).width <= 190 || tamanho <= 14) break;
      tamanho -= 1;
    } while (tamanho > 14);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(rotulo, barra.centro, linhaBase - alturaBarra - 14);
    ctx.font = `400 18px ${fonte}`;
    ctx.fillText(barra.legenda, barra.centro, 414);
  }

  // Faz o download no computador ou no navegador do celular.
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (arquivo) => arquivo ? resolve(arquivo) : reject(new Error("Falha ao gerar PNG.")),
      "image/png"
    );
  });
  const url = URL.createObjectURL(blob);
  const data = new Date();
  const dataArquivo = [
    data.getFullYear(),
    String(data.getMonth() + 1).padStart(2, "0"),
    String(data.getDate()).padStart(2, "0"),
  ].join("-");
  const link = document.createElement("a");
  link.href = url;
  link.download = `divideaqui-grafico-historico-${dataArquivo}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function Historico() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();

  const [grupos, setGrupos] = useState<BackendGroup[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const [historico, setHistorico] = useState<RegistroHistorico[]>([]);
  const [resumoFinanceiro, setResumoFinanceiro] = useState<ResumoFinanceiro | null>(null);
  const [historicoCarregando, setHistoricoCarregando] = useState(true);
  const [historicoErro, setHistoricoErro] = useState("");
  const [historicoExpandido, setHistoricoExpandido] = useState(false);
  const LIMITE_HISTORICO_INICIAL = 5;

  const navigate = useNavigate();

const [grupoSelecionado, setGrupoSelecionado] =
  useState<BackendGroup | null>(null);

const usuarioAtualId = String(
  (user as unknown as {
    usu_id?: number | string;
    id?: number | string;
  })?.usu_id ??
  (user as unknown as {
    id?: number | string;
  })?.id ??
  ""
);

const obterFoto = (id: number | string, foto?: string | null) =>
  foto ||
  `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(String(id))}`;

const obterNomeGrupo = (grupo: BackendGroup) =>
  grupo.gru_nome?.trim() ||
  `${grupo.categoria?.cat_nome || "DivisÃ£o"} ${grupo.gru_id}`;

const obterNomeLider = (grupo: BackendGroup) =>
  grupo.criador?.usu_nome ||
  grupo.gru_criador_nome ||
  "Criador da divisÃ£o";

  const API_URL = import.meta.env.VITE_API_URL || "https://divideaquiclone-nuvv88e2e-t-este2.vercel.app";

  useEffect(() => {
    let ativo = true;

    async function buscarMinhasDivisoes() {
      if (!user?.token) {
        setErro("VocÃª precisa estar autenticado para ver suas divisÃµes.");
        setCarregando(false);
        return;
      }

      setCarregando(true);
      setErro("");

      try {
        const resposta = await fetch(`${API_URL}/grupos/minhas-divisoes`, {
          headers: {
            Authorization: `Bearer ${user.token}`,
          },
        });

        if (!resposta.ok) {
  const detalhes = await resposta.text();

  console.error("Erro ao buscar divisÃµes:", {
    status: resposta.status,
    detalhes,
  });

  throw new Error(
    `Erro ${resposta.status}: ${detalhes}`
  );
}

        const dados: BackendGroup[] = await resposta.json();

        if (ativo) {
          setGrupos(Array.isArray(dados) ? dados : []);
        }
      } catch (error) {
        if (ativo) {
          setErro(error instanceof Error ? error.message : "Erro ao carregar suas divisÃµes.");
          setGrupos([]);
        }
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    void buscarMinhasDivisoes();

    return () => {
      ativo = false;
    };
  }, [API_URL, user?.token]);

  useEffect(() => {
  let ativo = true;

  async function buscarHistorico() {
    if (!user?.token) {
      setHistoricoErro("VocÃª precisa estar autenticado para ver o histÃ³rico.");
      setHistorico([]);
      setResumoFinanceiro(null);
      setHistoricoCarregando(false);
      return;
    }

    setResumoFinanceiro(null);
    setHistoricoCarregando(true);
    setHistoricoErro("");

    try {
      const resposta = await fetch(`${API_URL}/historico`, {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      });

      if (!resposta.ok) {
        const detalhes = await resposta.text();
        throw new Error(`Erro ${resposta.status}: ${detalhes}`);
      }

      const dados: RespostaHistorico = await resposta.json();

      if (ativo) {
        setHistorico(
          Array.isArray(dados.historico) ? dados.historico : []
        );
        setResumoFinanceiro(
          resumoValido(dados.resumoFinanceiro) ? dados.resumoFinanceiro : null
        );
      }
    } catch (error) {
      if (ativo) {
        setHistoricoErro(
          error instanceof Error
            ? error.message
            : "Erro ao carregar o histÃ³rico financeiro."
        );
        setHistorico([]);
        setResumoFinanceiro(null);
      }
    } finally {
      if (ativo) {
        setHistoricoCarregando(false);
      }
    }
  }

  void buscarHistorico();

  return () => {
    ativo = false;
  };
}, [API_URL, user?.token]);

  const handleCategoryChange = (category: CategoryKey | "all") => {
    const nextParams = new URLSearchParams(searchParams);

    if (category === "all") {
      nextParams.delete("categoria");
    } else {
      nextParams.set("categoria", category);
    }

    setSearchParams(nextParams);
  };

  const categoriaSelecionada = searchParams.get("categoria");
  const activeCategory: CategoryKey | "all" =
    categoriaSelecionada &&
    ["streaming", "viagens", "despesas", "outros"].includes(categoriaSelecionada)
      ? (categoriaSelecionada as CategoryKey)
      : "all";

  const gruposFiltrados = grupos.filter((grupo) => {
    const categoria = getCategoryKey(grupo.categoria?.cat_nome, grupo.gru_icone);
    return activeCategory === "all" || categoria === activeCategory;
  });

  // O grÃ¡fico vem da API /historico e nÃ£o depende do filtro de categorias.
  const totalSozinho = resumoFinanceiro?.totalSozinho ?? 0;
  const totalComDivideAqui = resumoFinanceiro?.totalCompartilhado ?? 0;
  const totalEconomizado = Math.max(0, totalSozinho - totalComDivideAqui);
  const maiorValor = Math.max(totalSozinho, totalComDivideAqui);
  const alturaBarra = (valor: number) =>
    maiorValor > 0 ? `${(valor / maiorValor) * 78}%` : "0%";
  const rotuloGrafico = (valor: number) =>
    resumoFinanceiro ? formatarValorBarra(valor) : "â€”";
  const valorEconomiaTexto = resumoFinanceiro
    ? formatarBRL(totalEconomizado)
    : historicoCarregando ? "â€”" : "IndisponÃ­vel";

   if (carregando) {
    return <LoadingScreen forcar />;
  }

  return (
    <>
      <Nav />
      <main className="historico-main">
        <div className="historico-topo">
          <div className="container-graficos">
            <img src={BolinhasBr} alt="" className="gra-bolinhasbr" />
            <img src={BolinhasBr} alt="" className="gra-bolinhasbr2" />

            <div className="container-infograf">
              <p className="p-infograf">
                <span className="txt-infograf">VocÃª economizou</span>
                <br />
                <span
                  className="txt-verde"
                  title="Economia estimada com base nos custos dos grupos e na divisÃ£o entre seus participantes."
                  aria-live="polite"
                >{valorEconomiaTexto}</span>
                <br />
                <span className="txt-infograf3">
                  Comparando com o valor<br />
                  que vocÃª pagaria <i>sozinho.</i>
                </span>
              </p>
            </div>

            <div
              className="grafico-comparativo"
              role="img"
              aria-label={resumoFinanceiro
                ? `Soma dos grupos: ${formatarBRL(totalSozinho)} pagando sozinho, ${formatarBRL(totalComDivideAqui)} com o DivideAqui e ${formatarBRL(totalEconomizado)} de economia.`
                : "Resumo financeiro indisponÃ­vel no momento."}
            >
              <div className="grafico-area">
                <div className="grafico-item">
                  <span className="grafico-valor" title={resumoFinanceiro ? formatarBRL(totalSozinho) : undefined}>
                    {rotuloGrafico(totalSozinho)}
                  </span>
                  <div
                    className="grafico-barra barra-azul"
                    style={{ height: alturaBarra(totalSozinho) }}
                  />
                </div>
                <div className="grafico-item">
                  <span className="grafico-valor" title={resumoFinanceiro ? formatarBRL(totalComDivideAqui) : undefined}>
                    {rotuloGrafico(totalComDivideAqui)}
                  </span>
                  <div
                    className="grafico-barra barra-verde"
                    style={{ height: alturaBarra(totalComDivideAqui) }}
                  />
                </div>
              </div>
              <div className="grafico-legendas">
                <span>Pagando sozinho</span>
                <span>Com o DivideAqui</span>
              </div>
            </div>

            <button
              type="button"
              className="btn-upload"
              aria-label="Baixar imagem do grÃ¡fico em PNG"
              onClick={() => {
                void exportarGraficoComoPng(resumoFinanceiro).catch((erro) => {
                  console.error("Erro ao exportar grÃ¡fico:", erro);
                  window.alert("NÃ£o foi possÃ­vel baixar o grÃ¡fico. Tente novamente.");
                });
              }}
            >
              <FiUpload className="icon-upload" />
            </button>
          </div>

          <div className="container-status">
            <div className="container-totaldiv">
              <div className="icon-dividediv"><FiDivideCircle className="icon-divide" /></div>
              <p className="p-totaldiv">Total de DivisÃµes</p>
              <p className="num-totaldiv">{grupos.length}</p>
            </div>
            <div className="container-atrasados">
              <div className="icon-alertdiv"><FiAlertTriangle className="icon-alert" /></div>
              <p className="p-atrasados">Atrasados</p>
              <p className="num-atrasados">0</p>
            </div>
          </div>
        </div>

        <div className="div-suasdivisoes">
          <h1 className="h1-suasdivisoes">Suas DivisÃµes</h1>
          <div className="DivServicos">
            {categoryButtons.map(({ key, label, icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => handleCategoryChange(key)}
                aria-pressed={activeCategory === key}
                className={activeCategory === key ? "is-active" : ""}
              >
                {icon} {label}
              </button>
            ))}
          </div>
        </div>

        <section className=
        {`Sct-suasdivisoes ${gruposFiltrados.length === 0 ? 
        "sem-grupos" : ""}`}aria-label="CartÃµes das suas divisÃµes">
          {carregando ? (
            <p>Carregando suas divisÃµes...</p>
          ) : erro ? (
            <p role="alert">{erro}</p>
          ) : gruposFiltrados.length === 0 ? (
            <p>
              {grupos.length === 0
                ? "VocÃª ainda nÃ£o participa de nenhuma divisÃ£o."
                : "Nenhuma divisÃ£o encontrada nesta categoria."}
            </p>
          ) : (
            gruposFiltrados.map((grupo) => {
              const categoria = getCategoryKey(grupo.categoria?.cat_nome, grupo.gru_icone);
              const participantes = grupo.participacoes ?? [];
              const quantidadeParticipantes = grupo._count?.participacoes ?? participantes.length;
              const streaming = obterStreaming(grupo);

              const capacidade = streaming?.str_telas ?? grupo.gru_num_vagas ?? grupo.gru_num_part ?? quantidadeParticipantes;
              const vagasDisponiveis = Math.max(0, capacidade - quantidadeParticipantes);

              const valorItens = (grupo.item ?? []).reduce(
                (total, item) => total + Number(item.ite_valor || 0),
                0
              );

              const valorStreaming = streaming?.str_valor != null
                ? Number(streaming.str_valor)
                : null;

              const valorMensalidade = grupo.mensalidade?.men_valor != null
                ? Number(grupo.mensalidade.men_valor)
                : null;

              const valorTotal = valorStreaming ?? valorMensalidade ?? valorItens;
              const valorPorPessoa = categoria === "streaming" && quantidadeParticipantes > 0
                ? valorTotal / quantidadeParticipantes
                : valorTotal;

              const corAzul = categoria === "streaming";

              const icone = categoria === "streaming" ? (
                <FaPlay />
              ) : categoria === "viagens" ? (
                <FaCar />
              ) : categoria === "despesas" ? (
                <FaHouseUser />
              ) : (
                <FaEllipsisH />
              );

              return (
  <article
    className="card-divisao"
    key={grupo.gru_id}
    role="button"
    tabIndex={0}
    onClick={() => setGrupoSelecionado(grupo)}
    onKeyDown={(event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setGrupoSelecionado(grupo);
      }
    }}
  >
    <div
      className={`card-icone ${corAzul ? "icone-prime" : "icone-verde"}`}
      style={{
        backgroundColor: grupo.gru_cor || undefined,
      }}
    >
      {icone}
    </div>

    {grupo.gru_visibilidade === false && (
      <FiLock
        className="card-cadeado"
        aria-label="DivisÃ£o privada"
      />
    )}

    <div
      className="card-participantes"
      aria-label={`${quantidadeParticipantes} participantes`}
    >
      {participantes.slice(0, 4).map((participacao, index) => {
        const idParticipante = String(
          participacao.usuario?.usu_id ?? participacao.usu_id
        );

        const nomeParticipante =
          participacao.usuario?.usu_nome || `UsuÃ¡rio ${idParticipante}`;

        const fotoParticipante = obterFoto(
          idParticipante,
          participacao.usuario?.usu_foto
        );

        const ehUsuarioAtual = idParticipante === usuarioAtualId;

        return (
          <button
            key={`${grupo.gru_id}-${idParticipante}-${index}`}
            type="button"
            className="historico-participante-avatar"
            title={ehUsuarioAtual ? nomeParticipante : `Ver perfil de ${nomeParticipante}`}
            aria-label={
              ehUsuarioAtual
                ? `VocÃª: ${nomeParticipante}`
                : `Ver perfil de ${nomeParticipante}`
            }
            onClick={(event) => {
              event.stopPropagation();

              if (!ehUsuarioAtual) {
                navigate(`/perfilparticipante/${idParticipante}`);
              }
            }}
            disabled={ehUsuarioAtual}
          >
            <img
              src={fotoParticipante}
              alt={nomeParticipante}
            />
          </button>
        );
      })}
    </div>

    <div className="card-conteudo">
      <div className="card-informacoes">
        <h3>
          {obterNomeGrupo(grupo)}
        </h3>

        <strong className={corAzul ? "preco-azul" : "preco-verde"}>
          {formatarBRL(valorPorPessoa)}
        </strong>
      </div>

      <p>Vagas disponÃ­veis: {vagasDisponiveis}</p>
    </div>

    <button
      type="button"
      className={`card-opcoes ${corAzul ? "opcoes-azul" : "opcoes-verde"}`}
      aria-label={`Ver detalhes de ${obterNomeGrupo(grupo)}`}
      onClick={(event) => {
        event.stopPropagation();
        setGrupoSelecionado(grupo);
      }}
    >
      <FiMoreHorizontal />
    </button>
  </article>
);
            })
          )}
        </section>

        <section className="section-tabela-historico" aria-labelledby="titulo-resumo-financeiro">
          <h2 className="resumo-financeiro" id="titulo-resumo-financeiro">Resumo Financeiro</h2>
          <div className="container-tabela-historico" role="region" aria-label="Tabela de resumo financeiro" tabIndex={0}>
            <table className="tabela-historico">
  <thead>
    <tr>
      <th scope="col">Grupo</th>
      <th scope="col">Pagamento</th>
      <th scope="col">Data do pagamento</th>
      <th scope="col">Vencimento</th>
      <th scope="col">Status</th>
    </tr>
  </thead>

  <tbody id="historico-registros">
    {historicoCarregando ? (
      <tr>
        <td colSpan={5}>Carregando histÃ³rico financeiro...</td>
      </tr>
    ) : historicoErro ? (
      <tr>
        <td colSpan={5}>{historicoErro}</td>
      </tr>
    ) : historico.length === 0 ? (
      <tr>
        <td colSpan={5} className="sem-movimentacoes">
          VocÃª ainda nÃ£o possui movimentaÃ§Ãµes financeiras.
        </td>
      </tr>
    ) : (
      (historicoExpandido ? historico : historico.slice(0, LIMITE_HISTORICO_INICIAL)).map((registro, index) => (
        <tr key={`${registro.grupo}-${index}`}>
          <td>
            <span className="historico-campo-label" aria-hidden="true">Grupo</span>
            <span className="historico-campo-valor">{registro.grupo}</span>
          </td>

          <td>
            <span className="historico-campo-label" aria-hidden="true">Pagamento</span>
            <span className="historico-campo-valor valor-destaque">{registro.pagamento}</span>
          </td>

          <td>
            <span className="historico-campo-label" aria-hidden="true">Data do pagamento</span>
            <span className="historico-campo-valor">{registro.dataPagamento}</span>
          </td>

          <td>
            <span className="historico-campo-label" aria-hidden="true">Vencimento</span>
            <span className="historico-campo-valor">{registro.vencimento}</span>
          </td>

          <td
            className={
              registro.status === "Atrasado"
                ? "status-atrasado"
                : registro.status === "Pago"
                  ? "status-pago"
                  : "status-pendente"
            }
          >
            <span className="historico-campo-label" aria-hidden="true">Status</span>
            <span className="historico-campo-valor">{registro.status}</span>
          </td>
        </tr>
      ))
    )}
  </tbody>
</table>
            {!historicoCarregando && !historicoErro && historico.length > 0 && (
              <div className="container-seta-tabela">
                <button
                  type="button"
                  className="btn-seta-tabela"
                  aria-label={historicoExpandido ? "Recolher registros" : "Expandir lista de registros"}
                  title={historicoExpandido ? "Recolher registros" : "Expandir lista de registros"}
                  aria-expanded={historicoExpandido}
                  aria-controls="historico-registros"
                  onClick={() => setHistoricoExpandido((anterior) => !anterior)}
                >
                  {historicoExpandido ? <FiArrowUp /> : <FiArrowDown />}
                </button>
                {historicoExpandido && historico.length <= LIMITE_HISTORICO_INICIAL && (
                  <span className="historico-lista-feedback" role="status">
                    {historico.length === 1
                      ? "O Ãºnico registro jÃ¡ estÃ¡ visÃ­vel."
                      : `Todos os ${historico.length} registros jÃ¡ estÃ£o visÃ­veis.`}
                  </span>
                )}
              </div>
            )}
          </div>
        </section>

        <Dialog
  open={Boolean(grupoSelecionado)}
  onOpenChange={(open) => {
    if (!open) setGrupoSelecionado(null);
  }}
>
  {grupoSelecionado && (() => {
    const grupo = grupoSelecionado;
    const categoria = getCategoryKey(
      grupo.categoria?.cat_nome,
      grupo.gru_icone
    );

    const participantes = grupo.participacoes ?? [];
    const quantidade = grupo._count?.participacoes ?? participantes.length;
    const streaming = obterStreaming(grupo);

    const valorStreaming =
      streaming?.str_valor != null
        ? Number(streaming.str_valor)
        : null;

    const valorMensalidade =
      grupo.mensalidade?.men_valor != null
        ? Number(grupo.mensalidade.men_valor)
        : null;

    const valorItens = (grupo.item ?? []).reduce(
      (total, item) => total + Number(item.ite_valor || 0),
      0
    );

    const valorTotal =
      valorStreaming ?? valorMensalidade ?? valorItens;

    const valorPorPessoa =
      categoria === "streaming" && quantidade > 0
        ? valorTotal / quantidade
        : valorTotal;

    const capacidade =
      streaming?.str_telas ??
      grupo.gru_num_vagas ??
      grupo.gru_num_part ??
      quantidade;

    const vagas = Math.max(0, capacidade - quantidade);

    return (
      <DialogContent className="historico-grupo-dialog">
        <DialogHeader>
          <DialogTitle>
            {obterNomeGrupo(grupo)}
          </DialogTitle>

          <DialogDescription>
            {grupo.gru_descricao?.trim() ||
              "Confira as informaÃ§Ãµes desta divisÃ£o."}
          </DialogDescription>
        </DialogHeader>

        <div className="historico-grupo-detalhes">
          <p>
            <strong>Categoria:</strong>{" "}
            {grupo.categoria?.cat_nome || "Outros"}
          </p>

          <p>
            <strong>LÃ­der:</strong> {obterNomeLider(grupo)}
          </p>

          <p>
            <strong>Valor:</strong>{" "}
            {formatarBRL(valorPorPessoa)}
            {categoria === "streaming" ? " por pessoa" : ""}
          </p>

          {categoria === "streaming" && (
            <>
              <p>
                <strong>Plano:</strong>{" "}
                {streaming?.str_plano || "NÃ£o informado"}
              </p>

              <p>
                <strong>Valor total do plano:</strong>{" "}
                {valorStreaming != null
                  ? formatarBRL(valorStreaming)
                  : "NÃ£o informado"}
              </p>
            </>
          )}

          {categoria === "viagens" && (
            <>
              <p>
                <strong>Partida:</strong>{" "}
                {grupo.viagem?.via_partida || "NÃ£o informada"}
              </p>

              <p>
                <strong>Destino:</strong>{" "}
                {grupo.viagem?.via_destino || "NÃ£o informado"}
              </p>
            </>
          )}

          <p>
            <strong>Participantes:</strong> {quantidade}
          </p>

          <p>
            <strong>Vagas disponÃ­veis:</strong> {vagas}
          </p>

          <p>
            <strong>Visibilidade:</strong>{" "}
            {grupo.gru_visibilidade === false ? "Privado" : "PÃºblico"}
          </p>

          <div className="historico-grupo-membros">
            <strong>Participantes do grupo</strong>

            <div className="historico-grupo-membros-lista">
              {participantes.map((participacao, index) => {
                const id = String(
                  participacao.usuario?.usu_id ?? participacao.usu_id
                );

                const nome =
                  participacao.usuario?.usu_nome || `UsuÃ¡rio ${id}`;

                const ehUsuarioAtual = id === usuarioAtualId;

                return (
                  <button
                    key={`${grupo.gru_id}-${id}-${index}`}
                    type="button"
                    className="historico-grupo-membro"
                    disabled={ehUsuarioAtual}
                    onClick={() => {
                      if (!ehUsuarioAtual) {
                        setGrupoSelecionado(null);
                        navigate(`/perfilparticipante/${id}`);
                      }
                    }}
                  >
                    <img
                      src={obterFoto(
                        id,
                        participacao.usuario?.usu_foto
                      )}
                      alt={nome}
                    />

                    <span>
                      {nome}
                      {ehUsuarioAtual ? " (vocÃª)" : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
             <button
            type="button"
            className="historico-grupo-btn-detalhe"
            onClick={() => {
              setGrupoSelecionado(null);
              navigate(`/detalhedivisao/${grupo.gru_id}`);
            }}
          >Detalhe da DivisÃ£o</button>
        </div>
      </DialogContent>
    );
  })()}
</Dialog>


      </main>
      <Footer />
    </>
  );
}
