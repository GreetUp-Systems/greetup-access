import type {
  AnnualRevenue,
  FundsSource,
  MonthlyVolume,
  Occupation,
  ProofOfAddressType,
  WealthSource,
} from "../api/onboarding";

// The lists of Seus dados and Documentos (SPEC-015 §6, "Listas da 15E"): what BlindPay asks of a
// Brazilian, with the text on the screen and the value sent. The API takes these values only.

export interface Option<T extends string> {
  value: T;
  label: string;
}

export const occupationOptions: ReadonlyArray<Option<Occupation>> = [
  { value: "Employee", label: "Emprego em empresa" },
  { value: "Public servant", label: "Serviço público" },
  { value: "Business owner or self-employed", label: "Negócio próprio ou autônomo" },
  { value: "Student", label: "Estudante" },
  { value: "Retired", label: "Aposentadoria" },
  { value: "Unemployed", label: "Sem trabalho no momento" },
];

export const annualRevenueOptions: ReadonlyArray<Option<AnnualRevenue>> = [
  { value: "0_99999", label: "Até US$ 100 mil" },
  { value: "100000_999999", label: "De US$ 100 mil a US$ 1 milhão" },
  { value: "1000000_9999999", label: "De US$ 1 milhão a US$ 10 milhões" },
  { value: "10000000_49999999", label: "De US$ 10 milhões a US$ 50 milhões" },
  { value: "50000000_249999999", label: "De US$ 50 milhões a US$ 250 milhões" },
  { value: "250000000_plus", label: "Mais de US$ 250 milhões" },
];

/** Up to BlindPay's limit for a Brazilian on KYC Standard (R15). */
export const monthlyVolumeOptions: ReadonlyArray<Option<MonthlyVolume>> = [
  { value: "under_1k", label: "Até US$ 1 mil" },
  { value: "1k_5k", label: "De US$ 1 mil a US$ 5 mil" },
  { value: "5k_10k", label: "De US$ 5 mil a US$ 10 mil" },
];

export const fundsSourceOptions: ReadonlyArray<Option<FundsSource>> = [
  { value: "business_income", label: "Renda do meu negócio" },
  { value: "salary", label: "Salário" },
  { value: "investment_proceeds", label: "Rendimento de investimentos" },
  { value: "esops", label: "Venda de ações ou títulos" },
  { value: "sale_of_assets_real_estate", label: "Venda de bens ou imóveis" },
  { value: "savings", label: "Poupança" },
  { value: "pension_retirement", label: "Aposentadoria ou pensão" },
  { value: "government_benefits", label: "Benefício do governo" },
  { value: "inheritance", label: "Herança" },
  { value: "gifts", label: "Doação" },
  { value: "investment_loans", label: "Empréstimo para investir" },
];

export const wealthSourceOptions: ReadonlyArray<Option<WealthSource>> = [
  { value: "salary_or_wages", label: "Salário" },
  { value: "business_dividends_or_profits", label: "Lucros de empresa" },
  { value: "pro_labore", label: "Pró-labore" },
  { value: "investments", label: "Investimentos" },
  { value: "asset_sales", label: "Venda de bens" },
  { value: "savings", label: "Poupança" },
  { value: "inheritance", label: "Herança" },
  { value: "affiliate_or_royalty_income", label: "Comissões ou direitos autorais" },
];

export const proofOfAddressOptions: ReadonlyArray<Option<ProofOfAddressType>> = [
  { value: "UTILITY_BILL", label: "Conta de luz, água ou internet" },
  { value: "BANK_STATEMENT", label: "Extrato bancário" },
  { value: "RENTAL_AGREEMENT", label: "Contrato de aluguel" },
  { value: "TAX_DOCUMENT", label: "Documento de imposto" },
  { value: "GOVERNMENT_CORRESPONDENCE", label: "Correspondência do governo" },
];
