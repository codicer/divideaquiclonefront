

import "../css/Footer.css";
import "../css/MinCss/FooterMin.css";

import { RiInstagramFill } from "react-icons/ri";
import { FaGithub } from "react-icons/fa";
import { MdEmail } from "react-icons/md";
import imgLogo1 from "../assets/Imgs/logo1Branca.png"
import { useAuth } from "../hooks/useAuth";

export function Footer() {
    const { user } = useAuth();
    const hasUserName = Boolean(user?.name);

    return (
        <>
        <footer>

            <section id="sctFooter1" >
                <div id="divFooter1">
                    <article id="art1">
                        <img src={ imgLogo1 } alt="Logo - DivideAqui" />
                        <p>Sistema de Gerenciamento 
                        <br /> de Contas Compartilhadas</p>
                    </article>
                    <article id="art2" className="artLinks">
                        <h1>Acesso rápido:</h1>
                        {hasUserName ? (
                            <>
                                <a href="/home" className="linkFooter">Home</a>
                                <a href="/divisoes" className="linkFooter">Divisões</a>
                                <a href="/historico" className="linkFooter">Histórico</a>
                            </>
                        ) : (
                            <>
                                <a href="#homeInicio" className="linkFooter">Inicio</a>
                                <a href="#homeSobre" className="linkFooter">Sobre</a>
                                <a href="#homeFeedbacks" className="linkFooter">Feedbacks</a>
                                <a href="#homeComoFunciona" className="linkFooter">Como Funciona</a>
                                <a href="#homePagamento" className="linkFooter">Pagamento</a>
                            </>
                        )}
                    </article>
                    
                    <article id="art3" className="artLinks">
                        <h1>Redes Sociais:</h1>
                        <div id="artIcon">
                            <a href="https://www.instagram.com/divideaqui.br/" target="_blank">
                                <RiInstagramFill className="iconFooter" />
                            </a>
                            <a href="https://github.com/DivideAqui" target="_blank">
                                <FaGithub className="iconFooter" />
                            </a>
                            <a href="mailto:divideaqui81@gmail.com" target="_blank">
                                <MdEmail className="iconFooter" />
                            </a>
                        </div>
                    </article>
                    </div>
            </section>

            <section id="sctFooter2">
                <hr />
                <h1>© 2026 <i>DivideAqui</i> - Todos os direitos reservados</h1>
            </section>
            
        </footer>
        </>
    )
}
