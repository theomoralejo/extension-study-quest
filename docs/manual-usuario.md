# Manual do usuário — Study Quest Extension

## Entrar (a partir da 1.9.0)
1. Clique no ícone da Study Quest na barra do navegador. Sem login, o popup mostra só o card **Entrar**.
2. Digite o **e-mail e a senha da Master Table** (o mesmo login do app da Master Table) e aperte Enter ou clique em **Entrar**.
3. Pronto: o topo do popup mostra **Conectado como** e o seu nome. As respostas rápidas aparecem no popup e no painel dentro do Zoho (se o painel já estava aberto, ele carrega sozinho).
4. Para sair, clique em **Sair**, ao lado do seu nome.

O login vale por até 14 dias. Quando ele vence, o popup volta ao card **Entrar** com o aviso "Sua sessão expirou" e o painel do Zoho pede para entrar de novo.

| Mensagem | O que fazer |
|---|---|
| E-mail ou senha incorretos | Use o mesmo e-mail e senha da Master Table. Esqueceu a senha? Troque pela Master Table. |
| Sua conta da Master Table não tem acesso à extensão | Peça ao TI da Study Quest para liberar a extensão para você (Users & Roles → Feature flags). |
| Verificação em duas etapas | A extensão ainda não aceita esse tipo de login. Peça ao TI uma conta sem verificação em duas etapas. |
| Muitas tentativas | Espere um minuto e tente de novo. |
| Sem conexão | Confira a internet e tente de novo. |

A senha não fica guardada na extensão.

## Respostas rápidas com campos do registro (`#Campo`)
1. Clique no ícone da extensão e preencha **Título** e **Texto da Resposta**.
2. Para puxar um dado do Deal, digite `#` e o começo do campo (ex.: `#st`). A lista sugere os campos: setas para escolher, Enter ou Tab para completar, Esc para fechar.
3. Não sabe o nome? Com um registro aberto no Zoho, clique em **Inserir campo**, busque e clique no campo. Ele entra onde está o cursor e mostra o valor deste registro.
4. Ao inserir a resposta numa nota, cada `#Campo` vira o valor do registro aberto. Campo vazio no Deal some do texto. Hashtag que não é campo (ex.: `#StudyQuest`) fica como está.
5. Se o Zoho não liberar os dados (sessão expirada, sem permissão), a resposta entra como está e aparece um aviso vermelho dizendo o motivo.

## Copiar uma resposta
Em **Minhas Respostas**, o botão **Copiar** (ao lado de Editar e Excluir) copia o título e o texto (o título na primeira linha, uma linha em branco, depois o texto), já com os `#Campo` trocados pelos dados do Deal aberto na aba. O botão mostra "Copiado" por 1,5 s. Sem Deal aberto, copia como está e o popup avisa.

Com um Deal aberto na aba, a lista **Minhas Respostas** (popup) e o painel de respostas dentro do Zoho já mostram cada resposta com os dados dele (o que aparece é o que o Copiar leva). O modelo com os `#Campo` aparece ao clicar em Editar.

Se o popup pedir para recarregar a página do Zoho, aperte F5 na aba do Zoho: isso acontece logo depois de atualizar a extensão.

## Quem criou a resposta
A partir da 1.9.0, quem assina a resposta é o servidor, com o seu nome da Master Table (o do login da extensão). A extensão não lê mais o nome na tela do Zoho. Respostas antigas continuam com o nome que tinham.

## Notas: menções e portal do cliente
- Quem foi mencionado com `@` aparece com o nome em **negrito azul**. O nome não é link.
- Nota compartilhada com o cliente mostra o selo verde **Visível no portal do cliente** ao lado do autor, sempre (também durante Editar e Excluir).

## Mover os painéis
- Arraste o painel de **Notas** ou o de **respostas rápidas** pelo cabeçalho. A posição fica salva.
- Duplo clique no cabeçalho volta o painel ao lugar padrão.
- No cabeçalho do painel de **Notas**, as setas **←** e **→** encostam o painel direto na borda esquerda ou direita, de cima a baixo. Encostado à direita aparece só a **←**; à esquerda, só a **→**; solto, as duas.
- Para mudar o tamanho do painel de **Notas**, arraste o canto de baixo (largura e altura juntas). Encostado à direita, o canto fica à esquerda; encostado à esquerda, à direita; solto, os dois. O tamanho fica salvo.
- Recolhido, a aba **Notas** fica na borda direita; arraste-a para cima ou para baixo.
- O painel continua aberto (ou recolhido) como você deixou, e o rascunho volta, mesmo trocando de página ou recarregando.

## Colar texto grande numa nota
A extensão não mexe no texto que está sendo escrito ou colado numa nota do Zoho. Até a 1.7.4 ela punha ícones dentro do texto colado e a tela travava com textos longos.

## Depois de atualizar a extensão
Com o Zoho aberto durante a atualização, a extensão some da aba e aparece o aviso "Study Quest foi atualizada: recarregue a página (F5) para voltar a usar". Aperte F5 na aba do Zoho. Até a 1.7.5 isso gerava erros "Extension context invalidated" em chrome://extensions → Erros; eles não afetavam o uso e podem ser apagados.

## Desempenho
A partir da 1.7.0 a extensão só trabalha no que mudou na tela e para quando a aba do Zoho está em segundo plano.

## Notas: cabeçalho do Deal (1.8.0)
Em um Deal, o painel de **Notas** mostra no topo:
- Na linha do título: **DSA** (verde = No, vermelho = Yes), **Speaking**, **Qnt. Deals** (Deals do mesmo contato) e **All Conditions Met** com os dias (Days of Unco.). Com o painel estreito, alguns rótulos viram só ícone e número; passe o mouse para ver o texto completo.
- Uma grade com Deal owner, Submitted by, Stage (com os dias na etapa), Student rep, Student consultant e Assessment tracker (com os dias). Dias em verde até 6, âmbar de 7 a 14, vermelho acima de 14. Campo vazio aparece como "-".
- A caixa amarela **Important notes**: **hide**/**show** (ou clique no título) fecha e abre, e o painel lembra a escolha. **Edit** abre o texto para editar; **Save** grava no Deal, **Cancel** desfaz. Sem nota importante, aparece **+ Add important note**.
- O botão ↻ e a troca de Deal atualizam tudo. Se o Zoho não liberar esses dados, aparece um aviso curto e as notas continuam funcionando.

## Portal do Cliente do Zoho (a partir da 1.10.0)
A extensão também funciona no **Portal do Cliente** (`*.zcrmportals.*`, como `studyquestuk.zcrmportals.com`):
- **Respostas rápidas (`#Campo`)** funcionam no editor de notas do portal e no botão **Copiar** / **Inserir campo** do popup (mesmo quando o perfil do portal restringe metadados de campos, a extensão usa os campos disponíveis do registro/tela).
- **Painel de Notas** e **cabeçalho do Deal** abrem normalmente; a caixa "Compartilhar com o cliente" fica oculta no portal (onde toda nota já pertence ao portal), e botões de edição só aparecem quando o perfil permite editar.
- **Botão de copiar campo** e **botão de WhatsApp** funcionam nos campos do Deal/Lead do portal.
- **Histórico de campo (relógio)** fica desativado no portal porque o Zoho não expõe a aba Timeline para usuários do Client Portal.
