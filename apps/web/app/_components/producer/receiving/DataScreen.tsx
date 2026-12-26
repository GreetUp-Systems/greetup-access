"use client";

import { Alert, AlertDescription, AlertTitle } from "@access/ui/components/alert";
import { LevelBars } from "@access/ui/components/answer-option";
import { Field, FieldDescription, FieldError, FieldLabel } from "@access/ui/components/field";
import { NativeSelect, NativeSelectOption } from "@access/ui/components/native-select";
import { TitleInput } from "@access/ui/components/title-field";
import {
  BriefcaseBusiness,
  CirclePause,
  GraduationCap,
  Info,
  Landmark,
  LoaderCircle,
  Store,
  Sun,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";

import type { MonthlyVolume, Occupation } from "../../../_lib/api/onboarding";
import { brazilianUfs, lookupCep } from "../../../_lib/producer/cep";
import { digitsOnly, maskCep, maskCpf, maskDate, maskPhone } from "../../../_lib/producer/masks";
import {
  type AddressFields,
  addressProblems,
  dataQuestions,
  type FieldProblem,
  fieldMessage,
  fieldMessages,
  personalProblem,
  personalProblems,
  type PersonalFields,
  phoneProblem,
  type ProfileFields,
} from "../../../_lib/producer/receiving-data";
import { nextPasso, receivingRoot, stepHref } from "../../../_lib/producer/receiving-flow";
import {
  annualRevenueOptions,
  fundsSourceOptions,
  monthlyVolumeOptions,
  occupationOptions,
  wealthSourceOptions,
} from "../../../_lib/producer/receiving-options";
import { tosIdFrom } from "../../../_lib/producer/terms";
import { useProducer } from "../ProducerContext";
import { AnswerField } from "./AnswerField";
import { FormFrame } from "./FormFrame";
import { useReceiving } from "./ReceivingProvider";
import { Registration } from "./Registration";
import { TextField } from "./TextField";
import { useStepRoute } from "./useStepRoute";

/** What every question of Seus dados has around it. */
interface QuestionProps {
  frame: {
    href: string;
    stage: string;
    questions: readonly string[];
    current: number;
    onQuestion: (question: number) => void;
    action: string;
    onBack: () => void;
    aside: ReactNode;
  };
  onContinue: () => void;
}

type PersonalErrors = Partial<Record<keyof PersonalFields, FieldProblem>>;

/** The previous attempt's data, back in the form or not (R2). */
function DraftNotice() {
  const flow = useReceiving();
  if (!flow.stage.retry) {
    return null;
  }
  if (flow.draft === "loaded") {
    return (
      <Alert tone="neutral">
        <AlertTitle>Seus dados da última vez</AlertTitle>
        <AlertDescription>Confira e corrija o que precisar antes de continuar.</AlertDescription>
      </Alert>
    );
  }
  return flow.draft === "failed" ? (
    <Alert tone="warning">
      <AlertTitle>Não deu para trazer seus dados da última vez</AlertTitle>
      <AlertDescription>Preencha de novo para continuar.</AlertDescription>
    </Alert>
  ) : null;
}

/** 1 Quem é você: name, surname, CPF and birth date, as in the document. */
function WhoQuestion({ frame, onContinue }: QuestionProps) {
  const flow = useReceiving();
  const { personal } = flow.form;
  const [errors, setErrors] = useState<PersonalErrors>({});
  const loading = flow.draft === "loading";

  const field = (
    name: keyof PersonalFields,
    mask: (value: string) => string = (value) => value,
  ) => {
    const problem = errors[name];
    return {
      disabled: loading,
      value: personal[name],
      error: problem === undefined ? null : fieldMessage(name, problem),
      onChange: (event: { target: { value: string } }) => {
        const value = mask(event.target.value);
        flow.setPersonal(name, value);
        // A corrected field loses its error at once; a new one only shows when leaving it.
        if (problem !== undefined && personalProblem(name, value) === null) {
          setErrors((current) => ({ ...current, [name]: undefined }));
        }
      },
      onBlur: () => {
        if (personal[name].trim() !== "") {
          const found = personalProblem(name, personal[name]) ?? undefined;
          setErrors((current) => ({ ...current, [name]: found }));
        }
      },
    };
  };

  return (
    <FormFrame
      {...frame}
      title="Quem é você?"
      help="Como está no seu documento. Vai direto para a BlindPay; o Access não guarda uma cópia."
      notice={<DraftNotice />}
      onSubmit={() => {
        const problems = personalProblems(personal);
        setErrors(problems);
        if (Object.keys(problems).length > 0) {
          return false;
        }
        onContinue();
        return true;
      }}
    >
      <div className="grid grid-cols-2 gap-4">
        <TextField
          id="data-first-name"
          label="Nome"
          size="l"
          autoComplete="given-name"
          maxLength={200}
          {...field("firstName")}
        />
        <TextField
          id="data-last-name"
          label="Sobrenome"
          size="l"
          autoComplete="family-name"
          maxLength={200}
          {...field("lastName")}
        />
        <TextField
          id="data-cpf"
          label="CPF"
          size="l"
          className="col-span-2 md:col-span-1"
          inputMode="numeric"
          autoComplete="off"
          placeholder="000.000.000-00"
          {...field("cpf", maskCpf)}
        />
        <TextField
          id="data-birth-date"
          label="Data de nascimento"
          size="l"
          className="col-span-2 md:col-span-1"
          inputMode="numeric"
          autoComplete="off"
          placeholder="DD/MM/AAAA"
          {...field("birthDate", maskDate)}
        />
      </div>
    </FormFrame>
  );
}

/** 2 Celular: the phone BlindPay calls; the account's e-mail goes with it. */
function PhoneQuestion({ frame, onContinue }: QuestionProps) {
  const flow = useReceiving();
  const { email } = useProducer();
  const [problem, setProblem] = useState<FieldProblem | null>(null);
  const { phone } = flow.form;
  return (
    <FormFrame
      {...frame}
      title="Qual é o seu celular?"
      help="A BlindPay usa para falar com você, se precisar."
      onSubmit={() => {
        const found = phoneProblem(phone);
        setProblem(found);
        if (found !== null) {
          return false;
        }
        onContinue();
        return true;
      }}
    >
      <Field>
        <FieldLabel htmlFor="data-phone" className="sr-only">
          Celular
        </FieldLabel>
        <TitleInput
          id="data-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="(00) 00000-0000"
          value={phone}
          aria-invalid={problem === null ? undefined : true}
          aria-describedby={problem === null ? "data-phone-help" : "data-phone-error"}
          onChange={(event) => {
            const value = maskPhone(event.target.value);
            flow.setPhone(value);
            if (problem !== null && phoneProblem(value) === null) {
              setProblem(null);
            }
          }}
          onBlur={() => {
            if (phone.trim() !== "") {
              setProblem(phoneProblem(phone));
            }
          }}
        />
        {problem === null ? (
          <FieldDescription id="data-phone-help">
            O e-mail da sua conta também vai para a BlindPay: {email}
          </FieldDescription>
        ) : (
          <FieldError id="data-phone-error">{fieldMessage("phone", problem)}</FieldError>
        )}
      </Field>
    </FormFrame>
  );
}

const notFoundMessage = "Não achamos esse CEP. Confira ou preencha o endereço.";

/**
 * 3 Endereço: the CEP first; ViaCEP brings the street, the city and the state, and the producer completes
 * the number and the complement. A CEP not found, or a lookup that fails, opens the fields empty to be
 * filled by hand (R10).
 */
function AddressQuestion({ frame, onContinue }: QuestionProps) {
  const flow = useReceiving();
  const { address } = flow.form;
  const [looking, setLooking] = useState(false);
  const [checked, setChecked] = useState(false);
  const lookup = useRef<AbortController | null>(null);
  const numberRef = useRef<HTMLInputElement>(null);
  const streetRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => lookup.current?.abort(), []);

  const search = async (cep: string): Promise<void> => {
    lookup.current?.abort();
    const controller = new AbortController();
    lookup.current = controller;
    setLooking(true);
    try {
      const result = await lookupCep(cep, { signal: controller.signal });
      if (result.status === "found") {
        flow.fillAddress(result.address);
        flow.setCep("found");
        flow.openAddress();
        // The next empty field: the number, or the street of a CEP of a whole city.
        setTimeout(() => {
          (result.address.street === null ? streetRef : numberRef).current?.focus();
        }, 0);
      } else {
        flow.setCep("not_found");
        flow.openAddress();
      }
    } catch {
      // A newer CEP took its place, or the page left.
      return;
    } finally {
      if (lookup.current === controller) {
        lookup.current = null;
        setLooking(false);
      }
    }
  };

  const changeCep = (value: string): void => {
    const masked = maskCep(value);
    const digits = digitsOnly(masked);
    const changed = digits !== digitsOnly(address.cep);
    flow.setAddress({ cep: masked });
    if (!changed) {
      return;
    }
    flow.setCep("none");
    setChecked(false);
    if (digits.length === 8) {
      void search(digits);
    } else {
      lookup.current?.abort();
      lookup.current = null;
      setLooking(false);
    }
  };

  const problems = checked ? addressProblems(address) : {};
  const cepError =
    problems.cep ?? (flow.cep === "not_found" && !looking ? notFoundMessage : undefined);
  // The city of a CEP is the CEP's: it is only written when the CEP was not found (F9).
  const located = flow.cep !== "not_found" && address.city !== "" && address.uf !== "";
  const text = (name: Exclude<keyof AddressFields, "cep" | "uf">) => ({
    value: address[name],
    error: problems[name] ?? null,
    onChange: (event: { target: { value: string } }) =>
      flow.setAddress({ [name]: event.target.value }),
  });

  return (
    <FormFrame
      {...frame}
      title="Onde você mora?"
      help="Digite o CEP, e o resto vem preenchido."
      onSubmit={() => {
        setChecked(true);
        if (looking || Object.keys(addressProblems(address)).length > 0) {
          return false;
        }
        onContinue();
        return true;
      }}
    >
      <Field>
        <FieldLabel htmlFor="data-cep" className="sr-only">
          CEP
        </FieldLabel>
        <div className="relative">
          <TitleInput
            id="data-cep"
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="00000-000"
            value={address.cep}
            // A CEP that was not found is taken as it is, with the address written by hand.
            aria-invalid={problems.cep === undefined ? undefined : true}
            aria-describedby={cepError === undefined ? undefined : "data-cep-error"}
            aria-busy={looking || undefined}
            onChange={(event) => changeCep(event.target.value)}
          />
          {looking ? (
            <span className="absolute inset-y-0 right-0 flex items-center text-icon-secondary">
              <LoaderCircle aria-hidden className="size-icon-lg motion-safe:animate-spin" />
              <span className="sr-only">Consultando o CEP</span>
            </span>
          ) : null}
        </div>
        {cepError === undefined ? null : <FieldError id="data-cep-error">{cepError}</FieldError>}
      </Field>
      {flow.addressOpen ? (
        <div className="born grid grid-cols-2 gap-4">
          <TextField
            ref={streetRef}
            id="data-street"
            label="Rua"
            size="l"
            className="col-span-2"
            autoComplete="address-line1"
            maxLength={150}
            {...text("street")}
          />
          <TextField
            ref={numberRef}
            id="data-number"
            label="Número"
            size="l"
            autoComplete="off"
            maxLength={20}
            {...text("number")}
          />
          <TextField
            id="data-complement"
            label="Complemento"
            size="l"
            autoComplete="address-line2"
            placeholder="Opcional"
            maxLength={100}
            {...text("complement")}
          />
          {located ? (
            <p className="col-span-2 type-body-m text-text-secondary">
              {address.city}, {address.uf}
            </p>
          ) : (
            <>
              <TextField
                id="data-city"
                label="Cidade"
                size="l"
                autoComplete="address-level2"
                maxLength={100}
                {...text("city")}
              />
              <Field>
                <FieldLabel htmlFor="data-uf">Estado</FieldLabel>
                <NativeSelect
                  id="data-uf"
                  size="l"
                  autoComplete="address-level1"
                  value={address.uf}
                  aria-invalid={problems.uf === undefined ? undefined : true}
                  aria-describedby={problems.uf === undefined ? undefined : "data-uf-error"}
                  onChange={(event) => flow.setAddress({ uf: event.target.value })}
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
                {problems.uf === undefined ? null : (
                  <FieldError id="data-uf-error">{problems.uf}</FieldError>
                )}
              </Field>
            </>
          )}
        </div>
      ) : null}
    </FormFrame>
  );
}

const occupationIcons: Record<Occupation, ReactNode> = {
  Employee: <BriefcaseBusiness aria-hidden />,
  "Public servant": <Landmark aria-hidden />,
  "Business owner or self-employed": <Store aria-hidden />,
  Student: <GraduationCap aria-hidden />,
  Retired: <Sun aria-hidden />,
  Unemployed: <CirclePause aria-hidden />,
};

const volumeBars: Record<MonthlyVolume, ReactNode> = {
  under_1k: <LevelBars level={1} />,
  "1k_5k": <LevelBars level={2} />,
  "5k_10k": <LevelBars level={3} />,
};

/** 4 to 8, one choice each, with nothing chosen for the producer (R12, F9). */
function ProfileQuestion({
  frame,
  onContinue,
  question,
}: QuestionProps & { question: keyof ProfileFields }) {
  const flow = useReceiving();
  const { profile } = flow.form;
  const [checked, setChecked] = useState(false);
  const error = checked && profile[question] === "" ? fieldMessages.option : null;
  const onSubmit = (): boolean => {
    setChecked(true);
    if (profile[question] === "") {
      return false;
    }
    onContinue();
    return true;
  };
  switch (question) {
    case "occupation":
      return (
        <FormFrame
          {...frame}
          title="O que você faz?"
          help="As regras do Banco Central pedem isso de quem recebe pela BlindPay."
          onSubmit={onSubmit}
        >
          <AnswerField
            id="data-occupation"
            label="Ocupação"
            format="tile"
            options={occupationOptions}
            icons={occupationIcons}
            value={profile.occupation}
            error={error}
            onChange={(occupation) => flow.setProfile({ occupation })}
          />
        </FormFrame>
      );
    case "annualRevenue":
      return (
        <FormFrame
          {...frame}
          title="Quanto você ganha por ano?"
          help="Uma estimativa, somando todas as suas rendas."
          onSubmit={onSubmit}
        >
          <AnswerField
            id="data-annual-revenue"
            label="Renda por ano"
            format="row"
            options={annualRevenueOptions}
            value={profile.annualRevenue}
            error={error}
            onChange={(annualRevenue) => flow.setProfile({ annualRevenue })}
          />
        </FormFrame>
      );
    case "monthlyVolume":
      return (
        <FormFrame
          {...frame}
          title="Quanto espera receber por mês?"
          help="Uma estimativa das suas vendas de ingressos."
          onSubmit={onSubmit}
        >
          <AnswerField
            id="data-monthly-volume"
            label="Quanto você espera receber por mês"
            format="row"
            options={monthlyVolumeOptions}
            trailing={volumeBars}
            value={profile.monthlyVolume}
            error={error}
            onChange={(monthlyVolume) => flow.setProfile({ monthlyVolume })}
          />
          <p className="flex items-start gap-3 rounded-lg bg-bg-subtle p-4 type-body-m text-text-secondary">
            <Info aria-hidden className="size-icon-md shrink-0 text-icon-primary" />
            Pessoa física recebe até US$ 10 mil por mês. Para vender mais do que isso, o cadastro é
            de empresa.
          </p>
        </FormFrame>
      );
    case "fundsSource":
      return (
        <FormFrame
          {...frame}
          title="De onde vem esse dinheiro?"
          help="Escolha a principal origem."
          onSubmit={onSubmit}
        >
          <AnswerField
            id="data-funds-source"
            label="De onde vem o dinheiro"
            format="pill"
            options={fundsSourceOptions}
            value={profile.fundsSource}
            error={error}
            onChange={(fundsSource) => flow.setProfile({ fundsSource })}
          />
        </FormFrame>
      );
    case "wealthSource":
      return (
        <FormFrame
          {...frame}
          title="Como você formou seu patrimônio?"
          help="O que você tem hoje, somando tudo. Escolha a principal origem."
          onSubmit={onSubmit}
        >
          <AnswerField
            id="data-wealth-source"
            label="Como você formou seu patrimônio"
            format="pill"
            options={wealthSourceOptions}
            value={profile.wealthSource}
            error={error}
            onChange={(wealthSource) => flow.setProfile({ wealthSource })}
          />
        </FormFrame>
      );
  }
}

/** The questions of one choice, by passo. */
const profileByPasso: Readonly<Record<number, keyof ProfileFields>> = {
  4: "occupation",
  5: "annualRevenue",
  6: "monthlyVolume",
  7: "fundsSource",
  8: "wealthSource",
};

/**
 * Figma: Seus dados in eight questions (706:21404 to 706:24427; SPEC-015 R10, R12, F8), at `/producer/receiving/data?passo=N`:
 * each Continuar is a new history entry, so the back of the browser and of the phone goes back a question
 * with what was typed. BlindPay's terms come back here with `tos_id`, kept for the submission and taken
 * out of the address; without it, back to the terms (Sem aceite).
 */
export function DataScreen() {
  const flow = useReceiving();
  const router = useRouter();
  const params = useSearchParams();
  const incoming = tosIdFrom(params.get("tos_id"));
  const takesTerms = incoming !== null && flow.stage.open;
  const route = useStepRoute("data", takesTerms ? true : undefined);
  const { acceptTerms, setTermsNotAccepted } = flow;

  // A `tos_id` that came after the verification was sent leads to the root with the route.
  useEffect(() => {
    if (incoming !== null && takesTerms) {
      acceptTerms(incoming);
      router.replace(stepHref("data"));
    }
  }, [incoming, takesTerms, acceptTerms, router]);

  // Back from BlindPay without the acceptance (or here without it): the terms say so.
  const toTerms = route.redirect === stepHref("terms");
  useEffect(() => {
    if (toTerms) {
      setTermsNotAccepted(true);
    }
  }, [toTerms, setTermsNotAccepted]);

  // The next step is ready when the last question is answered.
  useEffect(() => router.prefetch(stepHref("documents")), [router]);

  if (route.passo === null || incoming !== null) {
    return null;
  }

  const { passo } = route;
  const props: QuestionProps = {
    frame: {
      href: route.href,
      stage: "Seus dados",
      questions: dataQuestions,
      current: passo,
      onQuestion: (question) => flow.go(stepHref("data", question)),
      action: "Continuar",
      onBack: () => flow.back(passo > 1 ? stepHref("data", passo - 1) : receivingRoot),
      aside: <Registration />,
    },
    onContinue: () => {
      flow.confirmData(passo);
      const next = nextPasso(
        { step: "data", passo },
        { type: flow.documentType, correctingTo: flow.correctingTo },
      );
      flow.go(stepHref(next.step, next.passo));
    },
  };
  const question = profileByPasso[passo];
  if (question !== undefined) {
    return <ProfileQuestion key={question} question={question} {...props} />;
  }
  if (passo === 1) {
    return <WhoQuestion {...props} />;
  }
  return passo === 2 ? <PhoneQuestion {...props} /> : <AddressQuestion {...props} />;
}
