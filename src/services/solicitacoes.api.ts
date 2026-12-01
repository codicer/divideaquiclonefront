const API_URL = (import.meta.env.VITE_API_URL || "https://divideaquiclone-nuvv88e2e-t-este2.vercel.app").replace(/\/$/, "");

type SolicitacaoPendente = {
  sol_id: number;
  status: string;
  usuario: {
    usu_id: string;
    usu_nome: string;
    usu_foto?: string | null;
  };
};

function authHeaders(token: string): HeadersInit {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

/**
 * Responde (aprova/rejeita) a solicitaÃ§Ã£o de participaÃ§Ã£o apontada por uma
 * notificaÃ§Ã£o. A notificaÃ§Ã£o nÃ£o guarda o id da solicitaÃ§Ã£o, entÃ£o buscamos
 * as pendentes do grupo e casamos pelo nome do solicitante.
 */
export async function responderSolicitacao(
  token: string,
  gruId: number,
  nomeSolicitante: string | null | undefined,
  acao: "aprovar" | "rejeitar",
): Promise<{ ok: boolean; mensagem: string }> {
  const respostaPendentes = await fetch(`${API_URL}/grupos/${gruId}/solicitacoes`, {
    headers: authHeaders(token),
  });

  if (!respostaPendentes.ok) {
    const corpo = await respostaPendentes.json().catch(() => ({}));
    return {
      ok: false,
      mensagem:
        corpo.erro || `NÃ£o foi possÃ­vel carregar as solicitaÃ§Ãµes (erro ${respostaPendentes.status}).`,
    };
  }

  const dados = await respostaPendentes.json().catch(() => ({}));
  const pendentes: SolicitacaoPendente[] = dados.solicitacoes ?? [];

  const nome = nomeSolicitante?.trim();
  const alvo =
    (nome ? pendentes.find((s) => s.usuario?.usu_nome === nome) : undefined) ??
    (pendentes.length === 1 ? pendentes[0] : undefined);

  if (!alvo) {
    return { ok: false, mensagem: "SolicitaÃ§Ã£o nÃ£o encontrada ou jÃ¡ foi respondida." };
  }

  const resposta = await fetch(
    `${API_URL}/grupos/${gruId}/solicitacoes/${alvo.sol_id}/${acao}`,
    {
      method: "POST",
      headers: authHeaders(token),
    },
  );

  const corpo = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    return {
      ok: false,
      mensagem: corpo.erro || `Erro ao responder Ã  solicitaÃ§Ã£o (${resposta.status}).`,
    };
  }

  return {
    ok: true,
    mensagem:
      corpo.mensagem ||
      (acao === "aprovar" ? "SolicitaÃ§Ã£o aprovada!" : "SolicitaÃ§Ã£o recusada."),
  };
}
