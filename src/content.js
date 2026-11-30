export const CONTENT = {
  brand: 'Quimitrat',

  nav: {
    links: [
      { href: '/sobre', label: 'Sobre' },
      { href: '/linhas', label: 'Linhas' },
      { href: '/aplicacoes', label: 'Aplicações' },
      { href: '/volume', label: 'Volume' },
    ],
    ctaLabel: 'Pedir orçamento',
    mobileCtaLabel: 'Orçamento',
    menuOpenLabel: 'Menu',
    menuCloseLabel: 'Fechar',
  },

  hero: {
    title: 'Pureza começa no carvão certo.',
    lead: 'Carvão ativado granulado, em pó e em pellet, para água e muitas outras aplicações.',
    cta: 'Pedir orçamento',
    flowLabels: {
      left: 'Entra com impurezas',
      right: 'Sai tratada',
    },
    stages: [
      'A água chega turva com impurezas em suspensão.',
      'Ao atravessar o leito, o fluxo contorna cada grão.',
      'As impurezas aderem nos poros da superfície do carvão.',
      'Do outro lado, a água sai limpa.',
      'Pronto para cotar o volume da sua operação?',
    ],
  },

  history: {
    title: 'Nossa história',
    headline:
      'A Quimitrat nasceu para atender quem precisa de carvão ativado em volumes que os grandes fornecedores não priorizam.',
    body: 'Atuamos na compra e revenda fracionada para operações de menor porte, aproximando quem usa carvão ativado no dia a dia de um atendimento direto e compatível com a sua demanda.',
  },

  purpose: {
    objective: {
      label: 'Objetivo',
      text: 'Levar carvão ativado a empresas menores, na quantidade que cada operação precisa.',
    },
    vision: {
      label: 'Visão',
      text: 'Ser a primeira lembrança de quem compra carvão ativado em menor volume.',
    },
    values: {
      label: 'Valores',
      items: [
        'Clareza na indicação',
        'Compromisso com o combinado',
        'Atendimento próximo',
      ],
    },
  },

  lines: {
    title: 'Linhas',
    subtitle: 'Formatos disponíveis para diferentes rotinas de filtração e tratamento.',
    useLabelPrefix: 'Usar',
    items: [
      {
        id: 'granulado',
        name: 'Granulado',
        summary: 'Grãos irregulares para leitos filtrantes e passagem contínua de água ou fluidos.',
        useLabel: 'Usar granulado no orçamento',
      },
      {
        id: 'po',
        name: 'Pó',
        summary: 'Granulometria fina para dosagem direta em tanque e contato rápido em batelada.',
        useLabel: 'Usar pó no orçamento',
      },
      {
        id: 'pellet',
        name: 'Pellet',
        summary: 'Cilindros extrudados indicados para fluxo de ar, gases e colunas de baixa perda de carga.',
        useLabel: 'Usar pellet no orçamento',
      },
    ],
  },

  applications: {
    title: 'Aplicações',
    subtitle: 'Onde o carvão ativado costuma atuar no dia a dia das operações.',
    formatsLabel: 'Formatos usuais',
    items: [
      {
        id: 'agua',
        name: 'Água',
        description: 'Remoção de cor, odor, sabor, cloro residual e compostos orgânicos em sistemas de tratamento, filtração e reuso.',
        formats: ['Granulado', 'Pó'],
      },
      {
        id: 'alimentos',
        name: 'Alimentos e bebidas',
        description: 'Clarificação, desodorização e ajuste sensorial em etapas de filtração e refino de processo.',
        formats: ['Pó', 'Granulado'],
      },
      {
        id: 'ar',
        name: 'Ar e gases',
        description: 'Retenção de odores, solventes e vapores orgânicos em sistemas de exaustão, ventilação e colunas gasosas.',
        formats: ['Pellet', 'Granulado'],
      },
      {
        id: 'quimicos',
        name: 'Processos químicos',
        description: 'Purificação, descoloração e remoção de contaminantes indesejados em correntes e bateladas industriais.',
        formats: ['Granulado', 'Pó', 'Pellet'],
      },
    ],
  },

  volume: {
    title: 'Volume',
    subtitle: 'Clique nos sacos para montar uma estimativa e preencher o orçamento automaticamente.',
    weightOptionsKg: [20, 25],
    defaultWeightKg: 25,
    weightSelectorLabel: 'Peso da embalagem',
    note: 'Embalagens disponíveis em sacos de 20 kg ou 25 kg.',
    maxQuickSacks: 12,
    addOneLabel: '+ 1 saco',
    resetLabel: 'Limpar seleção',
    sendLabel: 'Levar volume ao orçamento',
    summarySackSingular: 'saco',
    summarySackPlural: 'sacos',
    sackUnitLabel: 'saco',
  },

  quote: {
    title: 'Pedir orçamento',
    subtitle: 'Preencha o básico e copie o pedido pronto para enviar pelo canal de sua preferência.',
    fields: {
      nameLabel: 'Nome ou empresa',
      namePlaceholder: 'Como prefere ser chamado',
      lineLabel: 'Linha de interesse',
      volumeLabel: 'Volume estimado',
      volumePlaceholder: 'Ex.: 4 sacos de 25 kg (100 kg)',
      notesLabel: 'Aplicação ou observação',
      notesPlaceholder: 'Conte brevemente onde vai usar o carvão ativado',
    },
    copyButton: 'Copiar pedido pronto',
    copiedFeedback: 'Pedido copiado. Cole no WhatsApp ou e-mail para enviar.',
    copyFallbackHint: 'Selecione e copie o texto ao lado se o navegador bloquear a cópia automática.',
    previewTitle: 'Mensagem pronta',
    whatsappButton: 'Enviar pelo WhatsApp',
    emailButton: 'Enviar por e-mail',
    emailSubject: 'Orçamento de carvão ativado — Quimitrat',
    infoTitle: 'Atendimento comercial',
    infoItems: [
      { label: 'WhatsApp', value: '(41) 99117-0888', href: 'https://wa.me/5541991170888' },
      { label: 'E-mail', value: 'quimitrat@gmail.com', href: 'mailto:quimitrat@gmail.com' },
      { label: 'Embalagens', value: 'Sacos de 20 kg ou 25 kg' },
      { label: 'Entrega', value: 'Curitiba — PR · Todo o Brasil' },
    ],
    defaultCompanyLabel: 'Não informado',
    defaultNotesLabel: 'Nenhuma observação adicional',
  },

  footer: {
    contacts: [
      { label: 'E-mail', value: 'quimitrat@gmail.com', href: 'mailto:quimitrat@gmail.com' },
      { label: 'WhatsApp (Comercial)', value: '(41) 99117-0888', href: 'https://wa.me/5541991170888' },
      { label: 'Localização e entrega', value: 'Curitiba — PR · Entrega em todo o Brasil' },
    ],
  },
};
