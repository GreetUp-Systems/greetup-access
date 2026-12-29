"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@access/ui/components/accordion";
import { ActionBar } from "@access/ui/components/action-bar";
import { Alert, AlertDescription, AlertTitle } from "@access/ui/components/alert";
import { ArchLoader } from "@access/ui/components/arch-loader";
import coverArt from "@access/ui/assets/cover-desktop.svg";
import { Avatar, AvatarFallback } from "@access/ui/components/avatar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@access/ui/components/breadcrumb";
import { Button, type ButtonProps } from "@access/ui/components/button";
import {
  Category,
  CategoryCount,
  CategoryIcon,
  CategoryLabel,
} from "@access/ui/components/category";
import { ChoiceRow, ChoiceRowItem } from "@access/ui/components/choice-row";
import { Calendar as MonthCalendar } from "@access/ui/components/calendar";
import { AnswerOption, LevelBars } from "@access/ui/components/answer-option";
import { CategoryOption } from "@access/ui/components/category-option";
import { Device, DeviceArch } from "@access/ui/components/device";
import { DocumentField, type DocumentFieldState } from "@access/ui/components/document-field";
import { CoverField, type CoverFieldState } from "@access/ui/components/cover-field";
import { CoverPlaces } from "@access/ui/components/cover-places";
import { EventPart } from "@access/ui/components/event-part";
import { EventPreview } from "@access/ui/components/event-preview";
import { FilterChip } from "@access/ui/components/filter-chip";
import { Option, OptionList } from "@access/ui/components/option";
import { ParticipantRow } from "@access/ui/components/participant";
import { PosterDeck, PosterDeckDots, usePosterDeck } from "@access/ui/components/poster-deck";
import { ShowcaseCard } from "@access/ui/components/showcase-card";
import { Slider } from "@access/ui/components/slider";
import { Textarea } from "@access/ui/components/textarea";
import {
  Carousel,
  CarouselContent,
  CarouselDots,
  CarouselItem,
} from "@access/ui/components/carousel";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@access/ui/components/dropdown-menu";
import { Field, FieldDescription, FieldError, FieldLabel } from "@access/ui/components/field";
import {
  CalendarFill,
  HouseFill,
  LayoutGridFill,
  TicketFill,
  UserFill,
  WalletFill,
  PixFill,
} from "@access/ui/components/fill-icons";
import { HolderRow, HolderTicket } from "@access/ui/components/holder-ticket";
import { Input, type InputProps } from "@access/ui/components/input";
import { NumberStepper } from "@access/ui/components/number-stepper";
import { PublishArch } from "@access/ui/components/publish-arch";
import { RegistrationCard } from "@access/ui/components/registration-card";
import { StepArch } from "@access/ui/components/step-arch";
import { StepSegments } from "@access/ui/components/step-segments";
import {
  AddTicketType,
  SeatsBar,
  TicketTypeButton,
  TicketTypePreview,
} from "@access/ui/components/ticket-type";
import { TimeStrip } from "@access/ui/components/time-strip";
import { TitleField, TitleInput } from "@access/ui/components/title-field";
import { NativeSelect, NativeSelectOption } from "@access/ui/components/native-select";
import { Pix, type PixState } from "@access/ui/components/pix";
import { Progress } from "@access/ui/components/progress";
import { QrPlate } from "@access/ui/components/qr-plate";
import { ReservationTime } from "@access/ui/components/reservation-time";
import { SegmentedControl, SegmentedControlItem } from "@access/ui/components/segmented-control";
import {
  Sidebar,
  SidebarAccountButton,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@access/ui/components/sidebar";
import { Step, Steps, type StepState } from "@access/ui/components/step";
import { FixedOption, SwitchOption } from "@access/ui/components/switch";
import { TabBar, TabBarItem } from "@access/ui/components/tab-bar";
import { Tabs, TabsList, TabsTrigger } from "@access/ui/components/tabs";
import { Ticket as TicketCard, type TicketState } from "@access/ui/components/ticket";
import { TicketPass } from "@access/ui/components/ticket-pass";
import { TicketPile, TicketStrip } from "@access/ui/components/ticket-strip";
import { TooltipProvider } from "@access/ui/components/tooltip";
import { Trend } from "@access/ui/components/trend";
import {
  BalanceCard,
  BigAmount,
  PixDestination,
  WithdrawalAmount,
  WithdrawalRow,
  WithdrawalSummary,
  WithdrawalSummaryRow,
} from "@access/ui/components/withdrawal";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@access/ui/components/item";
import { Logo } from "@access/ui/components/logo";
import { Status, type StatusState } from "@access/ui/components/status";
import { TopBar } from "@access/ui/components/top-bar";
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Ellipsis,
  House,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
  Music,
  Share2,
  Ticket,
  User,
  Wallet,
} from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useState } from "react";

import { CheckoutHeaderView } from "../../../_components/checkout/CheckoutHeader";
import { IdentificationView } from "../../../_components/identification/IdentificationView";
import { SiteAccountMenuContent } from "../../../_components/site/SiteAccountMenu";
import { SiteFooter } from "../../../_components/site/SiteFooter";
import { SiteHeader } from "../../../_components/site/SiteHeader";
import { brazilianUfs } from "../../../_lib/producer/cep";
import { onboardingFileAccept } from "../../../_lib/producer/onboarding-files";

// Hover, focus and pressed are CSS states; the catalog forces them with data-preview-state.
type Preview = "hover" | "pressed" | "focus";
const preview = (state: string): Preview | undefined =>
  state === "hover" || state === "pressed" || state === "focus" ? state : undefined;
const noop = (): void => undefined;

// Widths of the Figma component pages' frames, only to lay the catalog out like Figma: a field
// column (320), a phone (360), the toast and the segmented control (328, "Largura 328" in their
// descriptions).
const frame = {
  field: { width: 320 },
  phone: { width: 360 },
  toast: { width: 328 },
  segmentedControl: { width: 328 },
  // The sidebar items (216, inside the 240 sidebar) and room for the open account menu.
  navItem: { width: 216 },
  // Ingresso (56:409): its variants are 340 wide.
  ticket: { width: 340 },
  // Envio de arquivo (253:371): its variants are 480 wide; 286 in the phone screens of Documentos
  // (547:11064).
  optionList: { width: 286 },
  coverField: { width: 640 },
  // Ingresso com canhoto (660:652) on the phone.
  card: { width: 328 },
  menu: { height: 300 },
} as const;

type Variant = NonNullable<ButtonProps["variant"]>;

const buttonSets: Array<{ variant: Variant; figma: string }> = [
  { variant: "primary", figma: "Botão/Primário" },
  { variant: "secondary", figma: "Botão/Secundário" },
  { variant: "ghost", figma: "Botão/Fantasma" },
  { variant: "destructive", figma: "Botão/Destrutivo" },
  { variant: "inverse", figma: "Botão/Inverso" },
];
const buttonStates = ["default", "hover", "pressed", "focus", "loading", "disabled"] as const;

const iconSets: Array<{ variant: Variant; figma: string }> = [
  { variant: "primary", figma: "Botão de ícone/Primário" },
  { variant: "secondary", figma: "Botão de ícone/Secundário" },
  { variant: "ghost", figma: "Botão de ícone/Fantasma" },
];
// Figma: rows are the sizes, columns the states (Padrão, Hover, Foco, Desabilitado, Carregando, Pressionado).
const iconStates = ["default", "hover", "focus", "disabled", "loading", "pressed"] as const;
const glassStates = ["default", "pressed", "focus", "disabled"] as const;

// Figma: columns are the sizes, rows the states (Padrão, Preenchido, Hover, Foco, Erro, Desabilitado).
const fieldStates = ["default", "filled", "hover", "focus", "error", "disabled"] as const;
const fieldSizes: Array<NonNullable<InputProps["size"]>> = ["s", "m", "l"];

const itemStates = ["default", "hover", "focus", "selected", "disabled"] as const;

// Figma: Envio de arquivo (253:371), Vazio · Enviando · Enviado · Erro, with the component's texts.
const documentFieldStates: DocumentFieldState[] = ["empty", "uploading", "sent", "error"];

const registrationCards = [
  {
    title: "Seu cadastro",
    name: null,
    photoUrl: null,
    rows: ["CPF", "Nascimento", "Celular", "Cidade", "Ocupação"].map((label) => ({
      label,
      value: null,
    })),
    files: ["Frente", "Verso", "Selfie", "Endereço"].map((label) => ({
      label,
      sent: false,
      previewUrl: null,
    })),
  },
  {
    title: "Seu cadastro",
    name: "Marina Alves Teixeira",
    photoUrl: null,
    rows: [
      { label: "CPF", value: "•••.456.789-••" },
      { label: "Nascimento", value: "14/08/1991" },
      { label: "Celular", value: "(11) 98765-4321" },
      { label: "Cidade", value: "São Paulo, SP" },
      { label: "Ocupação", value: null },
    ],
    files: [
      { label: "Frente", sent: true, previewUrl: null },
      { label: "Verso", sent: false, previewUrl: null },
      { label: "Selfie", sent: false, previewUrl: null },
      { label: "Endereço", sent: false, previewUrl: null },
    ],
  },
];

const coverFieldStates: CoverFieldState[] = ["empty", "uploading", "sent", "error"];

// Figma: Status (46:85), in the order of its page: ticket, payment, event and producer states.
const statuses: StatusState[] = [
  "valid",
  "used",
  "transferred",
  "cancelled",
  "awaiting",
  "paid",
  "expired",
  "failed",
  "draft",
  "published",
  "in_review",
  "approved",
  "pending",
  "rejected",
];

const tones = [
  { tone: "success", title: "Código copiado", message: "Cole no app do seu banco para pagar." },
  { tone: "neutral", title: "Pedido reservado", message: "Seu pedido continua reservado." },
  { tone: "accent", title: "Código enviado", message: "Confira seu e-mail." },
  {
    tone: "danger",
    title: "Não deu para continuar",
    message: "Confira a internet e tente de novo.",
  },
  { tone: "warning", title: "O total mudou", message: "Confira o novo total antes de pagar." },
] as const;

// Figma: Ingresso (56:409), Válido · Emitindo · Cancelado. Cancelado gets a code and a QR token to
// show that the QR stays hidden (SPEC-014 M3).
const ticketStates: Array<{ state: TicketState; code: string | null; qrValue?: string }> = [
  { state: "valid", code: "AX-0042", qrValue: "access:ticket:AX-0042" },
  { state: "issuing", code: null },
  { state: "cancelled", code: "AX-0042", qrValue: "access:ticket:AX-0042" },
];

// Figma: Pix (61:678), Gerando · Aguardando · Copiado · Pago · Falhou.
const pixStates: PixState[] = ["generating", "awaiting", "copied", "received", "failed"];

const navStates = ["default", "hover", "focus", "selected"] as const;

// Figma: Controle segmentado (154:520), Selecionada = 1 · 2; then the states it borrows from Aba de
// seção and Barra de abas: hover and pressed on Anteriores, focus on the selected Próximos.
const segmentedPreviews = [
  { selected: "upcoming", state: "default" },
  { selected: "past", state: "default" },
  { selected: "upcoming", state: "hover" },
  { selected: "upcoming", state: "pressed" },
  { selected: "upcoming", state: "focus" },
] as const;
// Figma: Arco das etapas, by its last step.
const withdrawalStates = ["paid", "sending", "in_review", "returned", "unfinished"] as const;

const stepArches: StepState[][] = [
  ["done", "current", "pending", "pending", "pending"],
  ["done", "done", "done", "done", "in_progress"],
  ["done", "done", "done", "done", "attention"],
  ["done", "done", "done", "done", "error"],
  ["done", "done", "done", "done", "done"],
];

const stepStates: Array<{ state: StepState; action?: string }> = [
  { state: "done" },
  { state: "current", action: "Continuar" },
  { state: "in_progress" },
  { state: "pending" },
  { state: "attention" },
  { state: "error", action: "Tentar de novo" },
];

// The sidebar and the tab bar are fixed to the viewport; a transformed box becomes their
// containing block, so each one is drawn in place at Figma's frame size.
const fixedFrame = (width: number, height: number): CSSProperties => ({
  width,
  height,
  transform: "translateZ(0)",
});

function ProducerNav({ collapsed }: { collapsed: boolean }) {
  return (
    <SidebarProvider defaultOpen={!collapsed} className="min-h-0">
      <Sidebar>
        <SidebarHeader>
          <div className="flex h-control-sm items-center pl-2 group-data-[collapsible=icon]:pl-0">
            {collapsed ? <Logo format="symbol" height={24} /> : <Logo height={24} />}
          </div>
          <SidebarTrigger />
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton isActive tooltip="Painel">
                <LayoutGridFill />
                <span>Painel</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Eventos">
                <Calendar />
                <span>Eventos</span>
                <SidebarMenuBadge>3</SidebarMenuBadge>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Recebimento">
                <Wallet />
                <span>Recebimento</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarContent>
        <SidebarFooter>
          <SidebarAccountButton initials="CF" name="Casa Fluida" email="voce@email.com" />
        </SidebarFooter>
      </Sidebar>
    </SidebarProvider>
  );
}

const deckPosters = ["Festival de Inverno", "Samba no Pé", "Noite de Jazz"].map((name) => ({
  id: name,
  src: coverArt.src,
  alt: name,
}));

function DeckExample() {
  const deck = usePosterDeck(deckPosters.length);
  return (
    <div className="flex w-feature-art flex-col gap-4 pr-16">
      <PosterDeck deck={deck} posters={deckPosters} aria-label="Cartazes" onOpen={noop} />
      <PosterDeckDots deck={deck} labels={deckPosters.map(({ alt }) => alt)} />
    </div>
  );
}

function ChoiceExample() {
  const [value, setValue] = useState("Qualquer data");
  return (
    <ChoiceRow aria-label="Data" value={value} onValueChange={setValue}>
      {["Qualquer data", "Hoje", "Amanhã", "Este fim de semana"].map((label) => (
        <ChoiceRowItem key={label} value={label}>
          {label}
        </ChoiceRowItem>
      ))}
    </ChoiceRow>
  );
}

const eventExample = {
  name: "Festival de Inverno",
  when: "Seg, 4 jan · 21:00",
  place: "Casa Fluida · São Paulo, SP",
  price: { label: "A partir de", value: "R$ 120" },
};
const emptyEvent = { name: null, when: null, place: null, price: null };
const catalogTimes = ["19:30", "20:00", "20:30", "21:00", "21:30", "22:00", "22:30"];

/** The components of the Figma page Criar evento (673:5), in its order. */
function SliderExample() {
  const [price, setPrice] = useState(120);
  return (
    <Slider
      label="Preço do ingresso"
      valueText={`R$ ${price}`}
      min={60}
      max={600}
      step={10}
      value={price}
      onValueChange={setPrice}
      className="max-w-content-column"
    />
  );
}

function CreateEventSpecimens() {
  const [step, setStep] = useState(2);
  const [time, setTime] = useState("21:00");
  const [month, setMonth] = useState(new Date(2027, 0, 1));
  return (
    <div className="flex flex-wrap items-start gap-10">
      <div style={frame.card} className="flex flex-col gap-8">
        <StepSegments
          aria-label="Pergunta 3 de 6"
          steps={["Nome", "Quando", "Onde", "Capa", "Ingressos", "Sobre"]}
          current={step}
          reachable={() => true}
          onSelect={setStep}
        />
        <TitleField aria-label="Nome do evento" placeholder="Nome do evento" value="" readOnly />
        <TitleField aria-label="Nome do evento, escrito" value={eventExample.name} readOnly />
        <div className="grid grid-cols-3 gap-2">
          <CategoryOption icon={<Music />} label="Shows" name="catalog-category" />
          <CategoryOption icon={<Ticket />} label="Festas" name="catalog-category" defaultChecked />
        </div>
        <NumberStepper
          aria-label="Quantas pessoas cabem"
          value="300"
          decreaseLabel="Menos pessoas"
          increaseLabel="Mais pessoas"
          onStep={noop}
          onChange={noop}
        />
      </div>
      <div style={frame.card} className="flex flex-col gap-8">
        <MonthCalendar
          start={new Date(2027, 0, 4)}
          end={new Date(2027, 0, 5)}
          month={month}
          onMonthChange={setMonth}
          startMonth={new Date(2026, 11, 1)}
          today={new Date(2027, 0, 2)}
          disabled={{ before: new Date(2027, 0, 2) }}
          onDayClick={noop}
        />
        <TimeStrip
          aria-label="Horários"
          times={catalogTimes}
          value={time}
          resting="20:00"
          onValueChange={setTime}
        />
      </div>
      <div style={frame.card} className="flex flex-col gap-8">
        <EventPreview layout="strip" coverUrl={null} {...emptyEvent} />
        <EventPreview layout="strip" coverUrl={coverArt.src} {...eventExample} />
        <EventPreview layout="poster" coverUrl={null} icon={<Music />} {...emptyEvent} />
        <EventPreview layout="poster" coverUrl={coverArt.src} {...eventExample} />
        <CoverPlaces src={coverArt.src} />
      </div>
      <div style={frame.card} className="flex flex-col gap-4">
        <SeatsBar
          types={[
            { id: "pista", quantity: 120 },
            { id: "camarote", quantity: 30 },
          ]}
          capacity={300}
          taken="150 de 300 lugares"
          free="Cabem mais 150"
        />
        <TicketTypePreview name={null} quantity={null} price={null} />
        <TicketTypeButton name="Pista" quantity="120 ingressos" price="120" />
        <AddTicketType>Outro tipo de ingresso</AddTicketType>
        <EventPart
          icon={<Calendar />}
          value={eventExample.when}
          detail="Até ter, 5 jan, 02:00"
          aria-label="Editar Data e horário"
        />
        <EventPart
          icon={<MapPin />}
          value="Local"
          detail="Falta a cidade"
          missing
          aria-label="Editar Local"
        />
        <PublishArch>
          <EventPreview layout="poster" coverUrl={coverArt.src} {...eventExample} />
        </PublishArch>
      </div>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="grid gap-6">
      <h2 className="type-label-m text-text-secondary">{title}</h2>
      {children}
    </section>
  );
}

/** Identification states designed in Figma (SPEC-014 §5 and §6), one at a time over the catalog. */
export type IdentificationPreview =
  "email" | "email-error" | "code" | "code-error" | "resend" | "failure";

export function Catalog({
  theme,
  identification,
  origin,
}: {
  theme: "dark" | "light";
  identification: IdentificationPreview | undefined;
  origin: "checkout" | "login";
}) {
  const codeStep =
    identification === "code" || identification === "code-error" || identification === "resend";
  // Menus and tooltips open in a portal on <body>, outside <main>: the theme goes on <html> too.
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.dataset.theme;
    root.dataset.theme = theme;
    return () => {
      if (previous === undefined) {
        delete root.dataset.theme;
      } else {
        root.dataset.theme = previous;
      }
    };
  }, [theme]);
  return (
    <main
      className="grid min-h-dvh content-start gap-12 bg-bg-canvas p-10 text-text-primary"
      data-theme={theme}
    >
      {buttonSets.map(({ variant, figma }) => (
        <Section key={variant} id={variant} title={figma}>
          <div className="grid w-max grid-cols-3 place-items-center gap-x-16 gap-y-8">
            {buttonStates.map((state) =>
              (["s", "m", "l"] as const).map((size) => (
                <Button
                  key={`${state}-${size}`}
                  variant={variant}
                  size={size}
                  loading={state === "loading"}
                  disabled={state === "disabled"}
                  data-preview-state={preview(state)}
                >
                  Comprar ingresso
                </Button>
              )),
            )}
          </div>
        </Section>
      ))}

      {iconSets.map(({ variant, figma }) => (
        <Section key={`icon-${variant}`} id={`icon-${variant}`} title={figma}>
          <div className="grid w-max grid-cols-6 place-items-center gap-x-16 gap-y-8">
            {(["icon-s", "icon-m", "icon-l"] as const).map((size) =>
              iconStates.map((state) => (
                <Button
                  key={`${size}-${state}`}
                  variant={variant}
                  size={size}
                  aria-label="Copiar"
                  loading={state === "loading"}
                  disabled={state === "disabled"}
                  data-preview-state={preview(state)}
                >
                  <Copy />
                </Button>
              )),
            )}
          </div>
        </Section>
      ))}

      <Section id="icon-glass" title="Botão de ícone/Vidro">
        <div className="grid w-max grid-cols-4 place-items-center gap-x-16 gap-y-8">
          {(["glass", "glass-bare"] as const).map((variant) =>
            glassStates.map((state) => (
              <Button
                key={`${variant}-${state}`}
                variant={variant}
                size="icon-glass"
                aria-label="Voltar"
                disabled={state === "disabled"}
                data-preview-state={preview(state)}
              >
                <ChevronLeft />
              </Button>
            )),
          )}
        </div>
      </Section>

      <Section id="text-field" title="Campo de texto">
        <div className="grid w-max grid-cols-3 items-start gap-x-6 gap-y-10">
          {fieldStates.map((state) =>
            fieldSizes.map((size) => (
              <Field key={`${state}-${size}`} disabled={state === "disabled"} style={frame.field}>
                <FieldLabel htmlFor={`field-${state}-${size}`}>E-mail</FieldLabel>
                <Input
                  id={`field-${state}-${size}`}
                  size={size}
                  placeholder="voce@email.com"
                  defaultValue={
                    state === "filled" || state === "focus" || state === "error"
                      ? "voce@email.com"
                      : undefined
                  }
                  aria-invalid={state === "error" || undefined}
                  disabled={state === "disabled"}
                  data-preview-state={preview(state)}
                />
                {state === "error" ? (
                  <FieldError>Digite um e-mail válido.</FieldError>
                ) : (
                  <FieldDescription>Enviaremos o ingresso para este e-mail.</FieldDescription>
                )}
              </Field>
            )),
          )}
        </div>
      </Section>

      <Section id="native-select" title="Campo de texto · Lista">
        {/* Campo de texto with the chevron (Estado, 550:16860): the browser's own list (R8). */}
        <div className="grid w-max grid-cols-3 items-start gap-x-6 gap-y-10">
          {fieldStates.map((state) =>
            fieldSizes.map((size) => (
              <Field key={`${state}-${size}`} disabled={state === "disabled"} style={frame.field}>
                <FieldLabel htmlFor={`select-${state}-${size}`}>Estado</FieldLabel>
                <NativeSelect
                  id={`select-${state}-${size}`}
                  size={size}
                  defaultValue={
                    state === "filled" || state === "focus" || state === "error" ? "SP" : ""
                  }
                  aria-invalid={state === "error" || undefined}
                  disabled={state === "disabled"}
                  data-preview-state={preview(state)}
                >
                  <NativeSelectOption value="" disabled>
                    Escolha
                  </NativeSelectOption>
                  {brazilianUfs.map((uf) => (
                    <NativeSelectOption key={uf} value={uf}>
                      {uf}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                {state === "error" ? <FieldError>Preencha este campo.</FieldError> : null}
              </Field>
            )),
          )}
        </div>
      </Section>

      <Section id="document-field" title="Envio de documento">
        <div className="grid gap-6 md:grid-cols-2">
          {(["document", "selfie", "proof"] as const).map((shape) =>
            documentFieldStates.map((state) => (
              <DocumentField
                key={`${shape}-${state}`}
                state={state}
                shape={shape}
                {...(shape === "document" ? { guide: "front" as const } : {})}
                label="Frente do RG"
                {...(shape === "selfie" ? {} : { formats: "JPG, PNG ou PDF até 3 MB" })}
                previewUrl={shape === "proof" ? null : coverArt.src}
                fileName="conta-de-luz.pdf"
                progress={42}
                error={state === "error" ? "PDF maior que 3 MB. Escolha outro arquivo." : null}
                accept={onboardingFileAccept.document}
                onFileSelect={noop}
              />
            )),
          )}
        </div>
      </Section>

      <Section id="answer-option" title="Opção de resposta">
        <div className="flex max-w-question flex-col gap-6">
          <div className="answer-tiles">
            <AnswerOption format="tile" icon={<Music />} label="Negócio próprio" name="tile" />
            <AnswerOption
              format="tile"
              icon={<Ticket />}
              label="Estudante"
              name="tile"
              defaultChecked
            />
          </div>
          <div className="flex flex-col gap-2">
            <AnswerOption
              format="row"
              label="Até US$ 1 mil"
              trailing={<LevelBars level={1} />}
              name="row"
            />
            <AnswerOption
              format="row"
              label="De US$ 1 mil a US$ 5 mil"
              trailing={<LevelBars level={2} />}
              name="row"
              defaultChecked
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <AnswerOption format="pill" label="Salário" name="pill" />
            <AnswerOption format="pill" label="Poupança" name="pill" defaultChecked />
          </div>
          <TitleInput aria-label="Celular" placeholder="(00) 00000-0000" />
          <TitleInput aria-label="CEP" defaultValue="01305-000" aria-invalid />
        </div>
      </Section>

      <Section id="registration-card" title="Ficha do cadastro">
        <div className="flex flex-wrap items-start gap-10">
          {registrationCards.map((card) => (
            <RegistrationCard key={card.name ?? "empty"} className="w-dashboard-aside" {...card} />
          ))}
        </div>
      </Section>

      <Section id="textarea" title="Área de texto">
        <div className="flex flex-wrap items-start gap-10">
          {(["default", "filled", "error", "disabled"] as const).map((state) => (
            <Field key={state} style={frame.field} disabled={state === "disabled"}>
              <FieldLabel htmlFor={`textarea-${state}`}>Descrição</FieldLabel>
              <Textarea
                id={`textarea-${state}`}
                placeholder="Conte como vai ser o evento"
                defaultValue={
                  state === "default"
                    ? undefined
                    : "Uma noite de música ao vivo e DJs na Casa Fluida, com cozinha de inverno."
                }
                aria-invalid={state === "error" || undefined}
                disabled={state === "disabled"}
              />
              {state === "error" ? (
                <FieldError>Escreva até 5.000 caracteres.</FieldError>
              ) : (
                <FieldDescription>Até 5.000 caracteres.</FieldDescription>
              )}
            </Field>
          ))}
        </div>
      </Section>

      <Section id="cover-field" title="Envio da capa">
        <div className="flex flex-wrap items-start gap-10">
          {coverFieldStates.map((state) => (
            <CoverField
              key={state}
              style={frame.coverField}
              state={state}
              progress={20}
              previewUrl={coverArt.src}
              errorDetail="Ela tem 8,4 MB. O limite é 5 MB."
              accept="image/jpeg,image/png,image/webp"
              onFileSelect={noop}
            />
          ))}
        </div>
      </Section>

      <Section id="create-event" title="Criar evento">
        <CreateEventSpecimens />
      </Section>

      <Section id="category" title="Categoria">
        <div className="flex gap-4">
          {([false, true] as const).map((selected) => (
            <Category key={String(selected)} selected={selected} className="w-24">
              <CategoryIcon>
                <Music />
              </CategoryIcon>
              <CategoryLabel>Shows</CategoryLabel>
              <CategoryCount>12</CategoryCount>
            </Category>
          ))}
        </div>
      </Section>

      <Section id="showcase-card" title="Cartão da vitrine">
        <div className="grid grid-cols-4 gap-6">
          {[false, true].flatMap((row) =>
            ["R$ 120,00", null].map((price) => (
              <div
                key={`${row}-${price}`}
                style={row ? frame.phone : undefined}
                className={row ? "col-span-2" : undefined}
              >
                <ShowcaseCard
                  title="Festival de Inverno"
                  coverUrl={coverArt.src}
                  date={{ weekday: "Seg", day: "12", month: "out" }}
                  place="Casa Fluida · São Paulo, SP"
                  price={price}
                  rowOnPhone={row}
                />
              </div>
            )),
          )}
        </div>
      </Section>

      <Section id="poster-deck" title="Destaque da vitrine">
        <DeckExample />
      </Section>

      <Section id="choice-row" title="Datas · Chip de filtro">
        <div className="flex flex-col items-start gap-6">
          <ChoiceExample />
          <div className="flex gap-2">
            <FilterChip selected>Qualquer preço</FilterChip>
            <FilterChip count={9}>Até R$ 100</FilterChip>
            <FilterChip count={3} icon={<Music aria-hidden />}>
              Shows
            </FilterChip>
            <FilterChip count={0} disabled>
              Acima de R$ 200
            </FilterChip>
          </div>
        </div>
      </Section>

      <Section id="breadcrumb" title="Trilha">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#breadcrumb">Eventos</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Festival de Inverno</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </Section>

      <Section id="options" title="Sugestões · Opção">
        <OptionList aria-label="Cidades" style={frame.optionList}>
          {["Campinas, SP", "Campinas do Piauí, PI", "Campinas do Sul, RS"].map((city, index) => (
            <Option key={city} active={index === 0}>
              {city}
            </Option>
          ))}
        </OptionList>
        <ul role="listbox" aria-label="Cidades com eventos" style={frame.optionList}>
          <Option size="l" count={348} chosen>
            Todo o Brasil
          </Option>
          <Option size="l" count={124} active>
            São Paulo, SP
          </Option>
          <Option size="l" count={96}>
            Rio de Janeiro, RJ
          </Option>
        </ul>
      </Section>

      <Section id="action-bar" title="Barra de ações">
        <div className="grid gap-6" style={frame.toast}>
          <ActionBar>
            <Button variant="inverse">Publicar evento</Button>
          </ActionBar>
          <ActionBar>
            <Button variant="secondary">Ver página</Button>
            <Button variant="inverse">Copiar link</Button>
          </ActionBar>
        </div>
      </Section>

      <Section id="list-item" title="Item de lista">
        <div className="grid w-max grid-cols-2 items-center gap-x-10 gap-y-8">
          {itemStates.map((state) =>
            (["comfortable", "compact"] as const).map((size) => (
              <Item
                key={`${state}-${size}`}
                asChild
                size={size}
                divider={state === "default" || state === "disabled"}
                selected={state === "selected"}
                aria-disabled={state === "disabled" || undefined}
                style={frame.phone}
              >
                <button type="button" onClick={noop} data-preview-state={preview(state)}>
                  <ItemMedia>
                    <Ticket />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>Festival de Inverno</ItemTitle>
                    <ItemDescription>12 out · São Paulo</ItemDescription>
                  </ItemContent>
                  <ItemActions>{state === "selected" ? <Check /> : <ChevronRight />}</ItemActions>
                </button>
              </Item>
            )),
          )}
        </div>
      </Section>

      <Section id="ticket-pass" title="Ingresso com canhoto">
        <div className="flex flex-col gap-8">
          <div className="flex flex-wrap items-start gap-8">
            {(
              [
                ["ahead", "Em 6 dias"],
                ["live", "Hoje, começa em 3 h 20 min"],
                ["past", "Já aconteceu"],
                ["cancelled", "Evento cancelado"],
              ] as const
            ).map(([moment, when]) => (
              <div key={moment} style={frame.card}>
                <TicketPass
                  layout="open"
                  moment={moment}
                  when={when}
                  coverUrl={null}
                  title={<p className="type-heading-h3">Festival de Inverno</p>}
                  date="Seg, 12 out · 21h"
                  place="Casa Fluida · São Paulo"
                  stub={
                    <div className="flex flex-col items-center gap-2 pt-5">
                      <QrPlate state="code" value="AX-0042" label="QR Code do ingresso AX-0042" />
                      <span className="type-mono-l">AX-0042</span>
                    </div>
                  }
                />
              </div>
            ))}
          </div>
          <TicketPass
            layout="card"
            moment="live"
            when="Hoje, começa em 3 h 20 min"
            coverUrl={null}
            title={<h3 className="type-heading-h2 md:type-heading-h1">Festival de Inverno</h3>}
            date="Seg, 12 out · 21h"
            place="Casa Fluida · São Paulo"
            stub={
              <div className="flex h-full items-center justify-between gap-3 px-5 md:flex-col md:justify-center">
                <span className="type-body-l-strong">2 ingressos</span>
                <Button variant="inverse">Mostrar na entrada</Button>
              </div>
            }
          />
        </div>
      </Section>

      <Section id="ticket-strip" title="Fita de ingresso">
        <TicketPile>
          {[
            ["Noite de Jazz", "Qui, 5 nov · Rio de Janeiro", "1 ingresso", "Em 30 dias"],
            ["Feira Criativa", "Sáb, 14 nov · Curitiba", "3 ingressos", "Em 39 dias"],
          ].map(([title, detail, count, when]) => (
            <li key={title}>
              <TicketStrip
                asChild
                coverUrl={null}
                title={title}
                detail={detail}
                count={count}
                when={when}
              >
                <a href="#ticket-strip" />
              </TicketStrip>
            </li>
          ))}
        </TicketPile>
      </Section>

      <Section id="top-bar" title="Barra superior">
        <div className="grid w-max grid-cols-2 gap-x-10 gap-y-6">
          {(["navigation", "brand", "modal"] as const).map((type) =>
            [false, true].map((scrolled) => (
              <div key={`${type}-${scrolled}`} className="relative pt-12" style={frame.phone}>
                {type === "navigation" ? (
                  <TopBar
                    type="navigation"
                    title="Festival de Inverno"
                    onBack={noop}
                    actions={[
                      { label: "Compartilhar", icon: <Share2 />, onClick: noop },
                      { label: "Mais", icon: <Ellipsis />, onClick: noop },
                    ]}
                    scrolled={scrolled}
                  />
                ) : type === "brand" ? (
                  <TopBar
                    type="brand"
                    actions={[
                      { label: "Conta", icon: <User />, onClick: noop },
                      { label: "Menu", icon: <Menu />, onClick: noop },
                    ]}
                    scrolled={scrolled}
                  />
                ) : (
                  <TopBar
                    type="modal"
                    title="Festival de Inverno"
                    onClose={noop}
                    scrolled={scrolled}
                  />
                )}
              </div>
            )),
          )}
        </div>
      </Section>

      <Section id="carousel" title="Carrossel · Ponto de paginação">
        <div className="flex flex-wrap items-start gap-10">
          {[0, 1].map((startIndex) => (
            <Carousel
              key={startIndex}
              opts={{ startIndex }}
              aria-label="Ingressos do evento"
              style={frame.card}
            >
              <CarouselContent>
                {["Ingresso 1", "Ingresso 2", "Ingresso 3"].map((label) => (
                  <CarouselItem key={label}>
                    <div className="flex h-qr-plate items-center justify-center rounded-lg border border-border-subtle bg-bg-surface type-body-m text-text-secondary">
                      {label}
                    </div>
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselDots className="mt-4" />
            </Carousel>
          ))}
        </div>
      </Section>

      <Section id="toast" title="Toast">
        <div className="grid gap-4" style={frame.toast}>
          {tones.map(({ tone, title, message }) => (
            <Alert key={tone} tone={tone}>
              <AlertTitle>{title}</AlertTitle>
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          ))}
        </div>
      </Section>

      <Section id="site-header" title="Cabeçalho do site">
        {/* Without "Para produtores", which comes with its page (SPEC-016 S5). Desktop only. */}
        <div className="grid gap-6">
          <SiteHeader account={{ kind: "loading" }} onSignIn={noop} onSignOut={noop} />
          <SiteHeader account={{ kind: "visitor" }} onSignIn={noop} onSignOut={noop} />
          <SiteHeader
            account={{ kind: "member", email: "ana@email.com", profile: "buyer" }}
            onSignIn={noop}
            onSignOut={noop}
          />
          <SiteHeader
            account={{
              kind: "member",
              email: "voce@email.com",
              profile: { producerName: "Casa Fluida" },
            }}
            onSignIn={noop}
            onSignOut={noop}
          />
        </div>
      </Section>

      <Section id="site-footer" title="Rodapé do site">
        <SiteFooter />
      </Section>

      <Section id="checkout-header" title="Cabeçalho do checkout">
        <div className="grid gap-6">
          <CheckoutHeaderView email={null} onSignIn={noop} onAccount={noop} />
          <CheckoutHeaderView email="voce@email.com" onSignIn={noop} onAccount={noop} />
        </div>
      </Section>

      <Section id="holders" title="Titulares">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="grid content-start gap-3">
            {(["empty", "open", "ready"] as const).map((state, index) => (
              <HolderTicket
                key={state}
                state={state}
                number={index + 1}
                name={state === "empty" ? "Ingresso 1" : "João Pedro Teixeira"}
                named={state !== "empty"}
                detail={state === "ready" ? "joao@email.com" : "Pista"}
                openLabel={`Ingresso ${index + 1}`}
                onOpen={noop}
              >
                <SwitchOption
                  label="Este é meu"
                  description="Usa os dados da sua conta"
                  defaultChecked
                />
              </HolderTicket>
            ))}
          </div>
          <div className="grid content-start gap-3">
            <FixedOption label="Nome e sobrenome" description="Aparecem na entrada" />
            {([false, true] as const).map((disabled) => (
              <SwitchOption
                key={String(disabled)}
                label="CPF"
                description="Para conferir o número na entrada. A compra fica mais longa."
                disabled={disabled}
              />
            ))}
            <div className="flex gap-3">
              <ReservationTime seconds={468} total={600} />
              <ReservationTime seconds={0} total={600} />
            </div>
            <ul>
              {["Marina Alves", "João Pedro Teixeira"].map((name, index) => (
                <HolderRow
                  key={name}
                  number={index + 1}
                  name={name}
                  detail="nome@email.com"
                  action={
                    <Button variant="ghost" size="s">
                      Editar
                    </Button>
                  }
                />
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section id="status" title="Status">
        <div className="grid gap-4">
          {(["s", "m"] as const).map((size) => (
            <div key={size} className="flex flex-wrap gap-3">
              {statuses.map((status) => (
                <Status key={status} status={status} size={size} />
              ))}
            </div>
          ))}
        </div>
      </Section>

      <Section id="arch-loader" title="Arco">
        <div className="flex items-center gap-8">
          <ArchLoader size="s" />
          <ArchLoader size="m" />
          <div className="flex size-qr-plate items-center justify-center rounded-lg bg-(--palette-brand-creme)">
            <ArchLoader size="l" on="plate" />
          </div>
        </div>
      </Section>

      <Section id="pix" title="Pix">
        <div className="flex flex-wrap items-start gap-8">
          {pixStates.map((state) => (
            <Pix
              key={state}
              state={state}
              total="R$ 120,00"
              description="Festival de Inverno · Pista"
              code="00020126580014br.gov.bcb.pix0136a1b2c3d4-e5f6-7890-abcd-ef1234567890"
              style={frame.phone}
            />
          ))}
        </div>
      </Section>

      <Section id="ticket" title="Ingresso">
        <div className="flex flex-wrap items-start gap-8">
          {ticketStates.map(({ state, code, qrValue }) => (
            <TicketCard
              key={state}
              state={state}
              eventName="Festival de Inverno"
              dateTime="Seg, 12 out · 21:00"
              place="Casa Fluida · São Paulo"
              ticketTypeName="Pista"
              code={code}
              qrValue={qrValue}
              style={frame.ticket}
            />
          ))}
        </div>
      </Section>

      <Section id="logo" title="Logo">
        <div className="flex items-center gap-8">
          <Logo />
          <Logo format="symbol" />
        </div>
      </Section>

      <Section id="avatar" title="Avatar · Tendência · Progresso">
        <div className="flex flex-wrap items-center gap-8">
          {(["s", "m"] as const).map((size) => (
            <Avatar key={size} size={size}>
              <AvatarFallback>CF</AvatarFallback>
            </Avatar>
          ))}
          <Trend direction="positive">12%</Trend>
          <Trend direction="negative">12%</Trend>
          <Trend direction="neutral">12%</Trend>
          <Progress value={40} aria-label="40%" style={{ width: 120 }} />
        </div>
      </Section>

      <Section id="tabs" title="Aba de seção">
        <Tabs defaultValue="on-sale">
          <TabsList>
            <TabsTrigger value="on-sale" count={2}>
              À venda
            </TabsTrigger>
            <TabsTrigger value="drafts" count={1}>
              Rascunhos
            </TabsTrigger>
            <TabsTrigger value="ended" count={4}>
              Encerrados
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </Section>

      <Section id="segmented-control" title="Controle segmentado">
        <div className="grid w-max grid-cols-2 gap-x-10 gap-y-6">
          {segmentedPreviews.map(({ selected, state }) => (
            <Tabs
              key={`${selected}-${state}`}
              defaultValue={selected}
              style={frame.segmentedControl}
            >
              <SegmentedControl aria-label="Meus ingressos">
                <SegmentedControlItem
                  value="upcoming"
                  data-preview-state={state === "focus" ? preview(state) : undefined}
                >
                  Próximos
                </SegmentedControlItem>
                <SegmentedControlItem
                  value="past"
                  data-preview-state={state === "focus" ? undefined : preview(state)}
                >
                  Anteriores
                </SegmentedControlItem>
              </SegmentedControl>
            </Tabs>
          ))}
        </div>
      </Section>

      <TooltipProvider>
        <Section id="sidebar" title="Barra lateral">
          <div className="flex gap-6">
            <div style={fixedFrame(292, 900)}>
              <ProducerNav collapsed={false} />
            </div>
            <div style={fixedFrame(108, 900)}>
              <ProducerNav collapsed />
            </div>
          </div>
        </Section>

        <Section id="nav-item" title="Item de navegação · Conta na barra lateral">
          <SidebarProvider className="min-h-0 flex-col gap-4">
            <div className="grid w-max grid-cols-4 gap-6">
              {navStates.map((state) => (
                <div key={state} style={frame.navItem}>
                  <SidebarMenuButton
                    isActive={state === "selected"}
                    data-preview-state={preview(state)}
                  >
                    <LayoutGrid />
                    <span>Painel</span>
                    <SidebarMenuBadge>3</SidebarMenuBadge>
                  </SidebarMenuButton>
                </div>
              ))}
            </div>
            <div className="flex gap-6">
              <div style={frame.navItem}>
                <SidebarAccountButton initials="CF" name="Casa Fluida" email="voce@email.com" />
              </div>
              <div style={frame.navItem}>
                <SidebarAccountButton
                  initials="CF"
                  name="Casa Fluida"
                  email="voce@email.com"
                  data-state="open"
                />
              </div>
            </div>
          </SidebarProvider>
        </Section>
      </TooltipProvider>

      <Section id="account-menu" title="Menu da conta">
        <div style={frame.menu}>
          <DropdownMenu open modal={false}>
            <DropdownMenuTrigger className="sr-only">Conta</DropdownMenuTrigger>
            <DropdownMenuContent className="w-sidebar">
              <DropdownMenuLabel>
                <Avatar>
                  <AvatarFallback>CF</AvatarFallback>
                </Avatar>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate type-body-m-strong text-text-primary">Casa Fluida</span>
                  <span className="truncate type-body-s text-text-tertiary">voce@email.com</span>
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem data-preview-state="hover">
                <User />
                Perfil do produtor
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem>
                <Ticket />
                Meus ingressos
              </DropdownMenuItem>
              <DropdownMenuItem>
                <House />
                Ir para o site
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">
                <LogOut />
                Sair
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </Section>

      <Section id="site-account-menu" title="Menu da conta · Site">
        <div className="flex gap-16" style={frame.menu}>
          <div className="w-sidebar">
            <DropdownMenu open modal={false}>
              <DropdownMenuTrigger className="sr-only">Conta</DropdownMenuTrigger>
              <SiteAccountMenuContent
                email="ana@email.com"
                profile="buyer"
                onSignOut={noop}
                align="start"
              />
            </DropdownMenu>
          </div>
          <div className="w-sidebar">
            <DropdownMenu open modal={false}>
              <DropdownMenuTrigger className="sr-only">Conta</DropdownMenuTrigger>
              <SiteAccountMenuContent
                email="voce@email.com"
                profile={{ producerName: "Casa Fluida" }}
                onSignOut={noop}
                align="start"
              />
            </DropdownMenu>
          </div>
        </div>
      </Section>

      <Section id="tab-bar" title="Barra de abas">
        <div style={fixedFrame(360, 104)}>
          <TabBar className="md:flex">
            <TabBarItem href="#tab-bar">
              <HouseFill />
              <span>Início</span>
            </TabBarItem>
            <TabBarItem href="#tab-bar">
              <TicketFill />
              <span>Ingressos</span>
            </TabBarItem>
            <TabBarItem href="#tab-bar" selected>
              <UserFill />
              <span>Conta</span>
            </TabBarItem>
          </TabBar>
        </div>
        <div style={fixedFrame(360, 104)}>
          <TabBar className="md:flex">
            <TabBarItem href="#tab-bar" selected>
              <LayoutGridFill />
              <span>Painel</span>
            </TabBarItem>
            <TabBarItem href="#tab-bar">
              <CalendarFill />
              <span>Eventos</span>
            </TabBarItem>
            <TabBarItem href="#tab-bar">
              <WalletFill />
              <span>Recebimento</span>
            </TabBarItem>
          </TabBar>
        </div>
      </Section>

      <Section id="step-arch" title="Arco das etapas">
        <div className="flex flex-wrap items-end gap-10">
          {stepArches.map((states) => (
            <StepArch
              key={states.join()}
              aria-label="Etapas"
              states={states}
              caption="etapas prontas"
              className="w-arch-l"
            />
          ))}
        </div>
      </Section>

      <Section id="withdrawal" title="Saldo e saque">
        <div className="flex flex-wrap items-start gap-10">
          <BalanceCard
            aria-label="Saldo"
            label="Disponível para sacar"
            detail="163,24 em dólar digital"
            action={
              <Button variant="inverse" size="l">
                Sacar por Pix
              </Button>
            }
            destination={<PixDestination title="Cai no seu Pix">CPF •••.982.247-••</PixDestination>}
            style={{ width: 560 }}
          >
            <BigAmount amount="926,91" />
          </BalanceCard>
          <ul style={{ width: 328 }}>
            {withdrawalStates.map((state) => (
              <WithdrawalRow key={state} state={state} date="18 dez, 14h02" amount="R$ 420,00" />
            ))}
          </ul>
          {(["", "500,00", "950,00"] as const).map((value) => (
            <WithdrawalAmount
              key={value}
              id={`amount-${value}`}
              label="Quanto você quer receber?"
              placeholder="0,00"
              defaultValue={value}
              aria-invalid={value === "950,00"}
              hint={value === "950,00" ? "Você pode receber até R$ 925,42" : "Até R$ 925,42"}
              action={
                <Button variant="secondary" size="s" className="shrink-0">
                  Sacar tudo
                </Button>
              }
              destination={
                <PixDestination title="Cai no seu Pix">CPF •••.982.247-••</PixDestination>
              }
              className="w-full max-w-question"
            />
          ))}
          <WithdrawalSummary style={{ width: 312 }}>
            <WithdrawalSummaryRow main term="Você recebe">
              R$ 500,00
            </WithdrawalSummaryRow>
            <WithdrawalSummaryRow term="Taxa do Pix">R$ 1,07</WithdrawalSummaryRow>
            <WithdrawalSummaryRow term="Sai do saldo" detail="88,24 em dólar digital">
              R$ 501,07
            </WithdrawalSummaryRow>
          </WithdrawalSummary>
          <StepArch
            aria-label="Andamento do saque"
            states={["done", "in_progress", "pending"]}
            caption="etapas prontas"
            className="w-arch-l"
          >
            <PixFill className="mb-3 size-10 text-icon-accent" />
          </StepArch>
        </div>
      </Section>

      <Section id="participant" title="Participante">
        <div className="room">
          {(
            [
              { state: "hidden" },
              { state: "missing", label: "Não entrou" },
              { state: "entered", at: "23:02" },
            ] as const
          ).map((entry) => (
            <ParticipantRow
              key={entry.state}
              initial="A"
              name="Alice Bandeira"
              email="alice.bandeira@example.com"
              ticketType="Pista"
              code="AX-0089"
              purchase="21 dez, 8:16"
              entry={entry}
            />
          ))}
        </div>
      </Section>
      <Section id="producers" title="Para produtores">
        <div>
          <SliderExample />
        </div>
        <div>
          <Accordion type="single" collapsible defaultValue="open">
            <AccordionItem value="open">
              <AccordionTrigger>Quando recebo o valor das vendas?</AccordionTrigger>
              <AccordionContent>A cada venda, assim que o Pix é confirmado.</AccordionContent>
            </AccordionItem>
            <AccordionItem value="closed">
              <AccordionTrigger>Como faço o saque?</AccordionTrigger>
              <AccordionContent>Por Pix, para a chave CPF do titular.</AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
        <div>
          <div className="relative mx-auto w-fit py-10">
            <DeviceArch
              pieces={5}
              lit={3}
              className="absolute top-1/2 left-1/2 h-full -translate-x-1/2 -translate-y-1/2"
            />
            <Device className="w-column-s">
              <img src={coverArt.src} alt="" />
            </Device>
          </div>
        </div>
      </Section>
      <Section id="steps" title="Etapa">
        <Steps style={{ width: 560 }}>
          {stepStates.map(({ state, action }) => (
            <Step
              key={state}
              state={state}
              number={3}
              title="Seus dados"
              detail="Nome, CPF e endereço"
              action={
                action === undefined ? undefined : (
                  <Button variant="secondary" size="s">
                    {action}
                  </Button>
                )
              }
            />
          ))}
        </Steps>
      </Section>
      {identification !== undefined ? (
        <IdentificationView
          origin={origin}
          summary={
            origin === "checkout"
              ? { title: "Festival de Inverno", subtitle: "2 × Pista · R$ 80,00" }
              : undefined
          }
          step={codeStep ? "code" : "email"}
          email="voce@email.com"
          onEmailChange={noop}
          emailError={identification === "email-error" ? "Digite um e-mail válido." : undefined}
          code={identification === "resend" ? "" : "482915"}
          onCodeChange={noop}
          codeError={identification === "code-error" ? "Código incorreto ou expirado." : undefined}
          failed={identification === "failure"}
          busy={false}
          resendInMs={identification === "resend" ? 0 : 42_000}
          onSubmit={noop}
          onResend={noop}
          onBack={noop}
          onClose={noop}
        />
      ) : null}
    </main>
  );
}
