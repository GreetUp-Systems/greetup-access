import { Button } from "@access/ui/components/button";
import { Trend } from "@access/ui/components/trend";
import { ArrowRight, Wallet } from "lucide-react";
import Link from "next/link";

import ticketSample from "../../_assets/ticket-sample.webp";
import { siteLinks } from "../../_lib/site/account";
import { BrandArches } from "./BrandArches";

/**
 * Figma: Para produtores of the Início (325:568, 327:958), the way to the producers' page (16D) and to
 * the sign-up. The ticket is a picture of the product (S11), and the numbers beside it an example,
 * so neither is read aloud.
 */
export function ProducersBand() {
  return (
    <section
      aria-labelledby="produtores-titulo"
      className="relative isolate reveal flex flex-col overflow-clip rounded-xl border border-border-subtle bg-bg-surface md:flex-row md:items-center"
    >
      <BrandArches className="absolute -right-column-m bottom-0 -z-10 h-full w-auto max-w-none opacity-50 md:right-0 md:opacity-100" />

      <div className="flex min-w-0 flex-1 flex-col gap-5 p-6 md:gap-6 md:p-12">
        <div className="flex flex-col gap-3">
          <p className="type-label-s text-text-accent">Para quem produz eventos</p>
          <h2
            id="produtores-titulo"
            className="type-heading-h2 text-text-primary md:type-heading-h1"
          >
            Venda ingressos com o Access
          </h2>
          <p className="max-w-focus-column type-body-m text-text-secondary md:type-body-l">
            Monte o evento, venda por Pix e receba direto na sua conta. Quem compra recebe o
            ingresso com QR Code para a entrada.
          </p>
        </div>
        <div className="flex flex-col gap-3 md:flex-row">
          <Button variant="inverse" size="l" asChild>
            <Link href={siteLinks.sell.href}>
              Começar a vender
              <ArrowRight aria-hidden />
            </Link>
          </Button>
          <Button variant="secondary" size="l" asChild>
            <Link href={siteLinks.producers.href}>Conhecer a plataforma</Link>
          </Button>
        </div>
        <p className="type-body-s text-text-tertiary">
          Sem mensalidade. A taxa de serviço de cada venda é paga por quem compra.
        </p>
      </div>

      <div
        aria-hidden
        className="relative hidden h-segmented-control w-content-column shrink-0 md:block"
      >
        <img
          src={ticketSample.src}
          width={ticketSample.width}
          height={ticketSample.height}
          alt=""
          loading="lazy"
          draggable={false}
          className="absolute top-3 right-16 ticket-settle h-chart w-auto"
        />
        <div className="glass absolute bottom-6 left-4 flex flex-col gap-1 rounded-xl p-5">
          <span className="flex items-center gap-2 type-body-s text-text-secondary">
            <Wallet className="size-icon-sm" />
            Vendas da semana
          </span>
          <span className="flex items-center gap-3 type-heading-h2 text-text-primary">
            R$ 21.840
            <Trend direction="positive">18%</Trend>
          </span>
        </div>
      </div>
    </section>
  );
}
