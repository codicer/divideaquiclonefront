import { FaPen } from "react-icons/fa";
import { useAuth } from "../hooks/useAuth";
import LogoBranco from "../assets/Icons/logo1Branca.png";
import "../css/meuPerfil.css";
import "../css/MinCss/meuPerfilMin.css";
import "../css/sweetAlert/sweetAlert.css";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import BtnClose from "../components/btnClose";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "https://divideaquiclone-nuvv88e2e-t-este2.vercel.app"
).replace(/\/$/, "");

const obterToken = (userToken?: string | null) =>
  userToken || localStorage.getItem("token") || "";

const CAMPOS_API: Record<string, string> = {
  usu_nome: "name",
  usu_email: "email",
  usu_senha: "password",
  usu_telefone: "telefone",
  usu_data_nasc: "data_nasc",
  usu_descricao: "descri",
};

export function MeuPerfil() {
  const navigate = useNavigate();

  const { user, updateUserPicture, updateUserDetails } = useAuth();
  const usuarioLogadoId = user?.dbId ?? user?.id;

  const authHeaders = () => {
    const token = obterToken((user as any)?.token);
    return {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const [perfilusu, setPerfilusu] = useState<any>([]);
  const [senhaDefinida, setSenhaDefinida] = useState(false);
  const regexSenha =
    /^(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&_])[A-Za-z\d@$!%*?&_]{8,}$/;
  const regexNome = /^[A-Za-zÃ€-Ã–Ã˜-Ã¶Ã¸-Ã¿\s]+$/;
  const regexTelefone = /^\(\d{2}\)\s\d{5}-\d{4}$/;

  useEffect(() => {
  if (!usuarioLogadoId) return;

  let cancelado = false;

  const buscarUsu = async () => {
    try {
      const token = obterToken(user?.token);

      const resposta = await fetch(
        `${API_BASE_URL}/usuario/${usuarioLogadoId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!resposta.ok) {
        throw new Error("Erro ao buscar dados do usuÃ¡rio.");
      }

      const usu_prf = await resposta.json();

      if (!cancelado) {
        setPerfilusu(usu_prf);
      }
    } catch (erro) {
      console.error("Erro ao buscar usuÃ¡rio:", erro);
    }
  };

  buscarUsu();

  return () => {
    cancelado = true;
  };
}, [usuarioLogadoId, user?.token]);

  const formatDisplayName = (name?: string) => {
    const parts = name?.trim().split(/\s+/).filter(Boolean) ?? [];

    if (!parts.length) {
      return "UsuÃ¡rio";
    }

    return parts[0];
  };
  const editarCampo = async (
    campo: string,
    label: string,
    tipo: "text" | "email" | "tel" | "date" = "text",
  ) => {
    if (!usuarioLogadoId) return;

    const valorAtual = perfilusu?.[campo] ?? "";
    const valorInicial =
      tipo === "date" ? String(valorAtual).slice(0, 10) : valorAtual;

    const result = await Swal.fire({
      title: `Editar ${label}`,
      input: tipo,
      inputValue: valorInicial,
      showCancelButton: true,
      confirmButtonText: "Salvar",
      cancelButtonText: "Cancelar",
      customClass: {
        confirmButton: "btn-salvar",
        cancelButton: "btn-cancelar",
      },
      showLoaderOnConfirm: true,
      inputValidator: (valor) => {
        const v = valor.trim();
        if (!v) return "VocÃª precisa preencher todos os campos.";

        if (campo === "usu_nome" && !regexNome.test(v)) {
          return "Digite um nome vÃ¡lido.";
        }
        if (campo === "usu_telefone" && !regexTelefone.test(v)) {
          return "Digite um telefone vÃ¡lido.";
        }
        return null;
      },
      preConfirm: async (valor) => {
        try {
          const resposta = await fetch(
            `${API_BASE_URL}/usuarioatualizar/${usuarioLogadoId}`,
            {
              method: "PATCH",
              headers: authHeaders(),
              body: JSON.stringify({ [CAMPOS_API[campo]]: valor.trim() }),
            },
          );
          if (!resposta.ok) {
            Swal.showValidationMessage(`Erro ${resposta.status} ao salvar.`);
            return;
          }
          return valor.trim();
        } catch (erro) {
          Swal.showValidationMessage(`Erro ao salvar: ${erro}`);
        }
      },
      allowOutsideClick: () => !Swal.isLoading(),
    });

    if (result.isConfirmed) {
      setPerfilusu((prev: any) => ({ ...prev, [campo]: result.value }));
      if (campo === "usu_nome") updateUserDetails({ name: result.value });
      if (campo === "usu_email") updateUserDetails({ email: result.value });
      Swal.fire({
        icon: "success",
        title: "Atualizado!",
        timer: 1500,
        showConfirmButton: false,
      });
    }
  };
  const criarPrimeiraSenha = async () => {
    if (!usuarioLogadoId) return;

    const result = await Swal.fire({
      title: "Criar sua senha",
      text: "Sua conta entrou pelo Google e ainda nÃ£o tem uma senha.",
      html: `
      <input id="novaSenha" type="password" class="swal2-input" placeholder="Nova senha">
      <input id="confirmaSenha" type="password" class="swal2-input" placeholder="Confirmar a nova senha">
    `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "Criar senha",
      cancelButtonText: "Cancelar",
      customClass: {
        confirmButton: "btn-salvar",
        cancelButton: "btn-cancelar",
      },
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      preConfirm: async () => {
        const novaSenha = (
          document.getElementById("novaSenha") as HTMLInputElement
        ).value;
        const confirmaSenha = (
          document.getElementById("confirmaSenha") as HTMLInputElement
        ).value;

        if (!novaSenha || !confirmaSenha) {
          Swal.showValidationMessage("VocÃª precisa preencher todos os campos.");
          return;
        }
        if (!regexSenha.test(novaSenha)) {
          Swal.showValidationMessage(
            "A senha deve ter pelo menos 8 caracteres, uma letra maiÃºscula, um nÃºmero e um caractere especial.",
          );
          return;
        }
        if (novaSenha !== confirmaSenha) {
          Swal.showValidationMessage("As senhas nÃ£o sÃ£o iguais.");
          return;
        }

        try {
          const resposta = await fetch(
            `${API_BASE_URL}/usuarioatualizar/${usuarioLogadoId}`,
            {
              method: "PATCH",
              headers: authHeaders(),
              body: JSON.stringify({ password: novaSenha }),
            },
          );
          if (!resposta.ok) {
            Swal.showValidationMessage(`Erro ${resposta.status} ao salvar`);
            return;
          }
          return true;
        } catch (erro) {
          Swal.showValidationMessage(`Erro ao salvar: ${erro}`);
        }
      },
    });

    if (result.isConfirmed) {
      setSenhaDefinida(true);
      Swal.fire({
        icon: "success",
        title: "Senha criada!",
        text: "Agora vocÃª pode usar e-mail ou CPF com senha para entrar.",
        timer: 2500,
        showConfirmButton: false,
      });
    }
  };

  const editarSenha = async () => {
    if (!usuarioLogadoId) return;

    // Contas criadas via Google nÃ£o tÃªm senha: abre o fluxo de "primeira senha",
    // que nÃ£o pede a senha atual (ela nÃ£o existe ainda).
    const temSenhaAtual = Boolean(perfilusu?.usu_senha) || senhaDefinida;

    if (!temSenhaAtual) {
      await criarPrimeiraSenha();
      return;
    }

    const result = await Swal.fire({
      title: "Trocar senha",
      html: `
      <input id="senhaAtual" type="password" class="swal2-input" placeholder="Senha atual">
      <input id="novaSenha" type="password" class="swal2-input" placeholder="Nova senha">
      <input id="confirmaSenha" type="password" class="swal2-input" placeholder="Confirmar a nova senha">
    `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "Salvar",
      cancelButtonText: "Cancelar",
      customClass: {
        confirmButton: "btn-salvar",
        cancelButton: "btn-cancelar",
      },
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      preConfirm: async () => {
        const senhaAtual = (
          document.getElementById("senhaAtual") as HTMLInputElement
        ).value;
        const novaSenha = (
          document.getElementById("novaSenha") as HTMLInputElement
        ).value;
        const confirmaSenha = (
          document.getElementById("confirmaSenha") as HTMLInputElement
        ).value;

        if (!senhaAtual || !novaSenha || !confirmaSenha) {
          Swal.showValidationMessage("VocÃª precisa preencher todos os campos.");
          return;
        }
        if (!regexSenha.test(novaSenha)) {
          Swal.showValidationMessage(
            "A senha deve ter pelo menos 8 caracteres, uma letra maiÃºscula, um nÃºmero e um caractere especial.",
          );
          return;
        }
        if (novaSenha !== confirmaSenha) {
          Swal.showValidationMessage("As senhas nÃ£o sÃ£o iguais.");
          return;
        }

        try {
          // 1) confere a senha atual
          const comparar = await fetch(
            `${API_BASE_URL}/senhaCompare/${usuarioLogadoId}`,
            {
              method: "POST",
              headers: authHeaders(),
              body: JSON.stringify({ password: senhaAtual }),
            },
          );
          if (!comparar.ok) {
            Swal.showValidationMessage("Senha atual incorreta");
            return;
          }

          // 2) troca pela nova
          const resposta = await fetch(
            `${API_BASE_URL}/usuarioatualizar/${usuarioLogadoId}`,
            {
              method: "PATCH",
              headers: authHeaders(),
              body: JSON.stringify({ [CAMPOS_API["usu_senha"]]: novaSenha }),
            },
          );
          if (!resposta.ok) {
            Swal.showValidationMessage(`Erro ${resposta.status} ao salvar`);
            return;
          }
          return true;
        } catch (erro) {
          Swal.showValidationMessage(`Erro ao salvar: ${erro}`);
        }
      },
    });

    if (result.isConfirmed) {
      Swal.fire({
        icon: "success",
        title: "Senha alterada!",
        timer: 1500,
        showConfirmButton: false,
      });
    }
  };

  const [fotoPreview, setFotoPreview] = useState<string | null>(null);

  const handleFotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;

    try {
      if (!["image/jpeg", "image/png", "image/webp"].includes(arquivo.type)) {
        await Swal.fire({
          icon: "warning",
          title: "Formato invÃ¡lido!",
          text: "Selecione uma imagem JPEG, PNG ou WebP.",
        });
        return;
      }

      if (arquivo.size > 2 * 1024 * 1024) {
        await Swal.fire({
          icon: "warning",
          title: "Imagem muito grande!",
          text: "A imagem deve ter no mÃ¡ximo 2 MB.",
        });
        return;
      }

      if (!usuarioLogadoId) {
        throw new Error("UsuÃ¡rio nÃ£o identificado.");
      }

      const foto = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
          if (typeof reader.result === "string") {
            resolve(reader.result);
          } else {
            reject(new Error("NÃ£o foi possÃ­vel ler a imagem."));
          }
        };

        reader.onerror = () => reject(new Error("Falha ao ler a imagem."));
        reader.readAsDataURL(arquivo);
      });

      // Exibe o carregamento sem bloquear a execuÃ§Ã£o
      void Swal.fire({
        title: "Salvando foto...",
        text: "Aguarde um instante.",
        allowOutsideClick: false,
        showConfirmButton: false,
        didOpen: () => Swal.showLoading(),
      });

  

      const resposta = await fetch(
        `${API_BASE_URL}/usuarioatualizar/${usuarioLogadoId}`,
        {
          method: "PATCH",
          headers: authHeaders(),
          body: JSON.stringify({ foto }),
        },
      );

      const resultado = await resposta.json();

      if (!resposta.ok) {
        throw new Error(
          resultado.error || resultado.erro || `Erro HTTP ${resposta.status}`,
        );
      }

      // Atualiza a foto globalmente somente apÃ³s o sucesso
      updateUserPicture(foto);

      const fotoSalva =
        resultado.usu_foto ?? resultado.usuario?.usu_foto ?? foto;

      setFotoPreview(fotoSalva);
      setPerfilusu((prev: any) => ({
        ...prev,
        usu_foto: fotoSalva,
      }));

      await Swal.fire({
        icon: "success",
        title: "Foto atualizada!",
        text: "Sua foto de perfil foi salva com sucesso.",
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (erro) {
      console.error("Erro ao atualizar foto:", erro);

      await Swal.fire({
        icon: "error",
        title: "NÃ£o foi possÃ­vel salvar!",
        text:
          erro instanceof Error ? erro.message : "Ocorreu um erro inesperado.",
        confirmButtonText: "Fechar",
      });
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div className="perfil-page">
      <header className="perfil-header">
        <div className="perfil-header-top">
          <img src={LogoBranco} className="logobranco" alt="Logo DivideAqui" />
          <BtnClose onClick={() => {
              if (usuarioLogadoId) { navigate(`/perfilparticipante/${usuarioLogadoId}`, {
                  replace: true,
                });
              }
            }}
          />
        </div>

        <p className="ola-usuario">
          OlÃ¡,{" "}
          <span className="nome-usuario-color">
            {formatDisplayName(perfilusu?.usu_nome || user?.name)}
          </span>
          !
        </p>

        <div className="avatar-wrapper">
          <input
            type="file"
            id="upload-foto"
            accept="image/*"
            hidden
            onChange={handleFotoChange}
          />

          {fotoPreview || perfilusu?.usu_foto || user?.picture ? (
            <img
              src={fotoPreview || perfilusu?.usu_foto || user?.picture}
              className="avatar-img"
              alt={user?.name || "Foto do usuÃ¡rio"}
            />
          ) : (
            <div className="avatar-fallback">
              {user?.name?.trim()?.charAt(0)?.toUpperCase() || "U"}
            </div>
          )}

          <label htmlFor="upload-foto" className="avatar-editar">
            <FaPen />
          </label>
        </div>
      </header>
      <div className="context">
        <div className="perfil-card">
          <div className="form-group">
            <label>Nome do UsuÃ¡rio:</label>
            <div className="input-wrapper" onClick={() => editarCampo("usu_nome", "nome")}>
              <input
                type="text"
                name="nome"
                placeholder="Nome completo"
                value={perfilusu?.usu_nome ?? ""}
                readOnly
              />
              <FaPen
                className="icone-caneta"
                style={{ cursor: "pointer" }}
              />
            </div>
          </div>

          <div className="form-group">
            <label>DescriÃ§Ã£o:</label>
            <div className="input-wrapper" onClick={() => editarCampo("usu_descricao", "DescriÃ§Ã£o")}>
              <input
                type="text"
                name="descricao"
                placeholder="Escreva uma breve descriÃ§Ã£o sobre vocÃª."
                value={perfilusu?.usu_descricao ?? ""}
                readOnly
              />
              <FaPen
                className="icone-caneta"
                style={{ cursor: "pointer" }}
              />
            </div>
          </div>

          <div className="form-group">
            <label>Data de Nascimento:</label>
            <div className="input-wrapper" onClick={() => editarCampo("usu_data_nasc", "dataNascimento", "date")}>
              <input
                id="dataNascimento-meuperfil"
                type="date"
                name="dataNascimento"
                value={perfilusu?.usu_data_nasc?.slice(0, 10) ?? ""}
                readOnly
                required
              />
              <FaPen
                className="icone-caneta"
                style={{ cursor: "pointer" }}
              />
            </div>
          </div>

          <div className="form-group">
            <label>CPF:</label>
            <div className="input-wrapper">
              <input
                type="text"
                name="cpf"
                placeholder="000.000.000-00"
                maxLength={14}
                pattern="\d{3}\.\d{3}\.\d{3}-\d{2}"
                value={perfilusu?.usu_cpf ?? ""}
                readOnly
              />
            </div>
          </div>

          <div className="form-group">
            <label>NÃºmero de Telefone:</label>
            <div className="input-wrapper"  onClick={() => editarCampo("usu_telefone", "telefone")}>
              <input
                type="tel"
                name="telefone"
                placeholder="(00) 00000-0000"
                pattern="\([0-9]{2}\) [0-9]{5}-[0-9]{4}"
                value={perfilusu?.usu_telefone ?? ""}
                readOnly
              />
              <FaPen
                className="icone-caneta"
                style={{ cursor: "pointer" }}
              />
            </div>
          </div>

          <div className="form-group">
            <label>E-mail:</label>
            <div className="input-wrapper" onClick={() => editarCampo("usu_email", "email")}>
              <input
                type="email"
                name="email"
                placeholder="emaildousuario@gmail.com"
                value={perfilusu?.usu_email ?? ""}
                readOnly
              />
              <FaPen
                className="icone-caneta"
                style={{ cursor: "pointer" }}
              />
            </div>
          </div>

          <div className="form-group">
            <label>Senha:</label>
            <div className="input-wrapper" onClick={editarSenha}>
              <input
                type="password"
                name="senha"
                placeholder="***********************"
                readOnly
              />
              <FaPen
                className="icone-caneta"
                style={{ cursor: "pointer" }}
              />
            </div>
          </div>
        </div>
      </div>
      <footer></footer>
    </div>
  );
}
