export const PRODUCT_LINES = [
  {
    id: 'coco-fisico',
    category: 'Fase Líquida',
    filterTag: 'liquida',
    name: 'Carvão de Coco Ativado Fisicamente',
    badge: 'Granulado & Pó • Linha Ágil',
    summary:
      'Obtido por ativação física a vapor a partir de casca de coco selecionada. Alta microporosidade, elevada dureza mecânica e excelente performance na remoção de cloro, odores, sabor e micropoluentes orgânicos.',
    activation: 'Física (Vapor de Água)',
    granulometry: '8x30 • 12x40 • 20x50 mesh',
    iodine: '900 – 1100 mg/g',
    packaging: 'Sacos 25 kg • Big Bag 500 kg',
    hardness: 'Dureza > 95% (baixa abrasão)',
    idealFor: [
      'Estações de tratamento de água potável e poços artesianos',
      'Filtros industriais de processo, cervejarias e bebidas',
      'Aquicultura, osmose reversa (pré-tratamento) e deionizadores',
    ],
  },
  {
    id: 'madeira-quimico',
    category: 'Descoloração',
    filterTag: 'descoloracao',
    name: 'Carvão de Madeira Ativado Quimicamente',
    badge: 'Pulverizado • Alta Pureza',
    summary:
      'Estrutura fortemente mesoporosa desenvolvida por ativação química controlada. Especialmente indicado para reter moléculas de alto peso molecular responsáveis por cor, turbidez e impurezas orgânicas complexas.',
    activation: 'Química Controlada',
    granulometry: 'Malha 200 / 325 mesh (Pó)',
    iodine: 'Azul de Metileno elevado',
    packaging: 'Sacos 20/25 kg • Big Bag 450 kg',
    hardness: 'Alta velocidade de filtração em batelada',
    idealFor: [
      'Descoloração de açúcar líquido, xaropes, sucos e óleos vegetais',
      'Purificação de glicerina, ácidos orgânicos e síntese química fina',
      'Tratamento pontual em dosagem direta para efluentes complexos',
    ],
  },
  {
    id: 'peletizado-gas',
    category: 'Fase Gasosa',
    filterTag: 'gasosa',
    name: 'Carvão Peletizado / Extrudado',
    badge: 'Pellets 3mm e 4mm',
    summary:
      'Cilindros extrudados de geometria uniforme que minimizam a perda de carga em colunas de ar e gases. Versões padrão e impregnadas para adsorção de sulfeto de hidrogênio (H₂S), VOCs e controle de odores.',
    activation: 'Física / Extrusão Uniforme',
    granulometry: 'Cilindros 3,0 mm e 4,0 mm',
    iodine: 'CTC ≥ 60% • Alta Retenção',
    packaging: 'Sacos 25 kg • Big Bag 500 kg',
    hardness: 'Baixíssima perda de carga em fluxo contínuo',
    idealFor: [
      'Controle de odores em ETEs, estações elevatórias e cozinhas industriais',
      'Dessulfurização de biogás (remoção de H₂S) e proteção de motogeradores',
      'Filtros de cabines de pintura, solventes e recuperação de vapores',
    ],
  },
  {
    id: 'reativado-meios',
    category: 'Complementares',
    filterTag: 'complementares',
    name: 'Carvão Reativado & Meios Filtrantes',
    badge: 'Custo-Benefício • Carga Completa',
    summary:
      'Linha estratégica para redução de custo operacional em efluentes, combinada com fornecimento fracionado de meios filtrantes (Antracito, Zeólita, Areia/Seixo e Resinas) para montagem integral do seu filtro no mesmo pedido.',
    activation: 'Reativação Térmica / Leitos',
    granulometry: '8x30 mesh + Camadas Suporte',
    iodine: '800 – 950 mg/g + Meios',
    packaging: 'Sacos 25 kg • Pedidos Mistos',
    hardness: 'Fornecimento único de leito multicamada',
    idealFor: [
      'Polimento de efluentes industriais com excelente economia por kg',
      'Troca completa de cargas de filtros (seixo rolado + areia + antracito + carvão)',
      'Pequenas e médias operações que precisam de múltiplos materiais em um frete',
    ],
  },
];

export const COMPARISON_ROWS = [
  {
    criterion: 'Quantidade Mínima (MOQ)',
    factory: 'Lotes fechados de fábrica (1 a 10+ toneladas)',
    quimitrat: 'Venda fracionada a partir de 25 kg (1 saco) ou palete misto',
  },
  {
    criterion: 'Prazo de Despacho',
    factory: 'Programação de produção + fila de faturamento longo',
    quimitrat: 'Estoque à pronta entrega com expedição rápida para todo o Brasil',
  },
  {
    criterion: 'Atendimento & Escala',
    factory: 'Foco em grandes contratos e multinacionais',
    quimitrat: 'Atendimento direto para PMEs, integradores, poços e indústrias locais',
  },
  {
    criterion: 'Suporte na Especificação',
    factory: 'Catálogo rígido sem flexibilidade de pequenos volumes',
    quimitrat: 'Indicação técnica da granulometria certa sem desperdício de capital',
  },
  {
    criterion: 'Qualidade & Documentação',
    factory: 'FISPQ e Boletim por grandes lotes industriais',
    quimitrat: 'Procedência industrial certificada com Laudo e FISPQ em cada envio',
  },
];

export const MARKETS = [
  {
    id: 'agua',
    title: 'Água Potável & Poços',
    tag: 'Decloração & Orgânicos',
    description:
      'Remoção eficiente de cloro livre, gosto, odor, cor e subprodutos orgânicos em poços artesianos, ETA compactas, hotéis, condomínios e hospitais.',
    highlight: 'Coco 8x30 e 12x40 mesh • Grau Potável',
  },
  {
    id: 'efluentes',
    title: 'Efluentes Industriais & ETEs',
    tag: 'Enquadramento Legal',
    description:
      'Polimento final para redução de DQO, DBO, corantes e surfactantes antes do descarte ou reuso de água na planta.',
    highlight: 'Granulado Reativado & Pulverizado',
  },
  {
    id: 'alimentos',
    title: 'Alimentos & Bebidas',
    tag: 'Pureza Sensorial',
    description:
      'Clarificação e descoloração em microcervejarias, destilarias, água mineral, sucos, xaropes, óleos comestíveis e açúcar líquido.',
    highlight: 'Coco Alta Pureza & Madeira Química',
  },
  {
    id: 'ar-biogas',
    title: 'Purificação de Ar & Biogás',
    tag: 'Fase Gasosa',
    description:
      'Adsorção de H₂S, compostos orgânicos voláteis (VOCs), vapores de solventes e neutralização de odores em exaustão industrial.',
    highlight: 'Peletizado 3mm / 4mm • Baixa Perda de Carga',
  },
  {
    id: 'quimico',
    title: 'Processos Químicos & Têxtil',
    tag: 'Recuperação & Banho',
    description:
      'Purificação de banhos de galvanoplastia, solventes, glicerina, corantes residuais e matérias-primas químicas em batelada.',
    highlight: 'Madeira Pulverizada & Coco Especial',
  },
  {
    id: 'farma',
    title: 'Farmacêutica & Cosméticos',
    tag: 'Grau Crítico',
    description:
      'Água purificada (PW) para formulações, extratos botânicos e remoção de traços orgânicos indesejados em pequenos lotes laboratoriais.',
    highlight: 'Alto Índice de Iodo • Lotes Rastreados',
  },
];

export const SELECTOR_OPTIONS = {
  applications: [
    { id: 'agua', label: 'Água / Poço Artesiano', hint: 'Cloro, odor, gosto e orgânicos' },
    { id: 'descoloracao', label: 'Bebidas, Alimentos ou Químicos', hint: 'Descoloração e clarificação' },
    { id: 'gas', label: 'Ar, Odores ou Biogás', hint: 'VOCs, H₂S e exaustão' },
    { id: 'efluente', label: 'Efluente Industrial (ETE)', hint: 'Redução de DQO e reuso' },
  ],
  equipments: [
    { id: 'coluna', label: 'Filtro de Vaso / Coluna Fixa', hint: 'Leito percolador contínuo' },
    { id: 'batelada', label: 'Tanque Agitado / Dosagem Direta', hint: 'Mistura em pó + filtro prensa' },
    { id: 'exaustor', label: 'Lavador / Caixa de Exaustão', hint: 'Fluxo de ar ou biogás' },
    { id: 'multicamada', label: 'Leito Completo (Troca Total)', hint: 'Carvão + Areia + Antracito + Seixo' },
  ],
  volumes: [
    { id: 'pequeno', label: '25 kg a 150 kg', hint: '1 a 6 sacos (manutenção / piloto)' },
    { id: 'medio', label: '200 kg a 1.000 kg', hint: 'Sacos fracionados ou Big Bag' },
    { id: 'recorrente', label: 'Acima de 1 tonelada / mês', hint: 'Fornecimento programado PME' },
  ],
};

export function getRecommendation(applicationId, equipmentId, volumeId) {
  let line = PRODUCT_LINES[0];
  let mesh = '12x40 mesh (Coco Granulado)';
  let iodineNote = '950 – 1050 mg/g';
  let rationale =
    'Alta cinética de adsorção para retenção de cloro residual, odores e microcontaminantes com mínima perda de carga em vasos pressurizados.';

  if (applicationId === 'gas' || equipmentId === 'exaustor') {
    line = PRODUCT_LINES[2];
    mesh = 'Pellets Extrudados 4,0 mm';
    iodineNote = 'CTC ≥ 60% (Fase Gasosa)';
    rationale =
      'Geometria cilíndrica uniforme evita entupimento e garante baixa resistência ao fluxo de ar ou biogás, maximizando o tempo de campanha.';
  } else if (applicationId === 'descoloracao' || equipmentId === 'batelada') {
    line = PRODUCT_LINES[1];
    mesh = 'Pulverizado 200/325 mesh (Pó)';
    iodineNote = 'Mesoporosidade Elevada';
    rationale =
      'Partículas finas com alta área de mesoporos oferecem contato imediato em tanques agitados para descoloração e remoção de moléculas grandes.';
  } else if (applicationId === 'efluente' || equipmentId === 'multicamada') {
    line = PRODUCT_LINES[3];
    mesh = equipmentId === 'multicamada' ? 'Coco/Reativado 8x30 + Meios' : 'Reativado 8x30 mesh';
    iodineNote = '850 – 950 mg/g (Custo Otimizado)';
    rationale =
      equipmentId === 'multicamada'
        ? 'Permite compor toda a carga do filtro (carvão + antracito + areia + seixo) em um único pedido fracionado e econômico.'
        : 'Reduz expressivamente o custo por kg no polimento de efluentes mantendo eficiência na remoção de DQO e cor residual.';
  } else if (equipmentId === 'coluna') {
    line = PRODUCT_LINES[0];
    mesh = '8x30 ou 12x40 mesh (Coco Granulado)';
  }

  let packaging = 'Sacos valvulados de 25 kg (envio fracionado)';
  let logisticsBadge = 'Expedição Imediata';
  if (volumeId === 'medio') {
    packaging = 'Sacos de 25 kg paletizados ou 1–2 Big Bags';
    logisticsBadge = 'Pronta Entrega + Frete Fracionado';
  } else if (volumeId === 'recorrente') {
    packaging = 'Big Bags 500 kg ou Sacaria sob contrato mensal';
    logisticsBadge = 'Estoque Pulmão Dedicado';
  }

  return {
    lineId: line.id,
    lineName: line.name,
    category: line.category,
    mesh,
    iodineNote,
    packaging,
    logisticsBadge,
    rationale,
  };
}
