
// SOLARIS - Gerenciamento de sessão

(() => {

    const key = "solaris-sessao-v2";

    for (const k of [
        "solaris-clientes",
        "solaris-sessao",
        "solaris_cliente"
    ]) {
        localStorage.removeItem(k);
    }

    function ler() {
        try {
            return JSON.parse(sessionStorage.getItem(key));
        } catch {
            return null;
        }
    }

    function atualizar() {

        const nav = document.getElementById("menu-lateral");

        if (!nav) return;

        nav.querySelector("[data-sessao]")?.remove();

        const c = ler();

        if (!c) return;

        const a = document.createElement("a");

        a.href = "#";
        a.dataset.sessao = "1";
        a.textContent = "Sair (" + c.nome_cliente + ")";

        a.onclick = e => {

            e.preventDefault();

            sessionStorage.removeItem(key);

            atualizar();
        };

        nav.append(a);
    }

    window.SolarisSessao = {

        entrar(c) {

            sessionStorage.setItem(
                key,
                JSON.stringify({
                    id_cliente: c.id_cliente,
                    nome_cliente: c.nome_cliente
                })
            );

            atualizar();
        }
    };

    document.addEventListener(
        "DOMContentLoaded",
        atualizar
    );

})();


// SOLARIS - Perfil e configurações

document.addEventListener("DOMContentLoaded", () => {

    const menu = document.getElementById(
        "menu-acessibilidade"
    );

    if (!menu) return;

    const key = "solaris-sessao-v2";

    // Criar perfil

    const perfil = document.createElement("div");

    perfil.className = "solaris-perfil";

    // Criar avatar

    const avatar = document.createElement("div");

    avatar.className = "solaris-avatar";

    avatar.setAttribute("aria-hidden", "true");

    // Nome do usuário

    const nome = document.createElement("strong");

    perfil.append(avatar, nome);

    // Título das configurações

    const titulo = menu.querySelector("h4");

    if (titulo) {
        titulo.textContent = "Configurações";
    }

    menu.prepend(perfil);

    // Botão de sair

    const sair = document.createElement("button");

    sair.type = "button";

    sair.className = "solaris-sair";

    sair.textContent = "↪ Sair da conta";

    menu.append(sair);

    // Atualizar informações do perfil

    function atualizarPerfil() {

        let cliente = null;

        try {

            cliente = JSON.parse(
                sessionStorage.getItem(key)
            );

        } catch {}

        const texto = cliente?.nome_cliente || "Visitante";

        nome.textContent = texto;

        // Iniciais do nome no avatar

        avatar.textContent = cliente
            ? texto.trim()
                .split(/\s+/)
                .slice(0, 2)
                .map(s => s[0])
                .join("")
                .toUpperCase()
            : "☻";

        // Mostrar sair apenas quando estiver logado

        sair.hidden = !cliente;

        // Remover botão de sair do menu lateral

        document.querySelector(
            "#menu-lateral [data-sessao]"
        )?.remove();
    }

    // Logout

    sair.addEventListener("click", () => {

        sessionStorage.removeItem(key);

        atualizarPerfil();

        const home = document.querySelector("a.logo")?.href;

        if (home) {
            location.assign(home);
        }
    });

    // Atualizar perfil ao abrir configurações

    document.getElementById("btn-engrenagem")
        ?.addEventListener("click", atualizarPerfil);

    atualizarPerfil();

});
