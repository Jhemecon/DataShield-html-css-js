/** @typedef {{ id: string; text: string; category: string; options: { label: string; score: number }[] }} Question */

/** @type {Question[]} */
const QUESTIONS = [
  {
    id: "q1",
    text: "Você reutiliza a mesma senha em vários sites ou aplicativos?",
    category: "Senhas",
    options: [
      { label: "Nunca — cada conta tem senha exclusiva", score: 0 },
      { label: "Em poucas contas sem dados sensíveis", score: 2 },
      { label: "Na maioria das contas", score: 4 },
    ],
  },
  {
    id: "q2",
    text: "A autenticação em duas etapas (2FA) está ativa nas contas importantes (e-mail, banco, redes)?",
    category: "Autenticação",
    options: [
      { label: "Sim, em todas que oferecem", score: 0 },
      { label: "Em algumas", score: 2 },
      { label: "Não uso 2FA", score: 4 },
    ],
  },
  {
    id: "q3",
    text: "Ao receber link por SMS, WhatsApp ou e-mail, o que costuma fazer?",
    category: "Phishing",
    options: [
      { label: "Confiro o remetente e a URL antes de clicar", score: 0 },
      { label: "Clico se parecer conhecido", score: 3 },
      { label: "Clico logo para resolver rápido", score: 5 },
    ],
  },
  {
    id: "q4",
    text: "Em redes Wi-Fi públicas, você acessa conta bancária ou compras?",
    category: "Redes",
    options: [
      { label: "Evito ou uso VPN / dados móveis", score: 0 },
      { label: "Às vezes, só para coisas simples", score: 2 },
      { label: "Sim, normalmente", score: 4 },
    ],
  },
  {
    id: "q5",
    text: "Com que frequência atualiza sistema, apps e antivírus?",
    category: "Dispositivos",
    options: [
      { label: "Assim que há atualização", score: 0 },
      { label: "De vez em quando", score: 2 },
      { label: "Raramente ou nunca", score: 4 },
    ],
  },
  {
    id: "q6",
    text: "Compartilha dados pessoais (documentos, endereço, telefone) em grupos abertos ou com desconhecidos?",
    category: "Compartilhamento",
    options: [
      { label: "Quase nunca, só o necessário", score: 0 },
      { label: "Às vezes em promoções ou sorteios", score: 3 },
      { label: "Com frequência, sem pensar muito", score: 5 },
    ],
  },
  {
    id: "q7",
    text: "Celular e computador ficam bloqueados quando você se ausenta?",
    category: "Dispositivos",
    options: [
      { label: "Sempre, com senha/PIN/biometria", score: 0 },
      { label: "Na maioria das vezes", score: 1 },
      { label: "Frequentemente desbloqueados", score: 4 },
    ],
  },
  {
    id: "q8",
    text: "Já informou senha ou código de verificação por mensagem a alguém?",
    category: "Phishing",
    options: [
      { label: "Nunca", score: 0 },
      { label: "Uma vez, sem entender o golpe", score: 4 },
      { label: "Já compartilhei códigos ou senhas", score: 6 },
    ],
  },
];

const SIMULATOR_SCENARIOS = [
  {
    id: "phish-sms",
    title: "SMS de “compra suspeita”",
    story:
      'Você recebe: "Compra de R$ 2.890 detectada. Cancele em: bit.ly/cancela-agora". O link não é do seu banco.',
    choices: [
      {
        text: "Clicar no link e informar os dados para cancelar",
        correct: false,
        feedback:
          "Página falsa de phishing. O golpista coleta login e dados. Ligue ou use o app oficial digitando o endereço você mesmo.",
      },
      {
        text: "Ignorar o link e abrir o app do banco para conferir",
        correct: true,
        feedback:
          "Correto. Canais oficiais não dependem de links encurtados. Na dúvida, confirme por número conhecido.",
      },
      {
        text: "Responder ao SMS com sua senha para provar identidade",
        correct: false,
        feedback:
          "Nunca compartilhe senhas ou códigos por mensagem. Bancos legítimos não pedem isso.",
      },
    ],
  },
  {
    id: "wifi",
    title: "Wi-Fi do shopping",
    story: 'Rede aberta "FREE_WIFI_MALL". Você precisa ver saldo e fazer um PIX.',
    choices: [
      {
        text: "Usar o Wi-Fi e abrir o app do banco",
        correct: false,
        feedback:
          "Redes públicas permitem interceptação. Prefira dados móveis ou VPN em transações.",
      },
      {
        text: "Usar 4G/5G ou esperar uma rede confiável",
        correct: true,
        feedback:
          "Boa decisão. Reduz o risco de observação do tráfego em redes abertas.",
      },
      {
        text: "Pedir a senha da rede a um desconhecido",
        correct: false,
        feedback:
          "Além de não resolver a segurança, você ainda entrega dados a estranhos. Use a sua conexão móvel.",
      },
    ],
  },
  {
    id: "anexo",
    title: "Anexo inesperado",
    story: 'E-mail: "Fatura em anexo — clique para abrir". Você não esperava essa cobrança.',
    choices: [
      {
        text: "Abrir o anexo imediatamente",
        correct: false,
        feedback:
          "Anexos inesperados podem instalar malware. Confirme com o remetente por canal alternativo antes de abrir.",
      },
      {
        text: "Verificar remetente, não abrir e acessar o serviço pelo site oficial",
        correct: true,
        feedback:
          "Previne ransomware e spyware. Exemplo citado na cartilha: um anexo pode instalar programa malicioso.",
      },
      {
        text: "Encaminhar para os colegas perguntando se eles também receberam",
        correct: false,
        feedback:
          "Encaminhar pode espalhar o malware. Avise a equipe de TI sem abrir nem redistribuir o arquivo.",
      },
    ],
  },
  {
    id: "incidente",
    title: "Suspeita de invasão",
    story: "Notificação de login em outro país na sua conta de e-mail.",
    choices: [
      {
        text: "Trocar senha em dispositivo confiável, ativar 2FA e avisar o suporte",
        correct: true,
        feedback:
          "Alinhado à cartilha: pare a ação, avise responsáveis, troque senhas e guarde evidências (prints, horários).",
      },
      {
        text: "Só ignorar porque ainda consigo entrar",
        correct: false,
        feedback:
          "A conta pode estar comprometida. Aja rápido: senha nova, 2FA e revisão dos dispositivos conectados.",
      },
      {
        text: "Criar uma conta nova e abandonar a antiga sem avisar ninguém",
        correct: false,
        feedback:
          "Abandonar a conta não expulsa o invasor e pode bloquear a recuperação. Recupere o acesso e avise seus contatos.",
      },
    ],
  },
  {
    id: "pix-comprovante",
    title: "Comprovante de PIX falso",
    story:
      "Você vende um item em um marketplace. O comprador manda a foto de um comprovante e pede para você entregar o produto na hora.",
    choices: [
      {
        text: "Conferir o saldo no app oficial do banco antes de entregar",
        correct: true,
        feedback:
          "Correto. Comprovante é apenas imagem: quem confirma o pagamento é o seu app ou extrato oficial.",
      },
      {
        text: "Confiar na imagem, afinal tem logo do banco e código",
        correct: false,
        feedback:
          "Imagens e comprovantes são fáceis de editar. Golpistas usam prints falsos justamente para apressar a entrega.",
      },
      {
        text: "Enviar seus dados bancários para o comprador “confirmar”",
        correct: false,
        feedback:
          "Nunca envie dados bancários ou códigos para terceiros. O pagamento deve aparecer na sua conta, não em mensagens.",
      },
    ],
  },
  {
    id: "codigo-whatsapp",
    title: "Código de verificação no WhatsApp",
    story:
      'Um contato conhecido pede: "Recebi um código no seu número por engano. Pode me mandar? É urgente!"',
    choices: [
      {
        text: "Não repassar e confirmar por ligação ou vídeo com a pessoa",
        correct: true,
        feedback:
          "Correto. O código pode dar acesso à sua conta. Confirme a identidade por outro canal antes de qualquer coisa.",
      },
      {
        text: "Enviar rápido para ajudar a pessoa",
        correct: false,
        feedback:
          "Pressa é a ferramenta do golpe. Códigos de verificação são pessoais e nunca devem ser compartilhados.",
      },
      {
        text: "Enviar só os três primeiros dígitos",
        correct: false,
        feedback:
          "Nem parte do código. Qualquer fragmento ajuda a completar a invasão. Não compartilhe nada.",
      },
    ],
  },
  {
    id: "perfil-falso",
    title: "Perfil falso de familiar",
    story:
      'Uma conta parecida com a da sua mãe manda mensagem: "Troquei de número. Preciso de um PIX urgente, depois te devolvo."',
    choices: [
      {
        text: "Ligar para o número antigo ou falar pessoalmente antes de qualquer pagamento",
        correct: true,
        feedback:
          "Correto. Golpistas clonam fotos e nomes. A confirmação por um canal que você já conhecia evita o prejuízo.",
      },
      {
        text: "Fazer o PIX imediatamente por ser família",
        correct: false,
        feedback:
          "Urgência e vínculo afetivo são usados para desligar o senso crítico. Confirme sempre antes de pagar.",
      },
      {
        text: "Clicar no link que ela mandou para “atualizar o cadastro”",
        correct: false,
        feedback:
          "O link provavelmente leva a uma página falsa. Não clique; confirme a história por outro canal.",
      },
    ],
  },
  {
    id: "pendrive",
    title: "Pendrive encontrado",
    story:
      "Você encontra um pendrive no estacionamento com a etiqueta “folha de pagamento”. A curiosidade bate.",
    choices: [
      {
        text: "Entregar à segurança ou ao setor de TI sem conectar",
        correct: true,
        feedback:
          "Correto. Dispositivos abandonados podem conter malware. Quem trata isso é a equipe responsável.",
      },
      {
        text: "Plugar no seu computador pessoal para descobrir o dono",
        correct: false,
        feedback:
          "Pode executar programas maliciosos automaticamente. Nunca conecte dispositivos de origem desconhecida.",
      },
      {
        text: "Abrir só uma pastinha, sem clicar em nada",
        correct: false,
        feedback:
          "Só conectar já pode ser suficiente para infectar o computador. Não existe “espiada segura”.",
      },
    ],
  },
];

/** Resumos nas orientações — conteúdo completo na cartilha externa */
const QUICK_TIPS = [
  {
    title: "Senhas fortes e únicas",
    summary: "Uma senha diferente para cada conta importante.",
    details: [
      "Use frases longas (12+ caracteres) ou um gerenciador de senhas.",
      "Nunca reutilize a senha do e-mail: ela é a chave de recuperação das outras contas.",
      "Não compartilhe senhas nem códigos de verificação por mensagem.",
    ],
  },
  {
    title: "Verificação em duas etapas (2FA)",
    summary: "Um segundo cadeado mesmo se a senha vazar.",
    details: [
      "Ative 2FA em e-mail, banco e redes sociais.",
      "Prefira app autenticador ou chave física a SMS quando possível.",
      "Guarde os códigos de recuperação em local seguro e offline.",
    ],
  },
  {
    title: "Phishing e links suspeitos",
    summary: "Urgência, prêmio e medo são sinais clássicos de golpe.",
    details: [
      "Confira remetente e endereço antes de clicar em qualquer link.",
      "Digite o endereço do banco ou serviço manualmente no navegador.",
      "Desconfie de links encurtados, anexos inesperados e pedidos de código.",
    ],
  },
  {
    title: "Wi-Fi e redes públicas",
    summary: "Rede aberta não é lugar para banco, compras ou PIX.",
    details: [
      "Use dados móveis ou VPN para transações sensíveis.",
      "Evite inserir senhas em redes abertas ou sem senha.",
      "Desative a conexão automática a redes desconhecidas.",
    ],
  },
  {
    title: "Atualizações e dispositivos",
    summary: "Atualizar fecha portas que criminosos costumam usar.",
    details: [
      "Mantenha sistema, apps e navegador atualizados.",
      "Ative bloqueio de tela com PIN, senha ou biometria.",
      "Instale apps apenas das lojas oficiais e revise as permissões.",
    ],
  },
  {
    title: "Compartilhamento e privacidade",
    summary: "Minimize o que você publica, envia e autoriza.",
    details: [
      "Compartilhe apenas o necessário — documentos e endereço têm valor para golpistas.",
      "Revise quem pode ver suas publicações e os dados do seu perfil.",
      "Cuidado com sorteios e cadastros que pedem dados excessivos (LGPD, art. 6º).",
    ],
  },
  {
    title: "Se algo der errado",
    summary: "Agir rápido reduz o estrago de um incidente.",
    details: [
      "Troque a senha em um dispositivo confiável e ative 2FA.",
      "Avise o suporte oficial e revise os dispositivos conectados à conta.",
      "Guarde evidências (prints e horários) e acompanhe movimentações.",
    ],
  },
];

const RECOMMENDATIONS_BY_LEVEL = {
  baixo: [
    "Mantenha 2FA ativo e revise permissões de apps periodicamente.",
    "Continue evitando Wi-Fi público para transações sensíveis.",
    "Ajude colegas a reconhecer sinais de phishing.",
  ],
  medio: [
    "Priorize senhas únicas e um gerenciador de senhas.",
    "Ative 2FA em todas as contas que ainda não possuem.",
    "Revise o que compartilha em redes e grupos abertos.",
    "Consulte a cartilha (menu Cartilha) para aprofundar cada tema.",
  ],
  alto: [
    "Troque senhas reutilizadas imediatamente (em ambiente confiável).",
    "Ative 2FA e remova permissões excessivas de aplicativos.",
    "Não clique em links de urgência — confirme sempre pelo canal oficial.",
    "Evite Wi-Fi público para banco e compras até revisar seus hábitos.",
    "Leia a cartilha completa e repita o questionário após mudanças de hábito.",
  ],
};

const RECOMMENDATIONS_BY_CATEGORY = {
  Senhas: "Use senhas exclusivas e longas; considere um gerenciador. Nunca informe senhas reais neste ou em outros sites suspeitos.",
  Autenticação: "Ative 2FA em e-mail, banco e redes. Guarde códigos de recuperação em local seguro.",
  Phishing: "Desconfie de urgência e links encurtados. Digite o endereço do serviço manualmente.",
  Redes: "Prefira dados móveis ou VPN em redes abertas.",
  Dispositivos: "Atualize sistema e apps; mantenha bloqueio de tela ativo.",
  Compartilhamento: "Compartilhe apenas o mínimo necessário (LGPD — minimização, art. 6º).",
};
