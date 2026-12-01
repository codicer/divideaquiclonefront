import "./../../css/homesStyles/CardOptions.css"
import {FaCar} from "react-icons/fa"
import { FaEllipsisH, FaPlay, FaHouseUser } from "react-icons/fa"

export function CardOptions(){
    return(
        <>
        <section className="CardOptions" id="homeCardOptions">
            <h1><FaCar/> Viagens <FaPlay /> Streamer <FaHouseUser /> Custos Domésticos <FaEllipsisH /></h1>
        </section>
        </>
    )
}
