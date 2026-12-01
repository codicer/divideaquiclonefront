import axios from "axios";

const API_BASE_URL = (
   import.meta.env.VITE_API_URL || "https://divideaquiclone-nuvv88e2e-t-este2.vercel.app"
).replace(/\/$/, "");

export async function carregarPerfil() {
   const token = localStorage.getItem("token");
   if (!token) {
      console.log("Perfil nÃ£o encontrado");
      return;
   }

   const resposta = await axios.get(`${API_BASE_URL}/perfil`, {
      headers: {
         "Authorization": `Bearer ${token}`
      }
   });

   const Dataperfil = resposta.data;
   console.log("Perfil logado com sucesso", Dataperfil);
}
