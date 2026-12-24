import { Button } from "@access/ui/components/button";
import { Trend } from "@access/ui/components/trend";
import { ArrowRight, Wallet } from "lucide-react";
import Link from "next/link";
import { useId } from "react";

import ticketSample from "../../_assets/ticket-sample.webp";
import { siteLinks } from "../../_lib/site/account";

// The brand's arches, one inside the other, drawn by the scroll (showcase.css).
const arches = [
  { path: "M40 520V300a270 270 0 0 1 540 0v220", className: "arch-draw" },
  { path: "M120 520V306a190 190 0 0 1 380 0v214", className: "arch-draw opacity-60" },
  { path: "M200 520V312a110 110 0 0 1 220 0v208", className: "arch-draw opacity-30" },
];

/**
 * Figma: Para produtores of the Início (325:568, 327:958). "Como funciona" comes with its page
 * (SPEC-016 S32). The ticket is a picture of the product (S11), and the numbers beside it an example,
 * so neither is read aloud.
 */
export function ProducersBand() {
  const strokeId = useId();
  return (
    <section
      aria-labelledby="produtores-titulo"
      className="relative isolate reveal flex flex-col overflow-clip rounded-xl border border-border-subtle bg-bg-surface md:flex-row md:items-center"
    >
      <svg
        aria-hidden
        viewBox="0 0 620 520"
        fill="none"
        stroke={`url(#${strokeId})`}
        strokeWidth="2"
        className="absolute -right-column-m bottom-0 -z-10 h-full w-auto max-w-none opacity-50 md:right-0 md:opacity-100"
      >
        <defs>
          <linearGradient id={strokeId} x1="0" y1="0" x2="0" y2="1">
            <stop style={{ stopColor: "var(--palette-brand-lilas)" }} />
            <stop offset="0.5" style={{ stopColor: "var(--palette-brand-magenta)" }} />
            <stop offset="1" style={{ stopColor: "var(--palette-brand-ameixa)" }} stopOpacity="0" />
          </linearGradient>
        </defs>
        {arches.map(({ path, className }) => (
          <path key={path} d={path} pathLength={1} className={className} />
        ))}
      </svg>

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
        <Button variant="inverse" size="l" className="w-full md:w-fit" asChild>
          <Link href={siteLinks.sell.href}>
            Começar a vender
            <ArrowRight aria-hidden />
          </Link>
        </Button>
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
