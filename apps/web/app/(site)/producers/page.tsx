import type { Metadata } from "next";

import { Providers } from "../../_components/Providers";
import { ProducersScreen } from "../../_components/site/producers/ProducersScreen";
import { getSellingTerms } from "../../_lib/api/listing";

// The minimums change with a deploy of the API, not of the site.
export const dynamic = "force-dynamic";

const title = "Venda ingressos com recebimento a cada venda · Access";
const description =
  "Página de vendas, pagamento por Pix, ingresso nominal e controle de entrada em uma só plataforma. Sem mensalidade.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description },
};

/** Para produtores (SPEC-016 16D). Without the API, the page opens without the two numbers. */
export default async function ProducersPage() {
  const terms = await getSellingTerms().catch(() => null);
  return (
    <Providers>
      <ProducersScreen terms={terms} />
    </Providers>
  );
}
