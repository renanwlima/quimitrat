# Pendências para confirmação — Quimitrat

Lista de informações que ainda não foram confirmadas pela empresa e estão marcadas como esboço (`src/content.js`):

## 1. Dados de contato e localização
- [x] **E-mail comercial** de atendimento e recebimento de orçamentos (`quimitrat@gmail.com`).
- [x] **WhatsApp / Telefone comercial** oficial (`(41) 99117-0888`).
- [x] **Cidade / Estado e abrangência**: Curitiba — PR, com entrega em todo o Brasil.
- [ ] **Endereço físico operacional ou de retirada** (confirmar se deve aparecer no rodapé).
- [ ] **Razão social / CNPJ** (se desejado no rodapé).

## 2. Embalagens e volumes comerciais
- [ ] **Confirmar se a empresa vende somente volumes menores ou também grandes volumes** (definir posicionamento comercial antes da publicação). Trechos do site que hoje afirmam ou sugerem venda apenas em volumes menores:
  - `index.html` (`meta[name="description"]`): `"Quimitrat — Carvão ativado em volumes menores para sua operação."`
  - `src/content.js` (`history.headline`): `"A Quimitrat nasceu para atender quem precisa de carvão ativado em volumes que os grandes fornecedores não priorizam."`
  - `src/content.js` (`history.body`): `"Atuamos na compra e revenda fracionada para operações de menor porte, aproximando quem usa carvão ativado no dia a dia de um atendimento direto e compatível com a sua demanda."`
  - `src/content.js` (`purpose.objective.text`): `"Levar carvão ativado a empresas menores, na quantidade que cada operação precisa."`
  - `src/content.js` (`purpose.vision.text`): `"Ser a primeira lembrança de quem compra carvão ativado em menor volume."`
  - `src/content.js` (`volume` e `quote.fields.volumePlaceholder`): seletor rápido de até `12` sacos (`25 kg` exemplo) e placeholder `"Ex.: 4 sacos (~100 kg — exemplo)"`, sugerindo pedidos menores/fracionados.
- [ ] **Peso real das embalagens/sacos** comercializados (atualmente `25 kg` está sinalizado apenas como exemplo interativo na seção de Volume).
- [ ] **Pedido mínimo** e faixas de volume atendidas (fracionamento padrão).
- [ ] Opções de **retirada ou frete** (entrega confirmada para todo o Brasil; definir modalidades e prazos).

## 3. Portfólio e especificações técnicas
- [ ] Confirmação das **linhas efetivamente em oferta**: Granulado, Pó e Pellet.
- [ ] **Matéria-prima / origem** e granulometrias (mesh/diâmetro) disponíveis, se houver fichas técnicas.
- [ ] **Aplicações prioritárias** atendidas na prática (Água, Alimentos e bebidas, Ar e gases, Processos químicos).
- [ ] Eventuais **laudos ou certificações** reais aplicáveis (nenhuma certificação foi incluída sem confirmação).

## 4. Textos institucionais
- [ ] Revisão final dos textos de **Nossa história**, **Objetivo**, **Visão** e **Valores**.
- [ ] Definição da **política de prazos** de resposta para orçamentos.

## 5. Imagens provisórias — bloqueio de publicação (ATENÇÃO)
- [ ] **OBRIGATÓRIO ANTES DE PUBLICAR**: as fotos da seção **Linhas** (`granulado-1600.jpg`, `po.webp`, `pellet.jpg`) e o **atlas de grãos do hero/transição** (`atlas-graos-v3.png`) em `public/provisorio/` **NÃO TÊM LICENÇA CONFIRMADA**.
- [ ] Substituir todas por **fotos próprias ou licenciadas**, ou **obter autorização formal de uso** antes de qualquer deploy ou publicação.
- [ ] Não remover `public/provisorio/` nem `referencias/` do `.gitignore` (já configurados para impedir publicação acidental).
