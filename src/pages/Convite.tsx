import { Navigate, useParams } from "react-router-dom";
import { Divisoes } from "./Divisoes";

export function Convite() {
  const { id } = useParams();

  if (!id) {
    return <Navigate to="/divisoes" replace />;
  }

  return <Divisoes conviteId={id} />;
}

export default Convite;
