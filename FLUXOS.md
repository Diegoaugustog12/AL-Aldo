# Como cada coisa funciona

## Venda
```mermaid
flowchart TD
  A[Vender] --> B[Tocar nos produtos] --> C[Cobrar] --> D{Como paga?}
  D -->|Dinheiro / Pix| E[Venda anotada]
  D -->|Cartão| F[Maquininha ou celular] --> E
  D -->|Fiado| G[Cliente e prazo] --> E
  E --> H[Sai do estoque e entra no dinheiro]
```

## Encomenda
```mermaid
flowchart TD
  A[Pedido na rua ou no WhatsApp] --> B[Nova encomenda]
  B -->|WhatsApp| C[Colar mensagem] --> D[Conferir]
  B -->|Na mão| D
  D --> E[Salvar] --> F[Entreguei] --> G[Vira venda]
```

## Sítio para a loja
```mermaid
flowchart TD
  A[Leite, ovos, horta] --> B{Para onde vai?}
  B -->|Loja| C[Estoque]
  B -->|Casa ou cooperativa| D[Anotado fora do estoque]
  C --> E[Fiz queijo] --> F[Estoque de queijo] --> G[Venda]
```

## Custo e lucro
```mermaid
flowchart TD
  A[Gastos e fixos do sítio] --> D[Custo do litro e do ovo]
  D --> E[Custo do queijo]
  B[Insumos da receita] --> E
  C[Viagem: carro, dia, frete] --> E
  E --> F[Preço menos custo = lucro]
```

## Lembretes
```mermaid
flowchart TD
  A[Novo lembrete] --> B[Dia, hora, repetir, avisar antes] --> C[Aparece na lista]
  C --> D[Aviso no celular, mesmo fechado] --> E[Feito]
```

## Arquivar ou excluir
```mermaid
flowchart TD
  A[Segurar no cadastro] --> B{Vai voltar?}
  B -->|Talvez| C[Arquivar: guarda tudo] --> D[Voltar quando quiser]
  B -->|Não| E[Excluir: sai das listas]
```

## Funcionário
```mermaid
flowchart TD
  A[Administrador cadastra] --> B[Marca permissões] --> C[Manda o link] --> D[Pessoa cria a senha]
```
