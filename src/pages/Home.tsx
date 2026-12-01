import { useEffect } from "react";
import Lenis from "lenis";

import { Nav } from "../components/Nav";
import { Inicio } from "./sectionsHome/Inicio";
import { Sobre } from "./sectionsHome/Sobre";
import { Feedbacks } from "./sectionsHome/Feedbacks";
import { ComoFunciona } from "./sectionsHome/ComoFunciona";
import { Pagamento } from "./sectionsHome/Pagamento";
import { CardOptions } from "./sectionsHome/CardOptions";
import { Footer } from "./../components/Footer";
import { CardCTA } from "./sectionsHome/CardCTA";
import { CardText } from "./sectionsHome/CardText";


export function Home() {
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      smoothWheel: true,
    });

    function raf(time: number) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }

    requestAnimationFrame(raf);

    return () => {
      lenis.destroy();
    };
  }, []);

  return (
    <div className="home-page">
      <Nav />
      <Inicio />
      <CardOptions />
      <Sobre />
      <CardCTA />
      <Feedbacks />
      <ComoFunciona />
      <Pagamento />
      <CardText />
      <Footer />
    </div>
  );
}
