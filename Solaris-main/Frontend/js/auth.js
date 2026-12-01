// ======================= LOGIN E CADASTRO =======================
document.addEventListener('DOMContentLoaded', () => {
    const areaAcesso       = document.getElementById('area-acesso');
    const botaoLogin       = document.getElementById('botao-login');
    const painelLogin      = document.getElementById('painel-login');
    const painelCadastro   = document.getElementById('painel-cadastro');
    const formLogin        = document.getElementById('form-login');
    const formCadastro     = document.getElementById('form-cadastro');
    const botaoIrCadastro  = document.getElementById('botao-ir-cadastro');
    const botaoIrLogin     = document.getElementById('botao-ir-login');
    const botaoLimpar      = document.getElementById('botao-limpar');
    const msgBox           = document.getElementById('mensagem');
    const inputCpf         = document.getElementById('cpf-cliente');
    const inputTel         = document.getElementById('numero-cliente');
  
    // ---------- Olhinho: mostrar / ocultar senha ----------
    document.querySelectorAll('.btn-olho').forEach((btn) => {
      btn.addEventListener('click', () => {
        const alvo = document.getElementById(btn.dataset.alvo);
        if (!alvo) return;
  
        const mostrando = alvo.type === 'text';
        alvo.type = mostrando ? 'password' : 'text';
        btn.setAttribute('aria-pressed', String(!mostrando));
        btn.setAttribute('aria-label', mostrando ? 'Mostrar senha' : 'Ocultar senha');
        btn.textContent = mostrando ? '👁️' : '🙈';
        alvo.focus();
      });
    });
  
    // ---------- Utilitário de mensagem ----------
    let msgTimer = null;
    function mostrarMensagem(texto, erro = false) {
      if (!msgBox) return;
      msgBox.textContent = texto;
      msgBox.classList.toggle('erro', erro);
      msgBox.hidden = false;
      clearTimeout(msgTimer);
      msgTimer = setTimeout(() => { msgBox.hidden = true; }, 5000);
    }
  
    // ---------- Abrir / fechar área de acesso ----------
    if (botaoLogin && areaAcesso) {
      botaoLogin.addEventListener('click', () => {
        const aberto = botaoLogin.getAttribute('aria-expanded') === 'true';
        botaoLogin.setAttribute('aria-expanded', String(!aberto));
        areaAcesso.hidden = aberto;
        if (!aberto) {
          const primeiro = painelLogin.hidden ? null : document.getElementById('login-email');
          if (primeiro) setTimeout(() => primeiro.focus(), 100);
        }
      });
    }
  
    // ---------- Alternar painéis ----------
    function mostrarLogin() {
      painelLogin.hidden = false;
      painelCadastro.hidden = true;
      const foco = document.getElementById('login-email');
      if (foco) foco.focus();
    }
  
    function mostrarCadastro() {
      painelLogin.hidden = true;
      painelCadastro.hidden = false;
      const foco = document.getElementById('nome-cliente');
      if (foco) foco.focus();
    }
  
    if (botaoIrCadastro) botaoIrCadastro.addEventListener('click', mostrarCadastro);
    if (botaoIrLogin)    botaoIrLogin.addEventListener('click', mostrarLogin);
  
    // ---------- Máscaras ----------
    function mascaraCpf(v) {
      return v.replace(/\D/g, '')
              .replace(/(\d{3})(\d)/, '$1.$2')
              .replace(/(\d{3})(\d)/, '$1.$2')
              .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
              .slice(0, 14);
    }
    function mascaraTel(v) {
      return v.replace(/\D/g, '')
              .replace(/^(\d{2})(\d)/, '($1) $2')
              .replace(/(\d{5})(\d)/, '$1-$2')
              .slice(0, 15);
    }
  
    if (inputCpf) inputCpf.addEventListener('input', (e) => {
      e.target.value = mascaraCpf(e.target.value);
    });
    if (inputTel) inputTel.addEventListener('input', (e) => {
      e.target.value = mascaraTel(e.target.value);
    });
  
    const api = 'http://127.0.0.1:8000/clientes';
    async function enviar(path, dados) {
      const r = await fetch(api + path, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(dados)});
      const j = await r.json();
      if (!r.ok) throw new Error(Array.isArray(j.detail) ? j.detail.map(x=>x.msg).join('; ') : j.detail || 'Erro na API');
      return j;
    }
    formCadastro?.addEventListener('submit', async e => {
      e.preventDefault();
      const v = id => document.getElementById(id).value.trim();
      const btn = e.submitter; if(btn) btn.disabled=true;
      try {
        await enviar('', {nome_cliente:v('nome-cliente'),cpf_cliente:v('cpf-cliente'),rg_cliente:v('rg-cliente'),numero_cliente:v('numero-cliente'),email_cliente:v('email-cliente'),senha:document.getElementById('senha-cliente').value,endereco_cliente:v('endereco-cliente'),tipo_imovel_cliente:v('tipo-imovel-cliente'),renda_mensal_cliente:v('renda-cliente')});
        formCadastro.reset(); mostrarLogin(); mostrarMensagem('Cadastro realizado! Faça login.');
      } catch(err) { mostrarMensagem(err.message,true); } finally {if(btn) btn.disabled=false;}
    });
    botaoLimpar?.addEventListener('click',()=>formCadastro.reset());
    formLogin?.addEventListener('submit', async e=>{
      e.preventDefault(); const btn=e.submitter; if(btn) btn.disabled=true;
      try {
        const j=await enviar('/login',{email_cliente:document.getElementById('login-email').value.trim(),senha:document.getElementById('login-senha').value});
        window.SolarisSessao.entrar(j.cliente || j); formLogin.reset(); areaAcesso.hidden=true; botaoLogin.setAttribute('aria-expanded','false'); mostrarMensagem('Bem-vindo(a), '+(j.cliente || j).nome_cliente+'!');
      } catch(err) {mostrarMensagem(err.message,true);} finally {if(btn) btn.disabled=false;}
    });
  });
