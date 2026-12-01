import "./../../css/homesStyles/Pagamento.css";
import "../../css/MinCss/PagamentoMin.css";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";

import { FaCar, FaEllipsisH, FaPlay, FaHouseUser } from "react-icons/fa";
import { FaChevronLeft } from "react-icons/fa6";
import { IoIosInformationCircle } from "react-icons/io";

import BtnClose from "../../components/btnClose";

gsap.registerPlugin(ScrollTrigger);

const infoPagamento = {
  Viagem: {
    titulo: "Pagamento de Viagem",
    descricao:
      "Pagou uma despesa? Cadastre o gasto. Quem criou a despesa paga o valor integral primeiro e anexa o comprovante. Depois, o sistema divide o valor entre os participantes, que pagarão sua parte diretamente a quem arcou com o custo.."
  },

  Streaming: {
    titulo: "Pagamento de Streaming",
    descricao:
      "O líder assina o plano e paga o valor integral primeiro, anexando o comprovante. Depois, o valor é dividido igualmente entre os participantes, que pagam sua parte pelo link da plataforma."
  },

  "Custo Doméstico": {
    titulo: "Pagamento de Custo Doméstico",
    descricao:
      "Pagou uma despesa? Cadastre o gasto. Quem criou a despesa paga o valor integral primeiro e anexa o comprovante. Depois, o sistema divide o valor entre os participantes, que pagarão sua parte diretamente a quem arcou com o custo."
      },

  Outros: {
    titulo: "Pagamento de Outras Despesas",
    descricao:
      "Pagou uma despesa? Cadastre o gasto. Quem criou a despesa paga o valor integral primeiro e anexa o comprovante. Depois, o sistema divide o valor entre os participantes, que pagarão sua parte diretamente a quem arcou com o custo."
  },
};

type CategoriaPagamento = keyof typeof infoPagamento;

export function Pagamento() {
  const [mostrarInfo, setMostrarInfo] = useState(false);
  const [categoriaSelecionada, setCategoriaSelecionada] =
    useState<CategoriaPagamento | "">("");

  const sectionRef = useRef<HTMLElement>(null);
  const textoRef = useRef<HTMLDivElement>(null);
  const setaRef = useRef<HTMLDivElement>(null);
  const setaTrechoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: sectionRef.current,
        start: "top 80%",
        end: "top 20%",
        scrub: 1,
      },
    });

    tl.fromTo(
      setaRef.current,
      {
        opacity: 0,
        x: -150,
      },
      {
        opacity: 1,
        x: 0,
        ease: "none",
      }
    )
      .fromTo(
        textoRef.current,
        {
          opacity: 0,
          x: 150,
        },
        {
          opacity: 1,
          x: 0,
          ease: "none",
        },
        0
      )
      .fromTo(
        setaTrechoRef.current,
        {
          opacity: 0,
          x: 150,
        },
        {
          opacity: 1,
          x: 0,
          ease: "none",
        },
        0
      );

    return () => {
      tl.scrollTrigger?.kill();
      tl.kill();
    };
  }, []);

  const abrirInfo = (categoria: CategoriaPagamento) => {
    setCategoriaSelecionada(categoria);
    setMostrarInfo(true);
  };

  return (
    <section
      className="sctPagamento"
      id="homePagamento"
      ref={sectionRef}
      aria-labelledby="titulo-pagamento"
    >
      <div className="PagamentoConteudo">

        <div className="DivTexto-Pagamento" ref={textoRef}>
          <h2 className="Titulo-Pagamento" id="titulo-pagamento">
            Escolha a categoria e saiba como funciona o{" "}
            <strong className="BDestaque-Verde">pagamento</strong>
          </h2>
        </div>

        {/* DIALOG INFORMATIVO */}

        <Dialog
          open={mostrarInfo}
          onOpenChange={setMostrarInfo}
        >
          <DialogContent className="pagamento-dialog">

            {categoriaSelecionada && (
              <>
                <BtnClose onClick={() => setMostrarInfo(false)} />

                <DialogHeader>
                  <DialogTitle>
                    {infoPagamento[categoriaSelecionada].titulo}
                  </DialogTitle>

                  <DialogDescription>
                    {infoPagamento[categoriaSelecionada].descricao}
                  </DialogDescription>
                </DialogHeader>

                <IoIosInformationCircle className="dialog-icon" />

              </>
            )}

          </DialogContent>
        </Dialog>

        {/* CARDS */}

        <div className="DivCardsPagamento">

          <article className="CardPagamento">
            <button
              type="button"
              className="CardCategoria"
              onClick={() => abrirInfo("Viagem")}
            >
              <h2>Viagem</h2>
              <h2>1</h2>
              <FaCar className="icone" />
            </button>

            <div className="DivInfo">
              <h3>Divida o passeio.</h3>
              <FaChevronLeft className="SetaInfo" />
            </div>
          </article>

          <article className="CardPagamento">
            <button
              type="button"
              className="CardCategoria"
              onClick={() => abrirInfo("Streaming")}
            >
              <h2>Streaming</h2>
              <h2>2</h2>
              <FaPlay className="icone" />
            </button>

            <div className="DivInfo">
              <h3>Assine sem estresse.</h3>
              <FaChevronLeft className="SetaInfo" />
            </div>
          </article>

          <article className="CardPagamento">
            <button
              type="button"
              className="CardCategoria"
              onClick={() => abrirInfo("Custo Doméstico")}
            >
              <h2>Custo Doméstico</h2>
              <h2>3</h2>
              <FaHouseUser className="icone" />
            </button>

            <div className="DivInfo">
              <h3>Organize as contas.</h3>
              <FaChevronLeft className="SetaInfo" />
            </div>
          </article>

          <article className="CardPagamento">
            <button
              type="button"
              className="CardCategoria"
              onClick={() => abrirInfo("Outros")}
            >
              <h2>Outros</h2>
              <h2>4</h2>
              <FaEllipsisH className="icone" />
            </button>

            <div className="DivInfo">
              <h3>Escolha sua divisão.</h3>
              <FaChevronLeft className="SetaInfo" />
            </div>
          </article>

        </div>
      </div>
    </section>
  );
}
