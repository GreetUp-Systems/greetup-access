"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@access/ui/components/accordion";
import { Button } from "@access/ui/components/button";
import { Device } from "@access/ui/components/device";
import { cn } from "@access/ui/lib/utils";
import { Check } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";

import dashboardWide from "../../../_assets/producers/dashboard-wide.webp";
import coverDrift from "../../../_assets/producers/cover-primeira-fumaca.webp";
import coverPottery from "../../../_assets/producers/cover-primeira-tigela.webp";
import coverRace from "../../../_assets/producers/cover-corrida-das-garcas.webp";
import coverFestival from "../../../_assets/producers/cover-mare-de-lua.webp";
import coverComedy from "../../../_assets/producers/cover-ninguem-perguntou.webp";
import coverFood from "../../../_assets/producers/cover-fuoco-lento.webp";
import coverKids from "../../../_assets/producers/cover-o-vento-perdeu-o-chapeu.webp";
import coverRock from "../../../_assets/producers/cover-rua-sem-saida.webp";
import coverTheater from "../../../_assets/producers/cover-cadeira-18.webp";
import eventPage from "../../../_assets/producers/event-page.webp";
import type { SellingTerms } from "../../../_lib/api/listing";
import { siteLinks } from "../../../_lib/site/account";
import { costs, guarantees, questions, sections, story } from "../../../_lib/site/producers-page";
import { Identification } from "../../identification/Identification";
import { BrandArches } from "../BrandArches";
import { SiteFooter } from "../SiteFooter";
import { useSiteAccount } from "../useSiteAccount";
import { ProducersHeader } from "./ProducersHeader";
import { ProductStory } from "./ProductStory";
import { RevenueSimulation } from "./RevenueSimulation";
import { useOnScreen } from "./useOnScreen";

const covers = [
  coverPottery,
  coverRace,
  coverFestival,
  coverComedy,
  coverFood,
  coverKids,
  coverRock,
  coverTheater,
  coverDrift,
];

const columnClassName = "mx-auto w-full max-w-page-content px-4";
const titleClassName =
  "type-heading-h2 text-balance text-text-primary md:type-display-l scroll-mt-16";

/**
 * `/producers` (SPEC-016 16D; Figma 743:6889, 743:7229): what Access does for who sells, told with the product's
 * own screens. The way in is always at hand: in the opening, in the header or the phone's bar while
 * the page goes by, and at the end.
 */
export function ProducersScreen({ terms }: { terms: SellingTerms | null }) {
  const { account, signOut } = useSiteAccount();
  const [signingIn, setSigningIn] = useState(false);
  const openingRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const opening = useOnScreen(openingRef, "on");
  const end = useOnScreen(endRef, "ahead");
  const showsAction = opening === "behind" && end === "ahead";
  const sells =
    account.kind === "member" && account.profile !== "loading" && account.profile !== "buyer";
  const action = sells
    ? { href: siteLinks.dashboard.href, label: "Ir para o Painel" }
    : { href: siteLinks.sell.href, label: "Começar a vender" };

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip bg-bg-canvas">
      <ProducersHeader
        account={account}
        action={action}
        showsAction={showsAction}
        onSignIn={() => setSigningIn(true)}
        onSignOut={signOut}
      />
      <main className="flex-1">
        <section className={cn(columnClassName, "pt-8 md:pt-16")}>
          <div className="flex flex-col items-center gap-5 text-center">
            <h1 className="max-w-page-content type-heading-h1 text-balance text-text-primary md:type-display-xl">
              Venda ingressos e receba sem esperar o evento
            </h1>
            <p className="max-w-question type-body-l text-pretty text-text-secondary">
              Página de vendas, pagamento por Pix, ingresso nominal e controle de entrada em uma só
              plataforma. O valor de cada venda vai direto para a sua conta, sem retenção.
            </p>
            <div
              ref={openingRef}
              className="flex w-full flex-col gap-3 md:w-auto md:flex-row md:pt-1"
            >
              <Button variant="inverse" size="l" asChild>
                <Link href={action.href}>{action.label}</Link>
              </Button>
              <Button variant="secondary" size="l" asChild>
                <a href={`#${sections.how.id}`}>Conhecer a plataforma</a>
              </Button>
            </div>
            <p className="type-body-m text-text-tertiary">
              Sem mensalidade e sem custo para publicar
            </p>
          </div>
          <Stage />
        </section>

        <ProductStory />

        <section
          aria-labelledby="eventos-titulo"
          className="flex flex-col gap-8 pt-20 text-center md:gap-12 md:pt-24"
        >
          <div className={cn(columnClassName, "flex flex-col gap-3")}>
            <h2 id="eventos-titulo" className={titleClassName}>
              Para eventos de todos os portes
            </h2>
            <p className="type-body-l text-pretty text-text-secondary">
              Shows, festivais, teatro, esportes, cursos e gastronomia, de turmas pequenas a grandes
              públicos.
            </p>
          </div>
          <div aria-hidden className="strip gap-4">
            {covers.map(({ src, width, height }) => (
              <img
                key={src}
                src={src}
                width={width}
                height={height}
                alt=""
                loading="lazy"
                className="aspect-video h-auto w-search-field rounded-lg object-cover md:w-arch-2xl"
              />
            ))}
          </div>
        </section>

        <section
          id={sections.security.id}
          aria-labelledby="seguranca-titulo"
          className={cn(
            columnClassName,
            "flex scroll-mt-16 flex-col gap-8 pt-20 md:gap-12 md:pt-24",
          )}
        >
          <div className="flex flex-col gap-3 md:max-w-account-content">
            <h2 id="seguranca-titulo" className={titleClassName}>
              Segurança para o seu dinheiro e para o seu público
            </h2>
            <p className="type-body-l text-pretty text-text-secondary">
              Os controles que protegem a sua operação, da primeira venda ao último acesso.
            </p>
          </div>
          <dl className="grid md:grid-cols-2 md:gap-x-16">
            {guarantees.map(({ title, text }) => (
              <div
                key={title}
                className="flex flex-col gap-3 border-t border-border-subtle pt-6 pb-8"
              >
                <dt className="type-heading-h3 text-balance text-text-primary">{title}</dt>
                <dd className="max-w-content-column type-body-l text-pretty text-text-secondary">
                  {text}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section
          id={sections.costs.id}
          aria-labelledby="custos-titulo"
          className={cn(columnClassName, "room scroll-mt-16 pt-16 md:pt-24")}
        >
          <div className="grid items-center gap-8 beside:grid-cols-2 beside:gap-20">
            <div className="flex flex-col gap-4">
              <h2 id="custos-titulo" className={titleClassName}>
                Custos claros, sem mensalidade
              </h2>
              <p className="type-body-l text-pretty text-text-secondary">
                A taxa de serviço é paga pelo comprador, além do preço do ingresso, e não é
                descontada da sua receita.
              </p>
              <ul className="flex flex-col gap-3 pt-2">
                {costs.map((cost) => (
                  <li key={cost} className="flex gap-3 type-body-l text-text-primary">
                    <Check aria-hidden className="mt-0-5 size-icon-md shrink-0 text-icon-accent" />
                    {cost}
                  </li>
                ))}
              </ul>
            </div>
            <RevenueSimulation terms={terms} />
          </div>
        </section>

        <section
          id={sections.questions.id}
          aria-labelledby="perguntas-titulo"
          className={cn(
            columnClassName,
            "flex scroll-mt-16 flex-col gap-6 pt-20 md:flex-row md:gap-20 md:pt-24",
          )}
        >
          <h2 id="perguntas-titulo" className={cn(titleClassName, "md:flex-1")}>
            Perguntas frequentes
          </h2>
          <Accordion
            type="single"
            collapsible
            defaultValue="0"
            className="w-full md:max-w-question"
          >
            {questions(terms).map(({ question, answer }, index) => (
              <AccordionItem key={question} value={String(index)}>
                <AccordionTrigger>{question}</AccordionTrigger>
                <AccordionContent>{answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        <section
          aria-labelledby="final-titulo"
          className="end-light relative isolate mt-20 flex flex-col items-center overflow-clip px-4 pt-column-xl pb-16 text-center md:mt-24 md:pt-section-aside md:pb-24"
        >
          <BrandArches className="absolute bottom-0 left-1/2 -z-10 w-full -translate-x-1/2 md:h-full md:w-auto md:max-w-none" />
          <div ref={endRef} className="flex w-full flex-col items-center gap-5">
            <h2
              id="final-titulo"
              className="max-w-account-content type-heading-h1 text-balance text-text-primary md:type-display-xl"
            >
              Coloque seu próximo evento à venda
            </h2>
            <p className="type-body-l text-pretty text-text-secondary">
              O cadastro é gratuito, e você publica quando estiver pronto.
            </p>
            <Button variant="inverse" size="l" asChild className="w-full md:w-auto">
              <Link href={action.href}>{action.label}</Link>
            </Button>
          </div>
        </section>
      </main>
      <SiteFooter phone />
      <div
        className={cn(
          "fixed inset-x-4 bottom-4 z-20 transition duration-(--duration-entrada) ease-entrada motion-reduce:transition-none md:hidden",
          showsAction ? "translate-y-0" : "invisible translate-y-24",
        )}
      >
        <Button variant="inverse" size="l" asChild className="w-full shadow-elevation-2">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      </div>
      {signingIn ? (
        <Identification
          origin="login"
          onClose={() => setSigningIn(false)}
          onDone={() => setSigningIn(false)}
        />
      ) : null}
    </div>
  );
}

/** Figma: Palco (743:6888): the Painel rises with the scroll, and the event's page comes in front of it. */
function Stage() {
  const strokeId = useId();
  return (
    <div className="stage mt-10 h-dialog md:mt-16 md:h-auto md:pb-16">
      <svg aria-hidden viewBox="0 0 130 122" fill="none" strokeWidth="3" className="stage-arch">
        <defs>
          <linearGradient id={strokeId} x1="0" y1="0" x2="0" y2="1">
            <stop style={{ stopColor: "var(--palette-brand-lilas)" }} />
            <stop offset="0.35" style={{ stopColor: "var(--palette-brand-magenta)" }} />
            <stop
              offset="0.6"
              style={{ stopColor: "var(--palette-brand-magenta)" }}
              stopOpacity="0"
            />
          </linearGradient>
        </defs>
        <path d="M12 122V65a53 53 0 0 1 106 0v57" stroke={`url(#${strokeId})`} />
      </svg>
      <img
        src={dashboardWide.src}
        width={dashboardWide.width}
        height={dashboardWide.height}
        alt="Painel do produtor: R$ 21.840 em vendas e 182 ingressos em 30 dias"
        className="stage-rise mx-auto hidden h-auto w-11/12 rounded-lg shadow-elevation-2 md:block"
      />
      <Device className="stage-follow mx-auto w-search-field md:absolute md:right-0 md:bottom-4 md:w-column-xl">
        <img
          src={eventPage.src}
          width={eventPage.width}
          height={eventPage.height}
          alt={story[0]?.alt ?? ""}
        />
      </Device>
      <div
        aria-hidden
        className="stage-notice absolute bottom-10 left-0 flex items-center gap-3 rounded-xl border border-border-subtle bg-bg-surface py-3 pr-5 pl-3 text-left shadow-elevation-2 md:bottom-1/3"
      >
        <span className="flex size-10 items-center justify-center rounded-full bg-bg-success-subtle text-icon-success">
          <Check className="size-icon-md" />
        </span>
        <span className="flex flex-col">
          <span className="type-heading-h3 text-text-primary">R$ 240,00</span>
          <span className="type-body-s text-text-secondary">Venda confirmada</span>
        </span>
      </div>
    </div>
  );
}
