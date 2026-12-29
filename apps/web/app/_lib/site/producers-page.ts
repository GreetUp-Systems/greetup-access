import type { SellingTerms } from "../api/listing";
import { formatShortPrice } from "../format";

// The words of Para produtores (SPEC-016 §6, 16D), approved with its design. They only say what the Access
// already does (S37); the numbers come from the API (S40).

export const sections = {
  how: { id: "como-funciona", label: "Como funciona" },
  security: { id: "seguranca", label: "Segurança" },
  costs: { id: "custos", label: "Custos" },
  questions: { id: "perguntas", label: "Perguntas frequentes" },
} as const;

/** The story of a ticket: one screen of the product for each moment. */
export type StoryScreen = "eventPage" | "dashboard" | "ticket" | "scanner" | "balance";

export const story: ReadonlyArray<{
  screen: StoryScreen;
  /** What the picture shows. */
  alt: string;
  title: string;
  text: string;
}> = [
  {
    screen: "eventPage",
    alt: "Página de vendas do evento Depois das Dez, com o botão Comprar ingresso",
    title: "Página de vendas pronta para divulgar",
    text: "Cadastre data, local, tipos de ingresso, preços e política de reembolso. Revise antes de publicar e divulgue um único link.",
  },
  {
    screen: "dashboard",
    alt: "Painel do produtor, com a receita e os ingressos vendidos em 30 dias",
    title: "Pagamento por Pix, vendas sob controle",
    text: "O pagamento é confirmado em instantes. No Painel, você acompanha a receita, os ingressos vendidos e a evolução diária das vendas.",
  },
  {
    screen: "ticket",
    alt: "Ingresso em nome de Marina Alves, com o QR Code",
    title: "Ingresso nominal, emitido na hora",
    text: "Cada ingresso traz o nome do titular e um QR Code exclusivo. Se o titular muda, o código anterior perde a validade.",
  },
  {
    screen: "scanner",
    alt: "Leitor de ingressos com a confirmação Entrada liberada",
    title: "Controle de entrada pelo celular",
    text: "Valide os ingressos com a câmera do celular, sem alugar equipamento. A tela confirma o titular e quantas pessoas já entraram.",
  },
  {
    screen: "balance",
    alt: "Saldo disponível no Recebimento e o botão Sacar por Pix",
    title: "Saque por Pix quando precisar",
    text: "O saldo fica disponível a cada venda. Você confere a tarifa e o valor exato antes de confirmar, e acompanha até a conclusão.",
  },
];

export const guarantees: ReadonlyArray<{ title: string; text: string }> = [
  {
    title: "O Access não movimenta o seu dinheiro",
    text: "O valor das vendas vai do comprador para a sua conta de recebimento, com processamento da BlindPay. Não há repasse a aguardar nem saldo retido pela plataforma.",
  },
  {
    title: "Saque somente para o titular",
    text: "O Pix é enviado apenas para a chave CPF do titular verificado. O destino não pode ser alterado, nem por quem tenha acesso à sua conta.",
  },
  {
    title: "Produtores com identidade verificada",
    text: "Todo produtor passa por verificação de documentos antes da primeira venda. O comprador sabe de quem está comprando.",
  },
  {
    title: "Um ingresso, uma entrada",
    text: "Cada QR Code é exclusivo e aceito uma única vez. Uma cópia apresentada depois é recusada na leitura, com o horário da primeira entrada.",
  },
];

export const costs: readonly string[] = [
  "Cadastro e publicação de eventos sem custo",
  "Valor creditado assim que o Pix é confirmado",
  "Tarifa do saque informada antes da confirmação",
];

/** The questions, with the numbers of the moment; without them, what depends on a number leaves. */
export function questions(
  terms: SellingTerms | null,
): ReadonlyArray<{ question: string; answer: string }> {
  const minimumWithdrawal =
    terms === null ? "" : ` O saque mínimo é de US$ ${terms.withdrawalMinDollarCents / 100}.`;
  return [
    {
      question: "Quanto custa usar o Access?",
      answer:
        "Não há mensalidade nem custo para publicar. A taxa de serviço é paga pelo comprador em cada compra. No saque, é cobrada a tarifa da BlindPay, informada antes da sua confirmação.",
    },
    {
      question: "Quando recebo o valor das vendas?",
      answer:
        "A cada venda. Assim que o Pix é confirmado, o valor é creditado na sua conta de recebimento, sem esperar a data do evento.",
    },
    {
      question: "Como faço o saque?",
      answer: `Pelo próprio Access, por Pix, para a chave CPF do titular.${minimumWithdrawal} O valor costuma chegar à conta bancária em minutos.`,
    },
    {
      question: "Em que moeda o saldo é mantido?",
      answer:
        "Em dólar digital, uma moeda lastreada em dólar. O Access mostra o equivalente em reais pela cotação do momento, que pode subir ou cair até o saque. O valor em reais é definido quando você confirma o saque.",
    },
    {
      question: "Quem processa os pagamentos?",
      answer:
        "A BlindPay. Ela processa o Pix das vendas e dos saques e faz a verificação de identidade dos produtores.",
    },
    {
      question: "Quais documentos são necessários?",
      answer:
        "Documento de identidade, selfie e comprovante de endereço. A verificação costuma levar poucos minutos e pode levar até 1 dia útil.",
    },
    {
      question: "Posso vender como empresa?",
      answer:
        "Por enquanto, o cadastro é feito como pessoa física, com limite de recebimento de US$ 10 mil por mês. O cadastro de empresa ainda não está disponível.",
    },
    {
      question: "O que é preciso para controlar a entrada?",
      answer:
        "Um celular com câmera e conexão com a internet. Se a leitura não for possível, a entrada pode ser liberada pelo código do ingresso.",
    },
    ...(terms === null
      ? []
      : [
          {
            question: "Existe valor mínimo por ingresso?",
            answer: `Sim. Atualmente, cada ingresso deve custar a partir de ${formatShortPrice(terms.ticketMinPriceCents)}.`,
          },
        ]),
  ];
}

/** The range of the simulation, in whole reais and tickets; the price starts at the minimum. */
export function simulationRange(terms: SellingTerms | null) {
  const minimum = Math.ceil((terms?.ticketMinPriceCents ?? 6_000) / 1_000) * 10;
  return {
    price: { min: minimum, max: Math.max(600, minimum * 2), step: 10, initial: minimum * 2 },
    tickets: { min: 10, max: 1_000, step: 10, initial: 200 },
  };
}

/** Under the revenue: how the balance is kept or, over it, the month's limit for a person (S37). */
export function revenueNote(revenueCents: number, terms: SellingTerms | null): string {
  const limit = terms?.monthlyLimitCents ?? null;
  if (limit === null || revenueCents <= limit) {
    return "O saldo é mantido em dólar digital. O equivalente em reais acompanha a cotação até o saque.";
  }
  return `Acima do limite mensal de recebimento para pessoa física: US$ 10 mil, hoje cerca de R$ ${Math.floor(limit / 100_000)} mil.`;
}
